# Upload de Imagens de Cenário, Design Técnico

> Especificação de design técnico da sub-unit `cenarios/upload-imagens` (`apps/server/src/storage/asset-storage.ts`, `apps/server/src/modules/scenarios/scenario.routes.ts`, `apps/server/src/app.ts` e `apps/server/src/utils/errors.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/uploads/scenario-image` | `multipart/form-data`, campo `image` (PNG/JPEG/WEBP ≤ 5 MB); protegido por `masterAuth` (`app.ts:65`) | `StoredAsset` (`{ url: string, mimeType: string, sizeBytes: number }`) | 201, 400, 401, 413, 415 |
| GET | `/uploads/:fileName` | Path `fileName` (`<uuid>.<png\|jpg\|webp>`); **público, sem `masterAuth`** (`app.ts:52-60`) | Stream estático do arquivo + `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=86400` | 200, 304, 404 |

### Classes, Interfaces, Constantes e Funções (`apps/server/src/storage/asset-storage.ts`) 🟢

| Símbolo | Assinatura / Tipo | Retorno | Observação |
|---------|-------------------|---------|------------|
| `MAX_SCENARIO_IMAGE_BYTES` | `const = 5 * 1024 * 1024` | `number` (`5242880`) | Compartilhado entre `multer` (`scenario.routes.ts:21`) e `LocalAssetStorage` (`asset-storage.ts:52`). |
| `ALLOWED_IMAGE_MIMES` | `Record<string, string>` | `{ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }` | Mapa de MIME permitido → extensão canônica (`asset-storage.ts:8-12`). |
| `StoredAsset` | `interface` | `{ url: string; mimeType: string; sizeBytes: number }` | Contrato de resposta do storage e do endpoint HTTP (`asset-storage.ts:14-18`). |
| `AssetStorage` | `interface` | `{ saveScenarioImage(buffer: Buffer, mimeType: string): Promise<StoredAsset> }` | Porta de persistência de mídia; não possui método `delete` (`asset-storage.ts:20-22`). |
| `hasValidMagicBytes` | `(buffer: Buffer, mimeType: string)` | `boolean` | Função privada de inspeção dos cabeçalhos binários PNG, JPEG e WEBP (`asset-storage.ts:24-36`). |
| `LocalAssetStorage.constructor` | `(uploadDir: string)` | `LocalAssetStorage` | Cria `uploadDir` recursivamente com `fs.mkdirSync(uploadDir, { recursive: true })` (`asset-storage.ts:39-41`). |
| `LocalAssetStorage.saveScenarioImage` | `(buffer: Buffer, mimeType: string)` | `Promise<StoredAsset>` | Valida MIME + magic bytes (`415`), valida limite 5 MB (`413`), gera UUID + extensão, grava com `fs.writeFileSync` e retorna `StoredAsset` (`asset-storage.ts:43-65`). |

## Fluxo Principal

### Envio e persistência (`POST /api/uploads/scenario-image`) 🟢
1. Middleware `masterAuth` verifica/injeta `req.master` (`apps/server/src/app.ts:63-65`).
2. Middleware `upload.single('image')` (Multer com `multer.memoryStorage()` e `limits: { fileSize: MAX_SCENARIO_IMAGE_BYTES }`) lê o corpo multipart para `req.file.buffer` (`scenario.routes.ts:19-24`).
3. O handler verifica `if (!req.file)` e, se ausente, lança `HttpError(400, 'VALIDATION_ERROR', 'Nenhum arquivo de imagem enviado no campo "image".')` (`scenario.routes.ts:26-28`).
4. Delega a `await deps.storage.saveScenarioImage(req.file.buffer, req.file.mimetype)` (`scenario.routes.ts:29`).
5. `LocalAssetStorage.saveScenarioImage` consulta `ext = ALLOWED_IMAGE_MIMES[mimeType]` e executa `hasValidMagicBytes(buffer, mimeType)` (`asset-storage.ts:44-51`).
6. Revalida `buffer.length > MAX_SCENARIO_IMAGE_BYTES` como defesa em profundidade (`asset-storage.ts:52-54`).
7. Gera `fileName = `${crypto.randomUUID()}${ext}`` e grava `fs.writeFileSync(path.join(this.uploadDir, fileName), buffer)` (`asset-storage.ts:56-58`).
8. Retorna `{ url: `/uploads/${fileName}`, mimeType, sizeBytes: buffer.length }` (`asset-storage.ts:60-64`).
9. A rota registra `logger.info('scenario.image_uploaded', { url: stored.url, sizeBytes: stored.sizeBytes })` e responde HTTP `201` com `stored` (`scenario.routes.ts:30-31`).

### Entrega estática (`GET /uploads/:fileName`) 🟢
1. `app.use('/uploads', express.static(config.uploadDir, { setHeaders }))` intercepta a requisição antes de `masterAuth` e do fallback SPA (`app.ts:52-60`).
2. Quando o arquivo existe em `config.uploadDir`, `setHeaders` aplica `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400` e transmite o arquivo.
3. Quando o arquivo não existe, `express.static` chama `next()`, o fallback SPA ignora caminhos que começam com `/uploads` (`app.ts:80`: `/^(?!\/api|\/uploads|\/socket\.io).*/`), e o Express responde `404`.

## Fluxos Alternativos

- **Arquivo excede 5 MB no upload HTTP (`LIMIT_FILE_SIZE`):** o Multer aborta a leitura e encaminha `MulterError` com `err.code === 'LIMIT_FILE_SIZE'` ao `errorHandler`, que responde `413` `{ error: { code: 'PAYLOAD_TOO_LARGE', message: 'A imagem excede o limite máximo de 5 MB.' } }` (`scenario.routes.ts:21`, `utils/errors.ts:43-52`). 🟢
- **Outro erro do Multer (ex.: campo diferente de `image`, `LIMIT_UNEXPECTED_FILE`):** `errorHandler` captura `err instanceof multer.MulterError` e responde `400` `{ error: { code: 'UPLOAD_ERROR', message: err.message } }` (`utils/errors.ts:53-59`). 🟢
- **Arquivo excede 5 MB em chamada direta ao storage:** `LocalAssetStorage.saveScenarioImage` lança `HttpError(413, 'PAYLOAD_TOO_LARGE', ...)` (`asset-storage.ts:52-54`). 🟢
- **MIME não permitido ou magic bytes incompatíveis (inclusive `buffer.length < 4` ou WEBP `< 12`):** `LocalAssetStorage.saveScenarioImage` lança `HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Formato de imagem não suportado. Envie um arquivo PNG, JPG ou WEBP válido.')`, convertido em JSON pelo `errorHandler` (`asset-storage.ts:24-36,44-51`, `utils/errors.ts:18-27`). 🟢
- **Modo `AUTH_MODE=credentials`:** `masterAuth` bloqueia `POST /api/uploads/scenario-image` com `401 UNAUTHORIZED` antes do Multer; `GET /uploads/*` continua acessível sem autenticação (`app.ts:52-65`). 🟢
- **Erro de I/O em disco (ex.: falta de espaço ou permissão em `UPLOAD_DIR`):** `fs.writeFileSync` lança exceção nativa, encaminhada por `next(err)` ao `errorHandler`, que responde `500 INTERNAL_ERROR` expondo `err.message` (ACH-14) (`asset-storage.ts:58`, `utils/errors.ts:62-68`). 🟢

## Dependências

- **`multer`** — middleware de parsing `multipart/form-data` com `memoryStorage()` e limite `fileSize` (`scenario.routes.ts:2,19-22`, `utils/errors.ts:3,43`). 🟢
- **`node:fs` e `node:path`** — criação do diretório `uploadDir` (`mkdirSync`) e gravação síncrona dos arquivos (`writeFileSync`) (`asset-storage.ts:1-2,40,57-58`, `app.ts:24`). 🟢
- **`node:crypto`** — geração de identificadores únicos v4 via `crypto.randomUUID()` (`asset-storage.ts:3,56`). 🟢
- **`express` (`express.static`)** — exposição estática de `config.uploadDir` sob `/uploads` com cabeçalhos customizados (`app.ts:4,52-60`). 🟢
- **`loadConfig` (`config/env.ts`)** — fornece `config.uploadDir` a partir de `UPLOAD_DIR` ou `<DATA_DIR>/uploads` (`config/env.ts:37-38`, `app.ts:23-24,36,54`). 🟢
- **`HttpError`, `errorHandler` e `logger` (`utils/`)** — padronização de respostas de erro HTTP e log JSON (`asset-storage.ts:4`, `scenario.routes.ts:10-11`, `utils/errors.ts:5-69`). 🟢
- **Consumidores:** `ScenarioEditorCanvas` via `masterApi.uploadScenarioImage` (`apps/web/src/api/client.ts:141-149`, `ScenarioEditorCanvas.tsx:142-162`) e `PixelMapCanvas` (carregamento da `backgroundImageUrl` via `new Image()` com `crossOrigin = 'anonymous'` em `apps/web/src/components/PixelMapCanvas.tsx:40-50`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Padrão *Ports & Adapters* com interface `AssetStorage` e implementação `LocalAssetStorage` injetada em `createScenarioRoutes` | `apps/server/src/storage/asset-storage.ts:20-22,38`, `apps/server/src/app.ts:36,65`, `adrs/009-cenarios-hibridos-e-upload.md` | 🟢 |
| Uso de `multer.memoryStorage()` em vez de `diskStorage()` para validar magic bytes antes de tocar o sistema de arquivos | `apps/server/src/modules/scenarios/scenario.routes.ts:19-22`, `apps/server/src/storage/asset-storage.ts:43-58` | 🟢 |
| Validação de assinatura binária implementada manualmente (`hasValidMagicBytes`) sem dependência externa (como `file-type` ou `sharp`) | `apps/server/src/storage/asset-storage.ts:24-36` | 🟢 |
| Gravação síncrona (`fs.writeFileSync`) dentro de método `async saveScenarioImage` (assinatura `Promise` preparada para adaptadores assíncronos como S3) | `apps/server/src/storage/asset-storage.ts:21,43,58` | 🟢 |
| Dupla criação do diretório `uploadDir`: uma em `createServerApp` e outra no construtor de `LocalAssetStorage` | `apps/server/src/app.ts:24`, `apps/server/src/storage/asset-storage.ts:40` | 🟢 |
| Exposição estática pública em `/uploads` sem autenticação, com `X-Content-Type-Options: nosniff` e cache de 24 h | `apps/server/src/app.ts:52-60` | 🟢 |
| Rota de upload global (`/api/uploads/scenario-image`) desvinculada de `/campaigns/:campaignId` e sem rastreamento de uso no banco | `apps/server/src/modules/scenarios/scenario.routes.ts:24`, `integrations.md:72` | 🟢 |

## Estado Interno

`LocalAssetStorage` mantém apenas o caminho imutável `private readonly uploadDir: string` (`asset-storage.ts:39`). Todo o estado persistido consiste em arquivos binários planos no diretório `UPLOAD_DIR` (`<uuid>.png`, `<uuid>.jpg`, `<uuid>.webp`), **sem tabela própria no SQLite** (`001_initial_schema.sql`). 🟢 As únicas referências aos arquivos gravados são strings opcionais em `scenarios_2d.background_image_url` (formato `/uploads/<uuid><ext>`), criadas apenas se e quando o cliente persistir um cenário usando aquela URL (`scenario.repository.ts:115`). 🟢

## Observabilidade

- **Log emitido:** `logger.info('scenario.image_uploaded', { url: stored.url, sizeBytes: stored.sizeBytes })` após gravação bem-sucedida (`scenario.routes.ts:30`). 🟢
- **Lacunas de observabilidade:** 🟢
  - Tentativas rejeitadas (`400`, `413`, `415`) não geram log de aviso/auditoria (nem em `scenario.routes.ts` nem em `errorHandler`).
  - O log de sucesso não inclui `masterId`, `mimeType` nem latência.
  - Não há métricas de uso de disco em `UPLOAD_DIR`, contagem de arquivos órfãos ou taxa de erro.

## Riscos e Lacunas

- 🟢 **Gestão de arquivos órfãos e cota de disco (DT-13 — decisão validada para evolução):** no código legado atual, o sistema nunca remove arquivos de `UPLOAD_DIR` (upload abandonado, substituição de imagem em `PATCH` ou exclusão de cenário/campanha) nem aplica cotas (`asset-storage.ts:20-66`). Decisão validada para evolução/reimplementação: combinar exclusão imediata de arquivos não utilizados (`AssetStorage.delete`, verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
- 🟢 **Autenticação na leitura de `/uploads/*` em cenários multi-tenant e sanitização de imagens (decisão validada para evolução):** no código legado atual, `GET /uploads/*` é totalmente público sem controle de posse (`app.ts:52-60`) e o upload valida apenas MIME + magic bytes sem re-encode/EXIF (`asset-storage.ts:24-36,58`). Decisão validada para evolução/reimplementação: em modo `credentials`, exigir autenticação ou URLs assinadas para imagens privadas; implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF (magic bytes isoladamente não são suficientes) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
- 🟢 **Ausência de teste automatizado para `413 PAYLOAD_TOO_LARGE` e spoofing de magic bytes:** `apps/server/tests/master-api.test.ts:124-143` cobre apenas `415` com `text/plain` e `201` com PNG; não testa arquivo > 5 MB, `image/png` falsificado, campo `image` ausente (`400`), campo inesperado (`UPLOAD_ERROR`), JPEG/WEBP válidos nem `GET /uploads/*`.
- 🟢 **Ausência de re-encode / sanitização de metadados e validação estrutural completa:** `hasValidMagicBytes` checa apenas os primeiros 3–12 bytes sem decodificar a imagem nem remover metadados EXIF (`apps/server/src/storage/asset-storage.ts:24-36,58`).
- 🟢 **Bloqueio momentâneo do event loop e pico de memória:** `multer.memoryStorage()` aloca até 5 MB na heap por upload concorrente (sem middleware de *rate limit* em `apps/server/src/app.ts:40-65`) e `fs.writeFileSync` executa gravação síncrona em disco (`apps/server/src/modules/scenarios/scenario.routes.ts:19-22`, `apps/server/src/storage/asset-storage.ts:58`).
