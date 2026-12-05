# Upload de Imagens de Cenário

> Especificação de requisitos da sub-unit `cenarios/upload-imagens` (caso de uso do módulo `apps/server/src/modules/scenarios` + infraestrutura em `apps/server/src/storage/asset-storage.ts`, `apps/server/src/app.ts` e `apps/server/src/utils/errors.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Fornece o recebimento, validação binária e persistência em disco local de imagens de fundo (PNG, JPEG ou WEBP de até 5 MB) utilizadas por cenários no modo híbrido `image_grid`, bem como sua entrega estática via HTTP sob `/uploads/*` (`asset-storage.ts:1-66`, `scenario.routes.ts:19-35`, `app.ts:52-60`). 🟢 Isola o destino físico atrás da interface `AssetStorage` (`LocalAssetStorage`) para permitir futura migração a armazenamento em nuvem (`adrs/009-cenarios-hibridos-e-upload.md`). 🟢

## Responsabilidades

- Receber arquivos enviados via `multipart/form-data` no campo `image` na rota `POST /api/uploads/scenario-image`, mantendo o buffer em memória até a validação (`scenario.routes.ts:19-35`). 🟢
- Impor o limite máximo de 5 MB (`MAX_SCENARIO_IMAGE_BYTES = 5 * 1024 * 1024`) tanto no parser Multer quanto na camada de storage, traduzindo excesso de tamanho para HTTP `413 PAYLOAD_TOO_LARGE` (`asset-storage.ts:6,52-54`, `errors.ts:43-52`). 🟢
- Validar o formato do arquivo em duas camadas: lista branca de `Content-Type` (`ALLOWED_IMAGE_MIMES`) e assinatura binária (*magic bytes*) em `hasValidMagicBytes`, rejeitando arquivos inválidos ou falsificados com `415 UNSUPPORTED_MEDIA_TYPE` (`asset-storage.ts:8-12,24-36,44-51`). 🟢
- Persistir o arquivo em `UPLOAD_DIR` sob nome aleatório seguro `<uuid><ext>` gerado por `crypto.randomUUID()` e retornar `{ url, mimeType, sizeBytes }` com HTTP `201` (`asset-storage.ts:56-64`, `scenario.routes.ts:31`). 🟢
- Servir arquivos enviados de forma estática em `GET /uploads/<arquivo>` com cabeçalhos `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400` (`app.ts:52-60`). 🟢

## Regras de Negócio

- **Campo obrigatório `image`:** a requisição `POST /api/uploads/scenario-image` deve enviar um único arquivo no campo multipart `image`; caso `req.file` esteja ausente, responde `400 VALIDATION_ERROR` com mensagem `'Nenhum arquivo de imagem enviado no campo "image".'` (`scenario.routes.ts:24-28`). 🟢
- **Limite rígido de 5 MB:** arquivos maiores que `5 * 1024 * 1024` bytes (5.242.880 bytes) são rejeitados pelo Multer (`LIMIT_FILE_SIZE`) e pelo `LocalAssetStorage` (defesa em profundidade) com `413 PAYLOAD_TOO_LARGE` (`'A imagem excede o limite máximo de 5 MB.'`) (`asset-storage.ts:6,52-54`, `scenario.routes.ts:21`, `errors.ts:44-51`). 🟢 O editor web também aplica uma pré-checagem equivalente (`file.size > 5 * 1024 * 1024`) com timeout de upload de 15 s (`ScenarioEditorCanvas.tsx:146-149`, `apps/web/src/api/client.ts:141-149`). 🟢
- **Validação dupla de formato (MIME + magic bytes):** somente os pares abaixo são aceitos; qualquer divergência entre MIME declarado e cabeçalho binário (ex.: texto disfarçado de `image/png`) ou tamanho `< 4` bytes (ou `< 12` bytes para WEBP) retorna `415 UNSUPPORTED_MEDIA_TYPE` (`asset-storage.ts:8-12,24-36,44-51`): 🟢
  - `image/png` (`.png`): bytes `0..3` iguais a `0x89 0x50 0x4E 0x47`. 🟢
  - `image/jpeg` (`.jpg`): bytes `0..2` iguais a `0xFF 0xD8 0xFF`. 🟢
  - `image/webp` (`.webp`): `length >= 12`, bytes `0..3` iguais a `'RIFF'` e bytes `8..11` iguais a `'WEBP'` (ASCII). 🟢
- **Sanitização implícita do nome do arquivo:** o nome original enviado pelo cliente (`req.file.originalname`) é completamente descartado; o arquivo é salvo como `${crypto.randomUUID()}${ext}` onde `ext` vem exclusivamente do mapa `ALLOWED_IMAGE_MIMES`, eliminando risco de *path traversal* e sobrescrita acidental (`asset-storage.ts:8-12,56-58`). 🟢
- **Upload global sem vínculo prévio a campanha ou cenário (DT-13):** o endpoint não exige `campaignId` nem `scenarioId` e grava imediatamente em `UPLOAD_DIR` antes mesmo de qualquer cenário ser criado; o vínculo só ocorre posteriormente quando o cliente informa o `url` retornado no campo `backgroundImageUrl` de `POST`/`PATCH /scenarios` (`scenario.routes.ts:24-35`, `integrations.md:72`). 🟢
- **Ausência de limpeza de arquivos órfãos (DT-13):** não existe método de exclusão em `AssetStorage` nem rotina de *garbage collection*; arquivos cujo upload foi abandonado no editor, substituído em um `PATCH` ou pertencente a um cenário/campanha excluído permanecem indefinidamente em `UPLOAD_DIR` (`asset-storage.ts:20-22`, `scenario.repository.ts:156-191`, `integrations.md:72`). 🟢
- **Acesso autenticado no envio, público na leitura:** `POST /api/uploads/scenario-image` fica protegido pelo middleware `masterAuth` (`app.ts:65`), porém `GET /uploads/*` é servido por `express.static` **sem autenticação** para permitir que a mesa compartilhada e navegadores na LAN carreguem as imagens diretamente pela URL (`app.ts:52-60`). 🟢
- **Sem re-encode ou validação de integridade completa da imagem:** o servidor não decodifica a imagem inteira nem remove metadados EXIF; valida apenas os bytes iniciais do cabeçalho (`asset-storage.ts:24-36`, `adrs/009-cenarios-hibridos-e-upload.md`). 🟢
- **Política de retenção, cota de disco, controle de acesso em modo `credentials` e sanitização de imagens (decisão validada para evolução — DT-13):** no código legado atual, não há cota de armazenamento em `UPLOAD_DIR`, não há exclusão de órfãos, `GET /uploads/*` é sempre público sem autenticação e a validação limita-se a MIME + magic bytes sem re-encode nem remoção de EXIF (`asset-storage.ts:20-66`, `app.ts:52-60`). Decisão validada para evolução/reimplementação: (a) combinar exclusão imediata de arquivos não utilizados (`AssetStorage.delete`, verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento; (b) em modo `credentials`, exigir autenticação ou URLs assinadas para imagens privadas; implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF (magic bytes isoladamente não são suficientes) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Receber imagem via `POST /api/uploads/scenario-image` (`multipart/form-data`, campo `image`) autenticado por `masterAuth` 🟢 | Must | Requisição autenticada com arquivo válido no campo `image` retorna `201` com `{ url, mimeType, sizeBytes }`; ausência do campo retorna `400 VALIDATION_ERROR`. |
| RF-02 | Validar formato via MIME permitido (`image/png`, `image/jpeg`, `image/webp`) e assinatura de *magic bytes* 🟢 | Must | Arquivo com MIME não suportado ou magic bytes incompatíveis com o MIME declarado é rejeitado com `415 UNSUPPORTED_MEDIA_TYPE` sem gravar arquivo em disco. |
| RF-03 | Limitar o tamanho do arquivo enviado a 5 MB (`5.242.880` bytes) 🟢 | Must | Arquivo acima de 5 MB é rejeitado com `413 PAYLOAD_TOO_LARGE` tanto pelo limite do Multer (`LIMIT_FILE_SIZE`) quanto pela verificação em `LocalAssetStorage`. |
| RF-04 | Persistir imagem em `UPLOAD_DIR` com nome `<uuid><ext>` através da abstração `AssetStorage` (`LocalAssetStorage`) 🟢 | Must | Arquivo válido é gravado em `path.join(uploadDir, '${uuid}${ext}')` e o retorno `url` segue o formato `/uploads/${uuid}${ext}`. |
| RF-05 | Servir imagens enviadas estaticamente em `GET /uploads/<arquivo>` com cabeçalhos de segurança e cache 🟢 | Must | `GET /uploads/<arquivo>` responde `200` com o binário gravado, `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`; caminho inexistente em `/uploads/*` não cai no fallback SPA `index.html`. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Validação dupla de MIME e *magic bytes* + nomeação por UUID v4 do servidor para mitigar upload de executáveis/scripts e *path traversal* | `apps/server/src/storage/asset-storage.ts:8-12,24-36,44-58` | 🟢 |
| Segurança | Cabeçalho `X-Content-Type-Options: nosniff` em respostas estáticas de `/uploads` para evitar *MIME sniffing* no navegador | `apps/server/src/app.ts:52-58` | 🟢 |
| Segurança | Rota `POST /api/uploads/scenario-image` protegida por `masterAuth`; rota `GET /uploads/*` deliberadamente pública (sem autenticação) | `apps/server/src/app.ts:52-60,63-65` | 🟢 |
| Performance / Memória | Buffering em memória via `multer.memoryStorage()` limitado a 5 MB por arquivo e `Cache-Control: public, max-age=86400` na entrega estática | `apps/server/src/modules/scenarios/scenario.routes.ts:19-22`, `apps/server/src/app.ts:57` | 🟢 |
| Performance (Cliente) | Timeout de requisição de 15 s no cliente web para upload (superior ao padrão de 5 s das demais rotas JSON) | `apps/web/src/api/client.ts:11,141-149` | 🟢 |
| Portabilidade / Extensibilidade | Persistência desacoplada pela interface `AssetStorage`, com diretório configurável via variável de ambiente `UPLOAD_DIR` (padrão `<DATA_DIR>/uploads`) | `apps/server/src/storage/asset-storage.ts:20-22`, `apps/server/src/config/env.ts:37-38` | 🟢 |
| Observabilidade | Emissão de log estruturado JSON `scenario.image_uploaded` com `{ url, sizeBytes }` em uploads bem-sucedidos | `apps/server/src/modules/scenarios/scenario.routes.ts:30` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Upload válido de imagem PNG/JPEG/WEBP (feliz)
Dado um Mestre autenticado e o diretório UPLOAD_DIR acessível
Quando o cliente envia POST /api/uploads/scenario-image com multipart/form-data contendo campo "image" com MIME "image/png", magic bytes 0x89 0x50 0x4E 0x47 e tamanho <= 5 MB
Então a API responde 201 com JSON { url: "/uploads/<uuid>.png", mimeType: "image/png", sizeBytes: <tamanho> }
E o arquivo binário é gravado em UPLOAD_DIR/<uuid>.png
E o log estruturado "scenario.image_uploaded" é emitido

# Fluxo 1 (falha): Campo "image" ausente
Dado um Mestre autenticado
Quando o cliente envia POST /api/uploads/scenario-image sem arquivo no campo "image"
Então a API responde 400 com código VALIDATION_ERROR e mensagem 'Nenhum arquivo de imagem enviado no campo "image".'

# Fluxo 2: Validação de formato e magic bytes (falhas)
Dado um Mestre autenticado
Quando o cliente envia POST /api/uploads/scenario-image com campo "image" contendo MIME "text/plain"
Então a API responde 415 com código UNSUPPORTED_MEDIA_TYPE e mensagem "Formato de imagem não suportado. Envie um arquivo PNG, JPG ou WEBP válido."
E nenhum arquivo é gravado em UPLOAD_DIR

Dado um Mestre autenticado
Quando o cliente envia POST /api/uploads/scenario-image com campo "image" declarando MIME "image/png" mas conteúdo textual (magic bytes inválidos)
Então a API responde 415 com código UNSUPPORTED_MEDIA_TYPE
E nenhum arquivo é gravado em UPLOAD_DIR

# Fluxo 3: Limite de tamanho 5 MB (falha)
Dado um Mestre autenticado
Quando o cliente envia POST /api/uploads/scenario-image com arquivo de 5.242.881 bytes (acima de 5 MB)
Então o Multer interrompe com LIMIT_FILE_SIZE e o errorHandler responde 413 com código PAYLOAD_TOO_LARGE e mensagem "A imagem excede o limite máximo de 5 MB."
E nenhum arquivo é gravado em UPLOAD_DIR

# Fluxo 4: Entrega estática via GET /uploads/* (feliz e falha)
Dado um arquivo previamente gravado em UPLOAD_DIR/<uuid>.png
Quando qualquer cliente requisita GET /uploads/<uuid>.png (mesmo sem cabeçalho de autenticação)
Então o servidor responde 200 com o conteúdo da imagem, X-Content-Type-Options "nosniff" e Cache-Control "public, max-age=86400"

Dado que não existe arquivo em UPLOAD_DIR/inexistente.png
Quando um cliente requisita GET /uploads/inexistente.png
Então o servidor responde 404 e não redireciona para o index.html da SPA
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Recebimento multipart e persistência via `AssetStorage` (`LocalAssetStorage`) (RF-01, RF-04) 🟢 | Must | Pré-requisito direto para criar cenários no modo `image_grid` (RN-08); coberto no teste E2E `apps/server/tests/master-api.test.ts:133-143`. |
| Validação dupla MIME + magic bytes e limite de 5 MB (RF-02, RF-03) 🟢 | Must | Barreira primária de segurança contra upload arbitrário e exaustão de memória no `memoryStorage`; MIME 415 coberto em `master-api.test.ts:125-131`, 413 sem teste automatizado. |
| Entrega estática em `/uploads/*` com `nosniff` e `Cache-Control` (RF-05) 🟢 | Must | Sem entrega estática o `PixelMapCanvas` não consegue renderizar o `backgroundImageUrl` salvo no cenário. |
| Cobertura de testes para `413 PAYLOAD_TOO_LARGE`, `400`, spoofing de MIME e formatos JPEG/WEBP 🟡 | Should | Lacuna de teste confirmada (`code-analysis.md:200`), necessária para garantir regressão das defesas de borda. |
| Limpeza de arquivos órfãos (DT-13), cota de disco, proteção em `credentials` e reprocessamento/remoção de EXIF (decisão validada para evolução) 🟢 | Could | Ausentes no legado; decisão validada: combinar `AssetStorage.delete` imediato (verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento; exigir autenticação ou URLs assinadas para imagens privadas em modo `credentials`; implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]). |

> Prioridade inferida por posição no fluxo de criação de cenários `image_grid`, impacto de segurança/memória e cobertura atual em `apps/server/tests/master-api.test.ts`.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/storage/asset-storage.ts` | `MAX_SCENARIO_IMAGE_BYTES`, `ALLOWED_IMAGE_MIMES`, `StoredAsset`, `AssetStorage`, `hasValidMagicBytes`, `LocalAssetStorage` | 🟢 |
| `apps/server/src/modules/scenarios/scenario.routes.ts` | `createScenarioRoutes` (configuração `multer` e rota `POST /uploads/scenario-image`) | 🟢 |
| `apps/server/src/utils/errors.ts` | `HttpError`, `errorHandler` (ramificação `multer.MulterError` → `413 PAYLOAD_TOO_LARGE` / `400 UPLOAD_ERROR`) | 🟢 |
| `apps/server/src/app.ts` | `createServerApp` (`mkdirSync(config.uploadDir)`, `new LocalAssetStorage`, `app.use('/uploads', express.static(...))`, exclusão de `/uploads` no fallback SPA) | 🟢 |
| `apps/server/src/config/env.ts` | `loadConfig` (resolução de `UPLOAD_DIR` / `DATA_DIR`) | 🟢 |
| `apps/web/src/api/client.ts` | `masterApi.uploadScenarioImage` (FormData campo `image`, timeout 15 s) | 🟢 |
| `apps/web/src/components/ScenarioEditorCanvas.tsx` | `handleImageUpload` (pré-validação local de 5 MB e chamada à API) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Testes de integração para `415` (`text/plain`) e `201` (PNG válido); **ausência de teste para `413`** | 🟢 |
