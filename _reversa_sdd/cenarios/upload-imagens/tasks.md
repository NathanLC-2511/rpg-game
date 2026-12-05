# Upload de Imagens de Cenário, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a sub-unit `cenarios/upload-imagens` a partir do legado (`apps/server/src/storage/asset-storage.ts`, `apps/server/src/modules/scenarios/scenario.routes.ts`, `apps/server/src/app.ts` e `apps/server/src/utils/errors.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Variáveis de ambiente `DATA_DIR` (padrão `./data`) e `UPLOAD_DIR` (padrão `<DATA_DIR>/uploads`) resolvidas por `loadConfig` (`apps/server/src/config/env.ts:37-38`)
- [ ] `HttpError`, `errorHandler` e `logger` disponíveis em `apps/server/src/utils/` (`errors.ts`, `logger.ts`)
- [ ] Middleware `masterAuth` disponível (`apps/server/src/middleware/master-identity.ts`)
- [ ] Pacote `multer` instalado como dependência do servidor

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Definir constantes `MAX_SCENARIO_IMAGE_BYTES`, `ALLOWED_IMAGE_MIMES` e contratos `StoredAsset` e `AssetStorage`
  - Origem no legado: `apps/server/src/storage/asset-storage.ts:6-22`
  - Critério de pronto: `MAX_SCENARIO_IMAGE_BYTES === 5 * 1024 * 1024`, `ALLOWED_IMAGE_MIMES` mapeia `image/png`→`.png`, `image/jpeg`→`.jpg`, `image/webp`→`.webp`; `AssetStorage` declara `saveScenarioImage(buffer: Buffer, mimeType: string): Promise<StoredAsset>`.
  - Confiança: 🟢

- [ ] T-02, Implementar validador de assinatura binária `hasValidMagicBytes` para PNG, JPEG e WEBP
  - Origem no legado: `apps/server/src/storage/asset-storage.ts:24-36`
  - Critério de pronto: retorna `false` para `buffer.length < 4`; valida PNG (`0x89 0x50 0x4E 0x47`), JPEG (`0xFF 0xD8 0xFF`) e WEBP (`length >= 12`, `RIFF` nos bytes `0..4` e `WEBP` nos bytes `8..12`); retorna `false` para qualquer outro MIME.
  - Confiança: 🟢

- [ ] T-03, Implementar `LocalAssetStorage` com criação de diretório, dupla validação (MIME + magic bytes + 5 MB) e gravação com UUID
  - Origem no legado: `apps/server/src/storage/asset-storage.ts:38-66`
  - Critério de pronto: construtor executa `fs.mkdirSync(uploadDir, { recursive: true })`; `saveScenarioImage` lança `HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', ...)` em MIME/magic inválido e `HttpError(413, 'PAYLOAD_TOO_LARGE', ...)` se `buffer.length > MAX_SCENARIO_IMAGE_BYTES`; salva em `path.join(uploadDir, '${crypto.randomUUID()}${ext}')` e retorna `{ url: '/uploads/<fileName>', mimeType, sizeBytes }`.
  - Confiança: 🟢

- [ ] T-04, Implementar tratamento de `multer.MulterError` no `errorHandler` global
  - Origem no legado: `apps/server/src/utils/errors.ts:43-60`
  - Critério de pronto: `LIMIT_FILE_SIZE` responde `413` `{ error: { code: 'PAYLOAD_TOO_LARGE', message: 'A imagem excede o limite máximo de 5 MB.' } }`; demais códigos `MulterError` respondem `400` `{ error: { code: 'UPLOAD_ERROR', message: err.message } }`.
  - Confiança: 🟢

- [ ] T-05, Configurar `multer.memoryStorage()` e registrar rota `POST /uploads/scenario-image` em `createScenarioRoutes`
  - Origem no legado: `apps/server/src/modules/scenarios/scenario.routes.ts:19-35`
  - Critério de pronto: `multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_SCENARIO_IMAGE_BYTES } }).single('image')` processa o upload; ausência de `req.file` lança `HttpError(400, 'VALIDATION_ERROR', ...)`; chama `deps.storage.saveScenarioImage`, emite `logger.info('scenario.image_uploaded', { url, sizeBytes })` e responde `201` com `StoredAsset`.
  - Confiança: 🟢

- [ ] T-06, Montar servidor estático `/uploads` com cabeçalhos de segurança e excluir `/uploads` do fallback SPA
  - Origem no legado: `apps/server/src/app.ts:24,36,52-60,65,80`
  - Critério de pronto: `express.static(config.uploadDir)` é montado em `/uploads` definindo `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`; regex de fallback SPA mantém exclusão `(?!\/api|\/uploads|\/socket\.io)`; `LocalAssetStorage` é injetado em `createScenarioRoutes` sob `/api` + `masterAuth`.
  - Confiança: 🟢

- [ ] T-07, Implementar limpeza de arquivos órfãos (`AssetStorage.delete` + GC periódico + cotas), proteção de leitura em `credentials`, validação de dimensões/reprocessamento/remoção de EXIF e gravação assíncrona (DT-13 — evolução validada)
  - Origem no legado: `apps/server/src/storage/asset-storage.ts:20-66`, `apps/server/src/app.ts:52-60`, `_reversa_sdd/integrations.md:72` (no legado atual não existe `delete`, GC, cota, autenticação em `/uploads/*` nem reprocessamento/remoção de EXIF)
  - Critério de pronto: (a) combinar exclusão imediata de arquivos não utilizados (`AssetStorage.delete`, verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento; (b) em modo `credentials`, exigir autenticação ou URLs assinadas para imagens privadas; (c) implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF (além de avaliar migração de `fs.writeFileSync` para `fs.promises.writeFile`) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de upload válido para PNG, JPEG e WEBP (`201`, formato `/uploads/<uuid>.<ext>`, arquivo presente em `UPLOAD_DIR` e acessível via `GET /uploads/<arquivo>` com cabeçalhos `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`) (`apps/server/tests/master-api.test.ts:133-143`)
- [ ] TT-02, Teste de rejeição por tipo inválido (`415 UNSUPPORTED_MEDIA_TYPE`): MIME não suportado (`text/plain`) **e** *MIME spoofing* (cabeçalho `image/png` ou `image/webp` com bytes inválidos ou buffer < 4/12 bytes), garantindo que nenhum arquivo seja criado em disco (`apps/server/tests/master-api.test.ts:125-131`)
- [ ] TT-03, Teste de rejeição por limite de tamanho (`413 PAYLOAD_TOO_LARGE` — **atualmente ausente no legado**): enviar payload de `5 * 1024 * 1024 + 1` bytes via HTTP (`MulterError LIMIT_FILE_SIZE`) e diretamente via `LocalAssetStorage.saveScenarioImage`
- [ ] TT-04, Teste de rejeição de multipart malformado (`400 VALIDATION_ERROR` quando o campo `image` está ausente e `400 UPLOAD_ERROR` quando enviado em campo inesperado)
- [ ] TT-05, Teste de `GET /uploads/nao-existe.png` verificando retorno `404` (sem fallback para `index.html`) e teste de proteção `401 UNAUTHORIZED` em `POST /api/uploads/scenario-image` com `authMode: 'credentials'`

## Ordem Sugerida

1. **T-01** e **T-02** (constantes, interfaces e `hasValidMagicBytes`) — núcleo puro sem dependência de HTTP.
2. **T-03** (`LocalAssetStorage`) e **T-04** (ramificação `MulterError` no `errorHandler`) — podem ser desenvolvidas em paralelo.
3. **T-05** (rota `POST /uploads/scenario-image`) e **T-06** (montagem de `/uploads` e injeção em `app.ts`).
4. **TT-01..TT-05** — cobertura automatizada integral, fechando a lacuna existente do cenário `413`.
5. **T-07** — evoluções validadas pelo stakeholder sobre retenção/limpeza de órfãos (DT-13), cotas, proteção em `credentials` e reprocessamento/EXIF (Pergunta 16).

## Decisões Validadas pelo Stakeholder (🟢)

> Nenhuma lacuna pendente nesta sub-unit após validação humana em 2026-12-04.

- **Limpeza de arquivos órfãos e cota de disco (DT-13) 🟢:** no código legado atual, uploads abandonados ou de cenários excluídos/editados nunca são removidos de `UPLOAD_DIR` (`asset-storage.ts:20-66`); para evolução/reimplementação, combinar exclusão imediata de arquivos não utilizados (`AssetStorage.delete`, verificando referências antes de excluir) com garbage collection periódico e cotas de armazenamento ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
- **Autenticação na leitura `GET /uploads/*` em modo `credentials` 🟢:** no código legado atual, `GET /uploads/*` é público sem autenticação (`app.ts:52-60`); para evolução/reimplementação, em modo `credentials`, exigir autenticação ou URLs assinadas para imagens privadas ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
- **Re-encode, dimensões e sanitização de metadados (EXIF) 🟢:** no código legado atual, a validação limita-se a MIME + magic bytes sem decodificar a imagem nem remover EXIF (`asset-storage.ts:24-36,58`); para evolução/reimplementação, implementar validação de formato e dimensões, reprocessamento das imagens e remoção de metadados EXIF, pois magic bytes isoladamente não são suficientes ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-16]).
