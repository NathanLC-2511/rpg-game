# Núcleo do Servidor, Design Técnico

> Especificação de design técnico da unit `nucleo-servidor` (`apps/server/src/{index,app}.ts`, `config/env.ts`, `db/database.ts`, `db/migrations/001_initial_schema.sql`, `middleware/master-identity.ts`, `utils/errors.ts`, `utils/logger.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP próprios do núcleo 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/health` | — (público, montado antes de `masterAuth`) | `{ status: 'ok', authMode: 'local' \| 'credentials', publicBaseUrl: string }` | 200 |
| GET / HEAD | `/uploads/*` | Caminho relativo ao arquivo em `config.uploadDir` (público) | Binário do asset + `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=86400` | 200, 304, 404 |
| GET / HEAD | `/*` (estático SPA, condicional) | Quando `fs.existsSync(config.webDistDir)` | Arquivo estático de `apps/web/dist` ou `index.html` (exceto `/api*`, `/uploads*`, `/socket.io*`) | 200, 304 |

### Classes, Tipos e Funções Exportadas 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `createServerApp` (`app.ts:22`) | `(overrides?: Partial<ServerConfig>)` | `{ app, httpServer, io, config, db, sessions, gateway, close }` | Factory principal de composição e DI manual do servidor. |
| `close` (`app.ts:87`) | `()` | `Promise<void>` | Limpa `gateway`, fecha `io`, fecha `httpServer` (se `listening`) e fecha `db`. |
| `ServerConfig` (`config/env.ts:8`) | Interface com 9 campos | — | `port`, `host`, `authMode`, `dataDir`, `dbPath`, `uploadDir`, `publicBaseUrl`, `masterHeartbeatTimeoutMs`, `webDistDir`. |
| `detectLocalLanIp` (`config/env.ts:20`) | `()` | `string` | Primeiro IPv4 não interno em `os.networkInterfaces()`, fallback `'localhost'`. |
| `loadConfig` (`config/env.ts:33`) | `(overrides?: Partial<ServerConfig>)` | `ServerConfig` | Lê `process.env`, aplica padrões, remove `/` final de `publicBaseUrl` e mescla `...overrides` ao fim. |
| `openDatabase` (`db/database.ts:8`) | `(dbPath: string)` | `DatabaseSync` | Cria pasta pai (exceto `:memory:`), ativa `foreign_keys=ON` e `WAL` (exceto `:memory:`), executa `runMigrations`. |
| `runMigrations` (`db/database.ts:21`) | `(db: DatabaseSync)` | `void` | Aplica `db/migrations/*.sql` em ordem alfabética registrando em `schema_migrations`. |
| `MasterIdentity` (`middleware/master-identity.ts:4`) | `{ id: string; name: string; role: 'master' }` | — | Estende `Express.Request` com `master?: MasterIdentity` (`:10-16`). |
| `createMasterIdentityMiddleware` (`middleware/master-identity.ts:18`) | `(authMode: 'local' \| 'credentials')` | `RequestHandler` | Injeta `local-master-1` em `local`; retorna `401 UNAUTHORIZED` em `credentials`. |
| `HttpError` (`utils/errors.ts:5`) | `new HttpError(status, code, message, details?)` | `HttpError` | Estende `Error`; `details?: Array<{ field?: string; message: string }>`. |
| `errorHandler` (`utils/errors.ts:17`) | `(err: unknown, _req, res, _next)` | `void` | Middleware de erro Express de 4 argumentos; traduz para `{ error: { code, message, details? } }`. |
| `logger` (`utils/logger.ts:23`) | `{ info, warn, error }(event: string, meta?: LogMeta)` | `void` | Emite linha JSON no `console`; respeita `process.env.LOG_SILENT === 'true'`. |

## Fluxo Principal

### 1. Boot e composição da aplicação (`index.ts` → `app.ts`) 🟢
1. `apps/server/src/index.ts:4` chama `createServerApp()` sem `overrides`.
2. `createServerApp` (`app.ts:23-24`) chama `loadConfig(overrides)` e cria `config.uploadDir` recursivamente com `fs.mkdirSync(..., { recursive: true })`.
3. `openDatabase(config.dbPath)` (`app.ts:26`, `db/database.ts:8-19`) garante o diretório pai, instancia `new DatabaseSync(dbPath)`, executa `PRAGMA foreign_keys = ON;`, ativa `PRAGMA journal_mode = WAL;` (se `dbPath !== ':memory:'`) e invoca `runMigrations(db)`.
4. `app.ts:27-31` cria `express()`, `http.createServer(app)` e `new SocketIOServer(httpServer, { cors: { origin: '*' } })`.
5. `app.ts:33-38` instancia manualmente os serviços de domínio e infraestrutura: `CampaignRepository(db)`, `ScenarioRepository(db)`, `CharacterRepository(db)`, `LocalAssetStorage(config.uploadDir)`, `SessionEngine(db, campaigns, scenarios, characters, config.publicBaseUrl)` e `SessionGateway(io, sessions, config.masterHeartbeatTimeoutMs)`.
6. `app.ts:40-41` registra middlewares globais `cors()` e `express.json({ limit: '2mb' })`.
7. `app.ts:43-49` registra `GET /api/health` fora de `masterAuth`.
8. `app.ts:52-60` monta `express.static(config.uploadDir)` sob `/uploads` injetando `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`.
9. `app.ts:63-75` cria `masterAuth = createMasterIdentityMiddleware(config.authMode)` e monta os 4 routers sob `/api` protegidos por `masterAuth`:
   - `createCampaignRoutes({ campaigns, scenarios, characters, sessions })`
   - `createScenarioRoutes({ campaigns, scenarios, storage })`
   - `createCharacterRoutes({ campaigns, characters, onCharacterChanged: (campaignId) => gateway.broadcastCampaignUpdate(campaignId) })`
   - `createSessionRoutes({ sessions, gateway })`
10. `app.ts:78-83` verifica `fs.existsSync(config.webDistDir)`; se presente, monta `express.static(config.webDistDir)` e rota catch-all `app.get(/^(?!\/api|\/uploads|\/socket\.io).*/, ...)` devolvendo `index.html`.
11. `app.ts:85` registra `errorHandler` como último middleware da cadeia Express.
12. `index.ts:6-16` inicia `httpServer.listen(config.port, config.host)`, emite `logger.info('server.started', { localUrl, networkUrl, authMode, dataDir })` e imprime banner legível no `console.log`.

### 2. Execução de migrations (`db/database.ts:21-45`) 🟢
1. Resolve `migrationsDir = path.join(__dirname, 'migrations')` e lista arquivos terminados em `.sql` ordenados lexicograficamente (`.sort()`).
2. Executa `CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TEXT NOT NULL);`.
3. Prepara `SELECT version FROM schema_migrations WHERE version = ?` e `INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)`.
4. Para cada arquivo, pula se já registrado; caso contrário, lê o arquivo UTF-8, executa `db.exec(sql)` e grava `(file, new Date().toISOString())`.

### 3. Resolução de identidade (`middleware/master-identity.ts:18-39`) 🟢
1. Para toda requisição sob `/api` (exceto `/api/health`):
   - Se `authMode === 'local'`: popula `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }` e chama `next()`.
   - Se `authMode === 'credentials'`: verifica `req.headers.authorization?.startsWith('Bearer ')`; se ausente, chama `next(new HttpError(401, 'UNAUTHORIZED', 'Autenticação do Mestre necessária.'))`; se presente, chama `next(new HttpError(401, 'UNAUTHORIZED', 'Modo credentials configurado sem provedor de sessão ativo.'))`.

### 4. Tratamento de erros (`utils/errors.ts:17-69`) 🟢
1. `HttpError` → `res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } })`.
2. `ZodError` → `res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.issues[0]?.message || 'Dados inválidos.', details: err.issues.map(i => ({ field: i.path.join('.'), message: i.message })) } })`.
3. `multer.MulterError`:
   - `err.code === 'LIMIT_FILE_SIZE'` → `413` com `code: 'PAYLOAD_TOO_LARGE'` e mensagem fixa `'A imagem excede o limite máximo de 5 MB.'`.
   - Qualquer outro `MulterError` → `400` com `code: 'UPLOAD_ERROR'` e `message: err.message`.
4. Fallback → `500` com `code: 'INTERNAL_ERROR'` e `message: err instanceof Error ? err.message : 'Erro interno inesperado.'`.

### 5. Encerramento gracioso (`app.ts:87-94`) 🟢
1. Chama `gateway.cleanup()` (cancela timers pendentes de desconexão do Mestre).
2. Aguarda `io.close()` encerrar conexões Socket.IO.
3. Se `httpServer.listening`, aguarda `httpServer.close()`.
4. Fecha a conexão SQLite síncrona com `db.close()`.

## Fluxos Alternativos

- **Banco em memória (`dbPath === ':memory:'`):** `openDatabase` pula `fs.mkdirSync` e `PRAGMA journal_mode = WAL;`, mantendo `PRAGMA foreign_keys = ON;` e `runMigrations(db)` (`db/database.ts:9-17`). 🟢
- **`AUTH_MODE` inválido ou ausente (ACH-13):** `loadConfig` resolve `'local'` para qualquer valor diferente da string exata `'credentials'` (`config/env.ts:36`). 🟢
- **`PORT` ou `MASTER_HEARTBEAT_TIMEOUT_MS` não numéricos:** `Number(process.env.PORT || 3000)` e `Number(process.env.MASTER_HEARTBEAT_TIMEOUT_MS || 10000)` não possuem validação de `NaN` ou faixa (`apps/server/src/config/env.ts:34,42`). 🟢
- **Sem interface IPv4 externa ativa:** `detectLocalLanIp()` retorna `'localhost'`, produzindo `publicBaseUrl = 'http://localhost:<port>'` (`config/env.ts:20-31,41`). 🟢
- **`apps/web/dist` ausente (ex.: modo `dev` com Vite):** o bloco condicional de estático/SPA não é registrado (`app.ts:78-83`). 🟢
- **JSON malformado ou maior que `2mb` no body:** `express.json({ limit: '2mb' })` gera um `SyntaxError` / `PayloadTooLargeError` (do `body-parser`, que não herda de `HttpError`/`ZodError`/`MulterError`); como `errorHandler` testa apenas essas três classes (`apps/server/src/utils/errors.ts:18,29,43`), o erro cai no fallback `500 INTERNAL_ERROR` com `err.message` em vez de `400`/`413` (`apps/server/src/app.ts:41`, `apps/server/src/utils/errors.ts:62-68`). 🟢
- **Logs silenciados:** quando `process.env.LOG_SILENT === 'true'`, `writeLog` retorna imediatamente sem chamar `console.*` (`utils/logger.ts:6`). 🟢

## Dependências

- **Módulos nativos do Node.js:** `node:fs`, `node:path`, `node:http`, `node:os`, `node:url`, `node:sqlite` (`DatabaseSync`) — sistema de arquivos, HTTP, rede local e persistência SQLite sem dependências nativas externas (`app.ts:1-3`, `config/env.ts:1-3`, `db/database.ts:1-4`). 🟢
- **`express` (`^5.1.0`)** — servidor HTTP, roteamento, estáticos e tratamento de erros (`apps/server/package.json:16`). 🟢
- **`cors` (`^2.8.5`)** — cabeçalhos CORS liberados no Express (`app.ts:5,40`). 🟢
- **`socket.io` (`^4.8.1`)** — transporte WebSocket acoplado ao mesmo `httpServer` (`app.ts:6,29-31`). 🟢
- **`zod` (`^3.24.2`) e `multer` (`^2.0.0`)** — inspeção de instâncias `ZodError` e `multer.MulterError` em `errorHandler` (`utils/errors.ts:2-3,29,43`). 🟢
- **Módulos internos compostos em `app.ts`:** `LocalAssetStorage` (`storage/asset-storage.ts`), `CampaignRepository` + `createCampaignRoutes`, `ScenarioRepository` + `createScenarioRoutes`, `CharacterRepository` + `createCharacterRoutes`, `SessionEngine` + `SessionGateway` + `createSessionRoutes` (`app.ts:10-19`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Factory `createServerApp(overrides)` com injeção manual de dependências (sem container DI), separada do `listen()` em `index.ts` para permitir testes E2E isolados | `apps/server/src/app.ts:22-97`, `apps/server/src/index.ts:1-6` | 🟢 |
| Persistência em `node:sqlite` (`DatabaseSync`) com `PRAGMA foreign_keys = ON`, `journal_mode = WAL` e migrations SQL puras em disco (`ADR-002`) | `apps/server/src/db/database.ts:4-45`, `apps/server/package.json:8` | 🟢 |
| Execução de cada arquivo `.sql` de migration fora de transação (`db.exec(sql)` seguido de `INSERT` em `schema_migrations`) | `apps/server/src/db/database.ts:41-43` | 🟢 |
| Estratégia `AUTH_MODE` com modo `local` padrão + tabela `users` e seed `local-master-1` desde a v1 para evitar migração de dados ao ativar login (`ADR-007`) | `apps/server/src/middleware/master-identity.ts:18-39`, `001_initial_schema.sql:6-13,116-117` | 🟢 |
| Sem loader automático de `.env` (sem `dotenv`): o código assume variáveis já presentes em `process.env` (ou passadas via `--env-file` do Node) | `apps/server/package.json:13-20`, `apps/server/src/config/env.ts:34-42` | 🟢 |
| Resolução de `DATA_DIR`, `UPLOAD_DIR` e `webDistDir` relativa a `repoRoot = path.resolve(__dirname, '../../../..')` (funciona tanto em `src/config` quanto em `dist/config`) | `apps/server/src/config/env.ts:5-6,37-38,43` | 🟢 |
| Acoplamento reativo entre `characters` e `sessions` feito por callback `onCharacterChanged` na composição (`app.ts`) para evitar dependência direta de `characters` em `SessionGateway` | `apps/server/src/app.ts:69-73` | 🟢 |
| `001_initial_schema.sql` usa `TEXT` UUID para PKs, `TEXT` ISO-8601 para datas, `INTEGER` para booleanos, `*_json` sem `CHECK(json_valid)` e referências lógicas sem FK em `current_scenario_id`, `active_scenario_id` e `active_player_id` | `apps/server/src/db/migrations/001_initial_schema.sql:15-108` | 🟢 |
| `errorHandler` retorna `err.message` em erros `500` sem filtragem e sem `logger.error` (`ACH-14`) | `apps/server/src/utils/errors.ts:62-68` | 🟢 |
| `logger` usa JSON puro sobre `console.{log,warn,error}` sem dependência externa (pino/winston), espalhando `...meta` após os campos fixos | `apps/server/src/utils/logger.ts:5-21` | 🟢 |

## Estado Interno

O núcleo não mantém estado de negócio em memória além das referências de ciclo de vida retornadas por `createServerApp` (`app`, `httpServer`, `io`, `config`, `db`, `sessions`, `gateway`). 🟢

### Schema completo gerenciado por `001_initial_schema.sql` (`apps/server/src/db/migrations/001_initial_schema.sql:1-117`) 🟢

| Tabela | Colunas principais | Chaves / Restrições |
|--------|--------------------|---------------------|
| `schema_migrations` (`:1-4`) | `version`, `applied_at` | `PK(version)` — controle de migrations aplicadas |
| `users` (`:6-13`) | `id`, `name`, `email`, `password_hash`, `role` (`'master'`), `created_at` | `PK(id)`, `UNIQUE(email)`; seed `'local-master-1'` (`:116-117`) |
| `campaigns` (`:15-27`) | `id`, `owner_id`, `title`, `theme`, `summary`, `basic_rules`, `status` (`'active'`), `current_scenario_id`, `snapshot_json`, `created_at`, `updated_at` | `PK(id)`, `FK(owner_id) → users(id)` (sem `ON DELETE`); `current_scenario_id` sem FK |
| `story_milestones` (`:29-37`) | `id`, `campaign_id`, `order_index`, `title`, `description`, `is_completed` (`0`), `completed_at` | `PK(id)`, `FK(campaign_id) → campaigns(id) ON DELETE CASCADE` |
| `campaign_memory` (`:39-44`) | `campaign_id`, `lore_summary`, `private_notes`, `updated_at` | `PK/FK(campaign_id) → campaigns(id) ON DELETE CASCADE` (1:1) |
| `scenarios_2d` (`:46-59`) | `id`, `campaign_id`, `name`, `mode`, `grid_width` (`16`), `grid_height` (`12`), `tileset_theme` (`'tavern'`), `background_image_url`, `layers_json`, `spawn_points_json` (`'[]'`), `created_at`, `updated_at` | `PK(id)`, `FK(campaign_id) → campaigns(id) ON DELETE CASCADE` |
| `characters` (`:61-72`) | `id`, `campaign_id`, `name`, `archetype` (`'Aventureiro'`), `sprite_id` (`'hero-knight'`), `attributes_json` (`'{}'`), `notes`, `pos_x` (`1`), `pos_y` (`1`), `updated_at` | `PK(id)`, `FK(campaign_id) → campaigns(id) ON DELETE CASCADE` |
| `live_sessions` (`:74-85`) | `id`, `campaign_id`, `room_code`, `control_mode` (`'LOCKED_NARRATION'`), `active_player_id`, `active_scenario_id`, `dynamic_overrides_json` (`'{}'`), `status` (`'active'`), `created_at`, `closed_at` | `PK(id)`, `FK(campaign_id) → campaigns(id) ON DELETE CASCADE`, `UNIQUE(room_code)`; `active_player_id` e `active_scenario_id` sem FK |
| `session_participants` (`:87-98`) | `id`, `session_id`, `character_id`, `player_name`, `player_token`, `connection_status` (`'online'`), `can_move` (`0`), `can_roll_dice` (`0`), `requested_dice`, `last_seen_at` | `PK(id)`, `FK(session_id) → live_sessions(id) ON DELETE CASCADE`, `FK(character_id) → characters(id) ON DELETE CASCADE`, `UNIQUE(player_token)` |
| `session_events` (`:100-108`) | `id`, `session_id`, `type`, `actor_role`, `actor_id`, `payload_json` (`'{}'`), `created_at` | `PK(id)`, `FK(session_id) → live_sessions(id) ON DELETE CASCADE` |

**Índices criados (`001_initial_schema.sql:110-114`):** 🟢
- `idx_campaigns_owner_status ON campaigns(owner_id, status)`
- `idx_milestones_campaign_order ON story_milestones(campaign_id, order_index)`
- `idx_scenarios_campaign ON scenarios_2d(campaign_id)`
- `idx_sessions_room_code ON live_sessions(room_code)` (redundante com `UNIQUE(room_code)` em `001_initial_schema.sql:77,113`) 🟢
- `idx_events_session_created ON session_events(session_id, created_at)`

## Observabilidade

- **Evento emitido pelo núcleo:** `logger.info('server.started', { localUrl, networkUrl, authMode, dataDir })` em `apps/server/src/index.ts:7-12`, seguido de resumo amigável em `console.log` (`index.ts:13-15`). 🟢
- **Formato padrão do `logger` (`utils/logger.ts:7-13`):** 🟢
  ```json
  { "level": "info|warn|error", "ts": "ISO-8601", "service": "rpg-game-server", "event": "<nome>", "...meta": "..." }
  ```
- **Lacunas de observabilidade identificadas:** 🟢
  - `errorHandler` não chama `logger.error(...)` em exceções `500` (nem registra stack trace ou `req.method`/`req.path`) (`utils/errors.ts:62-68`).
  - Não há middleware de request logging HTTP, request ID/correlation ID, métricas (Prometheus/OpenTelemetry) nem logs de aplicação de migrations em `runMigrations`.
  - Em `writeLog` (`apps/server/src/utils/logger.ts:7-13`), `...meta` é aplicado após `level`, `ts`, `service` e `event`, permitindo sobrescrita acidental desses campos reservados caso presentes em `meta`. 🟢

## Riscos e Lacunas

- 🟢 **Provedor ausente em `AUTH_MODE=credentials` + bloqueio da entrada de jogadores (ACH-03):** no estado atual do código legado, `createMasterIdentityMiddleware` rejeita todas as requisições `/api` com `401` em modo `credentials`, e `POST /api/sessions/:sessionId/participants` está montado atrás de `masterAuth` (`app.ts:63,75`, `master-identity.ts:30-38`). **Decisão validada para evolução/reimplementação:** adotar cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF na aplicação web e permitir JWT Bearer de curta duração para clientes nativos/integrações externas; migrar campanhas existentes via processo de associação de proprietário sem manter `local-master-1` como credencial padrão (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`); e criar endpoints públicos por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`).
- 🟢 **Falha aberta de `AUTH_MODE` com `HOST=0.0.0.0` (ACH-13):** no estado atual do código legado, erro de digitação em `AUTH_MODE` reverte silenciosamente para `'local'`, expondo acesso total de Mestre para toda a rede (`config/env.ts:35-36`). **Decisão validada para evolução/reimplementação:** falhar fechado (abortar o boot) em valores inválidos de `AUTH_MODE` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`).
- 🟢 **Vazamento de `err.message` em HTTP 500 (ACH-14):** no estado atual do código legado, erros internos (SQLite, filesystem, exceções inesperadas) expõem `err.message` diretamente ao cliente e não são logados no servidor (`utils/errors.ts:62-68`). **Decisão validada para evolução/reimplementação:** retornar mensagem genérica em HTTP `500` ao cliente e registrar detalhes/stack trace via `logger.error` no servidor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`).
- 🟢 **Política de CORS irrestrita (`origin: '*'`) para deploy web:** no estado atual do código legado, tanto Express quanto Socket.IO aceitam qualquer origem sem allowlist por ambiente (`app.ts:29-31,40`). **Decisão validada para evolução/reimplementação:** introduzir variável `CORS_ORIGIN` com allowlist por ambiente, mantendo `*` apenas em dev/LAN (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`).
- 🟢 **Migrations fora de transação:** no estado atual do código legado, falha no meio de um arquivo `.sql` em `runMigrations` pode deixar o banco em estado parcialmente migrado e sem registro em `schema_migrations` (`db/database.ts:38-44`). **Decisão validada para evolução/reimplementação:** envolver cada arquivo SQL de `runMigrations` em transação (`BEGIN`/`COMMIT`/`ROLLBACK`) antes de novas migrations (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`).
- 🟢 **Ausência de shutdown hooks (`SIGINT`/`SIGTERM`) em `index.ts`:** o entrypoint desestrutura apenas `{ httpServer, config }` e não registra listeners para `SIGINT`/`SIGTERM`, deixando de invocar `close()` em encerramento do processo (`apps/server/src/index.ts:4-16`, `apps/server/src/app.ts:87-96`).
- 🟢 **Erros do `express.json()` caem em HTTP 500:** `errorHandler` inspeciona apenas `HttpError`, `ZodError` e `MulterError`, fazendo JSON malformado ou payload > `2mb` cair no fallback `500 INTERNAL_ERROR` (`apps/server/src/app.ts:41`, `apps/server/src/utils/errors.ts:17-68`).
- 🟢 **Ausência de validação de variáveis numéricas e de loader automático de `.env`:** `PORT` e `MASTER_HEARTBEAT_TIMEOUT_MS` usam `Number(...)` sem rejeitar `NaN` ou valores inválidos, e não há dependência `dotenv` (`apps/server/src/config/env.ts:34,42`, `apps/server/package.json:13-20`).
- 🟢 **Índices ausentes e redundantes no schema inicial:** `idx_sessions_room_code` duplica `UNIQUE(room_code)` (`001_initial_schema.sql:77,113`), enquanto `characters(campaign_id)` e `session_participants(session_id)` não possuem `CREATE INDEX` explícitos (`001_initial_schema.sql:110-114`).
