# Núcleo do Servidor, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `nucleo-servidor` a partir do legado (`apps/server/src/{index,app}.ts`, `config/env.ts`, `db/database.ts`, `db/migrations/001_initial_schema.sql`, `middleware/master-identity.ts`, `utils/errors.ts`, `utils/logger.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Runtime Node.js compatível com `node:sqlite` (`DatabaseSync`, Node ≥ 24 recomendado) e ESM (`"type": "module"`)
- [ ] Dependências de runtime instaladas em `@rpg-game/server`: `express@^5.1.0`, `cors@^2.8.5`, `socket.io@^4.8.1`, `zod@^3.24.2`, `multer@^2.0.0` (`apps/server/package.json:13-20`)
- [ ] Variáveis de ambiente documentadas em `.env.example` (`PORT`, `HOST`, `AUTH_MODE`, `DATA_DIR`, `UPLOAD_DIR`, `PUBLIC_BASE_URL`, `MASTER_HEARTBEAT_TIMEOUT_MS`, além de `LOG_SILENT` usada pelo logger)
- [ ] Módulos de negócio e storage (`LocalAssetStorage`, `CampaignRepository`/`createCampaignRoutes`, `ScenarioRepository`/`createScenarioRoutes`, `CharacterRepository`/`createCharacterRoutes`, `SessionEngine`/`SessionGateway`/`createSessionRoutes`) disponíveis para composição em `createServerApp`

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar utilitário de logging estruturado JSON (`logger` e `LogMeta`)
  - Origem no legado: `apps/server/src/utils/logger.ts:1-33`
  - Critério de pronto: `logger.info`, `logger.warn` e `logger.error` emitem linha JSON com `{ level, ts, service: 'rpg-game-server', event, ...meta }` no método correspondente do `console` e suprimem emissão quando `process.env.LOG_SILENT === 'true'`.
  - Confiança: 🟢

- [ ] T-02, Implementar classe `HttpError` e middleware central `errorHandler`
  - Origem no legado: `apps/server/src/utils/errors.ts:1-69`
  - Critério de pronto: `HttpError` retorna `err.status` com `{ error: { code, message, details } }`; `ZodError` retorna `400 VALIDATION_ERROR` com `details[]` por campo; `MulterError` `LIMIT_FILE_SIZE` retorna `413 PAYLOAD_TOO_LARGE` e demais retornam `400 UPLOAD_ERROR`; fallback retorna `500 INTERNAL_ERROR`.
  - Confiança: 🟢

- [ ] T-03, Implementar carregador de configuração por ambiente (`ServerConfig`, `detectLocalLanIp`, `loadConfig`)
  - Origem no legado: `apps/server/src/config/env.ts:1-57`, `.env.example:1-22`
  - Critério de pronto: resolve `port`, `host`, `authMode`, `dataDir`, `dbPath`, `uploadDir`, `publicBaseUrl` (sem barra final, com auto-detecção do 1º IPv4 não interno ou `'localhost'`), `masterHeartbeatTimeoutMs` e `webDistDir`, aplicando `...overrides` ao final.
  - Confiança: 🟢

- [ ] T-04, Implementar camada de conexão SQLite nativo e runner de migrations (`openDatabase`, `runMigrations`)
  - Origem no legado: `apps/server/src/db/database.ts:1-45`, `apps/server/package.json:8`
  - Critério de pronto: cria diretório pai quando `dbPath !== ':memory:'`, executa `PRAGMA foreign_keys = ON;`, aplica `PRAGMA journal_mode = WAL;` fora de `:memory:`, executa `migrations/*.sql` em ordem alfabética pulando versões já presentes em `schema_migrations`, e garante cópia de `src/db/migrations` para `dist/db/migrations` no script `build`.
  - Confiança: 🟢

- [ ] T-05, Criar migration inicial `001_initial_schema.sql` com todas as tabelas, índices e seed `local-master-1`
  - Origem no legado: `apps/server/src/db/migrations/001_initial_schema.sql:1-117`
  - Critério de pronto: cria as 10 tabelas (`schema_migrations`, `users`, `campaigns`, `story_milestones`, `campaign_memory`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants`, `session_events`), os 5 índices e executa `INSERT OR IGNORE` do usuário `'local-master-1'`.
  - Confiança: 🟢

- [ ] T-06, Implementar middleware de identidade do Mestre (`MasterIdentity`, augmentação `Express.Request.master` e `createMasterIdentityMiddleware`)
  - Origem no legado: `apps/server/src/middleware/master-identity.ts:1-39`
  - Critério de pronto: em `authMode === 'local'`, define `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }` e chama `next()`; em `authMode === 'credentials'`, encaminha `HttpError(401, 'UNAUTHORIZED', ...)` distinguindo ausência de `Bearer` vs. provedor ausente.
  - Confiança: 🟢

- [ ] T-07, Implementar factory de composição `createServerApp(overrides)` e encerramento gracioso `close()`
  - Origem no legado: `apps/server/src/app.ts:1-97`
  - Critério de pronto: cria `uploadDir`, abre SQLite, instancia Express + `httpServer` + `SocketIOServer({ cors: { origin: '*' } })`, injeta repositórios/storage/engine/gateway, configura `cors()`, `express.json({ limit: '2mb' })`, `GET /api/health`, static `/uploads` (`nosniff`, `max-age=86400`), 4 routers `/api` sob `masterAuth` (com `onCharacterChanged` conectado ao gateway), static/SPA condicional de `webDistDir`, `errorHandler`, e retorna `{ app, httpServer, io, config, db, sessions, gateway, close }`.
  - Confiança: 🟢

- [ ] T-08, Implementar entrypoint do processo (`index.ts`)
  - Origem no legado: `apps/server/src/index.ts:1-16`
  - Critério de pronto: instancia `createServerApp()`, inicia `httpServer.listen(config.port, config.host)`, emite log `server.started` via `logger.info` e imprime URLs local e de rede Wi-Fi no stdout.
  - Confiança: 🟢

- [ ] T-09, Endurecer `index.ts` com handlers `SIGINT`/`SIGTERM` chamando `close()` e tratamento de erros do `express.json()` no `errorHandler`
  - Origem no legado: `apps/server/src/index.ts:4-16`, `apps/server/src/app.ts:41,87-94`, `apps/server/src/utils/errors.ts:62-68`
  - Critério de pronto: sinais de término encerram gateway, Socket.IO, servidor HTTP e SQLite ordenadamente; JSON inválido ou > `2mb` responde `400`/`413` em vez de `500` (sujeito a validação de compatibilidade).
  - Confiança: 🟡

- [ ] T-10, Aplicar endurecimento de segurança validado pelo stakeholder (ACH-13, ACH-14, CORS, migrations transacionais, `AUTH_MODE=credentials` e rotas públicas por `roomCode`)
  - Origem no legado (estado atual sem esses controles): `apps/server/src/config/env.ts:36`, `apps/server/src/utils/errors.ts:62-68`, `apps/server/src/app.ts:29-31,40,63-75`, `apps/server/src/db/database.ts:38-44`, `apps/server/src/middleware/master-identity.ts:30-38`
  - Critério de pronto (decisões validadas para evolução/reimplementação): (1) abortar o boot (fail-closed) em valores inválidos de `AUTH_MODE`; (2) adicionar `CORS_ORIGIN` com allowlist por ambiente, mantendo `*` apenas em dev/LAN; (3) implementar `AUTH_MODE=credentials` preferindo cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF para a aplicação web e permitindo JWT Bearer de curta duração para clientes nativos/integrações externas (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`); (4) criar endpoints públicos de entrada de jogadores por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`); (5) retornar mensagem genérica em HTTP `500` e logar detalhes/stack trace via `logger.error`; (6) executar cada arquivo SQL de `runMigrations` dentro de transação (`BEGIN`/`COMMIT`/`ROLLBACK`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de inicialização (`createServerApp` com diretório temporário e `port: 0`), `GET /api/health`, criação de `uploadDir`, aplicação idempotente de `001_initial_schema.sql` (incluindo `PRAGMA foreign_keys = ON`, `journal_mode = WAL` e seed `local-master-1`) e `close()` gracioso
- [ ] TT-02, Teste de erro e segurança em `masterAuth`: verificar `AUTH_MODE=local` injetando `local-master-1`, `AUTH_MODE=credentials` retornando `401 UNAUTHORIZED` (sem header `Bearer` e com `Bearer`), e confirmar que `GET /api/health` permanece `200` em ambos os modos
- [ ] TT-03, Teste unitário de `errorHandler`: cobrir `HttpError` (com e sem `details`), `ZodError` (`400 VALIDATION_ERROR` com `field`), `MulterError` `LIMIT_FILE_SIZE` (`413 PAYLOAD_TOO_LARGE`), outros `MulterError` (`400 UPLOAD_ERROR`) e `Error` genérico (`500 INTERNAL_ERROR`)
- [ ] TT-04, Teste de `loadConfig` e `detectLocalLanIp`: verificar valores padrão, remoção de barra final em `PUBLIC_BASE_URL`, resolução relativa a `repoRoot`, comportamento de `overrides` e cenário atual de `AUTH_MODE` inválido (ACH-13)
- [ ] TT-05, Teste de `GET /uploads/*` (cabeçalhos `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`), fallback SPA condicional quando `webDistDir` existe e não-interceptação de `/api/*`, `/uploads/*` e `/socket.io/*`
- [ ] TT-06, Teste unitário de `logger`: verificar estrutura JSON (`level`, `ts`, `service`, `event`, `...meta`) e silenciamento via `LOG_SILENT=true`
- [ ] TT-07, Teste de `openDatabase(':memory:')` e reexecução de `runMigrations(db)` garantindo idempotência (nenhuma falha nem duplicação em `schema_migrations`)

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Aplicar `001_initial_schema.sql` criando as 10 tabelas, os 5 índices e o seed `local-master-1` em novos ambientes (`apps/server/src/db/migrations/001_initial_schema.sql:1-117`)
- [ ] TM-02, Na evolução para `AUTH_MODE=credentials`, criar migration incremental (`002_*.sql`) e processo explícito de associação de proprietário para migrar campanhas existentes pertencentes a `'local-master-1'`, sem manter `'local-master-1'` como credencial padrão (estado atual do legado mantém apenas seed `local-master-1` em `001_initial_schema.sql:116-117`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`) 🟢

## Ordem Sugerida

1. **T-01** (`logger`) e **T-02** (`HttpError`/`errorHandler`) — utilitários sem dependências internas, consumidos por todo o servidor.
2. **T-03** (`config/env.ts`) — necessário para `openDatabase`, `masterAuth` e `createServerApp`.
3. **T-04** (`database.ts`) + **T-05** / **TM-01** (`001_initial_schema.sql`) — base de persistência necessária para todos os módulos de negócio.
4. **T-06** (`master-identity.ts`) — depende apenas de `HttpError` (T-02).
5. **T-07** (`app.ts`) e **T-08** (`index.ts`) — dependem de T-01..T-06 e dos módulos de negócio (`campanhas`, `cenarios`, `personagens`, `sessoes`).
6. **TT-01..TT-07** — cobertura automatizada de todo o núcleo.
7. **T-09** e **T-10** — evoluções de resiliência e segurança após validação das lacunas em `questions.md`.

## Lacunas Pendentes (Resolvidas via Validação Humana — 🟢)

> Todas as 5 lacunas críticas da unit (`Q-CORE-01`..`Q-CORE-05`) foram validadas pelo stakeholder em 2026-12-04 (nenhuma lacuna aberta). Os comportamentos abaixo refletem decisões para evolução/reimplementação; o estado atual do código legado permanece documentado em `requirements.md` e `design.md`.

- **Q-CORE-01 (ACH-13) — 🟢 Resolvida:** falhar fechado no boot quando `AUTH_MODE` receber valor inválido (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`).
- **Q-CORE-02 (ACH-14) — 🟢 Resolvida:** retornar mensagem genérica ao cliente em HTTP `500` e logar detalhes/stack trace via `logger.error` no servidor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`).
- **Q-CORE-03 (ADR-007 / ACH-03) — 🟢 Resolvida:** adotar cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF na aplicação web e permitir JWT Bearer de curta duração para clientes nativos/integrações externas; migrar campanhas existentes via processo de associação de proprietário sem manter `local-master-1` como credencial padrão (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`); e expor endpoints públicos por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`).
- **Q-CORE-04 — 🟢 Resolvida:** adicionar variável `CORS_ORIGIN` com allowlist por ambiente, mantendo `*` apenas em dev/LAN (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`).
- **Q-CORE-05 — 🟢 Resolvida:** executar cada arquivo SQL de `runMigrations` dentro de transação (`BEGIN`/`COMMIT`/`ROLLBACK`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`).
