# Núcleo do Servidor

> Especificação de requisitos da unit de módulo `nucleo-servidor` (módulo legado `apps/server/src`: `index.ts`, `app.ts`, `config/env.ts`, `db/database.ts`, `db/migrations/001_initial_schema.sql`, `middleware/master-identity.ts`, `utils/errors.ts`, `utils/logger.ts`, e `.env.example` — excluindo os módulos de negócio `campanhas`, `personagens`, `cenarios` e `sessoes`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Infraestrutura central do processo unificado Node.js do RPG Game que compõe a aplicação Express 5 + Socket.IO, carrega configurações de ambiente com detecção automática de IP LAN, inicializa e migra o banco SQLite nativo (`node:sqlite`), resolve a identidade do Mestre via `AUTH_MODE`, serve arquivos estáticos (`/uploads` e build SPA), trata erros HTTP de forma padronizada e emite logs JSON estruturados. 🟢

## Responsabilidades

- Compor e inicializar o servidor HTTP + WebSocket unificado via factory injetável `createServerApp(overrides)` e ponto de entrada `index.ts`, com rotina de encerramento gracioso `close()`. 🟢
- Carregar configurações a partir de variáveis de ambiente e `overrides`, incluindo detecção automática de endereço IPv4 local (`detectLocalLanIp`) para montar `publicBaseUrl`. 🟢
- Abrir e configurar o banco SQLite nativo (`node:sqlite` `DatabaseSync`), habilitar `PRAGMA foreign_keys = ON` e `journal_mode = WAL` (fora de `:memory:`), executar migrations SQL ordenadas alfabeticamente (`schema_migrations`) e garantir o seed idempotente do usuário `local-master-1`. 🟢
- Resolver a identidade do Mestre nas rotas `/api` por meio de `createMasterIdentityMiddleware(authMode)`, suportando o modo operacional `local` e o modo reservado `credentials`. 🟢
- Expor `GET /api/health`, servir arquivos de upload em `/uploads/*` com cabeçalhos seguros (`X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=86400`) e servir condicionalmente o bundle estático do frontend (`apps/web/dist`) com fallback SPA. 🟢
- Centralizar a tradução de exceções (`HttpError`, `ZodError`, `MulterError` e erros não previstos) no envelope JSON padrão em `errorHandler` e disponibilizar logging estruturado JSON (`logger`). 🟢

## Regras de Negócio

- **Inicialização de servidor unificado (ADR-001):** um único processo HTTP serve simultaneamente a API REST sob `/api`, o gateway Socket.IO sob `/socket.io`, os uploads estáticos em `/uploads` e, quando presente no disco, o bundle compilado do frontend em `apps/web/dist` (`apps/server/src/app.ts:27-83`, `apps/server/src/index.ts:4-16`). 🟢
- **Health check público:** `GET /api/health` é registrado antes do middleware `masterAuth`, respondendo HTTP `200` com `{ status: 'ok', authMode, publicBaseUrl }` independentemente do modo de autenticação (`apps/server/src/app.ts:43-49,63`). 🟢
- **Limite de payload JSON e CORS aberto:** a API aceita requisições com `Content-Type: application/json` até `2mb`, e tanto o Express (`cors()`) quanto o Socket.IO (`cors: { origin: '*' }`) liberam qualquer origem HTTP (`apps/server/src/app.ts:29-31,40-41`). 🟢
- **Servimento seguro de uploads estáticos:** arquivos em `config.uploadDir` são expostos em `GET /uploads/*` sem autenticação e com cabeçalhos obrigatórios `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400` (`apps/server/src/app.ts:52-60`). 🟢
- **Fallback SPA condicional:** quando `config.webDistDir` (`apps/web/dist`) existe no sistema de arquivos, o servidor monta `express.static(config.webDistDir)` e redireciona qualquer rota `GET` que não comece com `/api`, `/uploads` ou `/socket.io` para `index.html`; se o diretório não existir, o servidor sobe normalmente apenas como API + WebSocket (`apps/server/src/app.ts:78-83`). 🟢
- **Auto-detecção de IP LAN para `publicBaseUrl`:** na ausência de `PUBLIC_BASE_URL`, o servidor seleciona o primeiro endereço IPv4 não interno de `os.networkInterfaces()` (ou `'localhost'` caso nenhum seja encontrado), monta `http://<host>:<port>` e remove barra final (`/`) (`apps/server/src/config/env.ts:20-31,40-41`). 🟢
- **Falha aberta de `AUTH_MODE` (ACH-13):** no estado atual do código legado, `loadConfig` compara estritamente `process.env.AUTH_MODE === 'credentials'`; qualquer outro valor (ausente, vazio, erro de digitação como `'credential'` ou `'prod'`) cai silenciosamente em `'local'`, combinando-se ao padrão `HOST=0.0.0.0` que expõe acesso de Mestre a toda a rede local (`apps/server/src/config/env.ts:35-36`, `ADR-007`). **Decisão validada para evolução/reimplementação:** falhar fechado na inicialização (abortar o boot) quando `AUTH_MODE` receber valor inválido (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`). 🟢
- **Variáveis reservadas não consumidas:** `.env.example` declara `AI_PROVIDER` e `AI_API_KEY` (reservadas para a futura Feature 002), que não são lidas por `loadConfig` nem por qualquer arquivo do servidor; inversamente, `LOG_SILENT` é lida diretamente em `logger.ts:6` sem constar em `.env.example` nem em `ServerConfig` (`.env.example:20-22`, `apps/server/src/utils/logger.ts:6`). 🟢
- **Integridade referencial e modo WAL no SQLite (ADR-002):** toda conexão aberta via `openDatabase` executa `PRAGMA foreign_keys = ON;`; quando `dbPath !== ':memory:'`, cria o diretório pai recursivamente e ativa `PRAGMA journal_mode = WAL;` antes de rodar migrations (`apps/server/src/db/database.ts:8-19`). 🟢
- **Runner de migrations idempotente sem transação:** no estado atual do código legado, `runMigrations` lê `migrations/*.sql` em ordem lexicográfica (`.sort()`), cria `schema_migrations` se ausente, aplica com `db.exec(sql)` apenas os arquivos ainda não registrados e insere `(version, applied_at)`; cada arquivo é executado fora de transação explícita (`BEGIN`/`COMMIT`), logo uma falha intermediária pode deixar o schema parcialmente aplicado (`apps/server/src/db/database.ts:21-45`). **Decisão validada para evolução/reimplementação:** envolver a execução de cada arquivo SQL em `runMigrations` dentro de transação explícita (`BEGIN`/`COMMIT`/`ROLLBACK`) antes de novas migrations (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`). 🟢
- **Seed idempotente do Mestre Local:** `001_initial_schema.sql` insere `('local-master-1', 'Mestre Local', NULL, NULL, 'master', '2026-12-03T00:00:00.000Z')` em `users` via `INSERT OR IGNORE`, satisfazendo a chave estrangeira `campaigns.owner_id -> users(id)` no modo `local` (`apps/server/src/db/migrations/001_initial_schema.sql:116-117`). 🟢
- **Modo `local` vs. `credentials` em `masterAuth` (ADR-007 / ACH-03):** em `AUTH_MODE=local`, toda requisição sob `/api` (exceto `/api/health`) recebe `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }` sem credencial; em `AUTH_MODE=credentials`, toda requisição sob `/api` falha com `401 UNAUTHORIZED` (sem header `Bearer` → `'Autenticação do Mestre necessária.'`; com header `Bearer` → `'Modo credentials configurado sem provedor de sessão ativo.'`), bloqueando inclusive `POST /api/sessions/:sessionId/participants` (`apps/server/src/middleware/master-identity.ts:18-39`, `apps/server/src/app.ts:63-75`). 🟢
- **Tradução padronizada de erros e vazamento no 500 (ACH-14):** no estado atual do código legado, `errorHandler` converte `HttpError` (status e payload próprios), `ZodError` (`400 VALIDATION_ERROR` com `details` por campo), `MulterError` (`LIMIT_FILE_SIZE` → `413 PAYLOAD_TOO_LARGE`, demais → `400 UPLOAD_ERROR`) e qualquer outro erro em `500 INTERNAL_ERROR` expondo `err.message` bruto ao cliente, sem registrar log de erro (`apps/server/src/utils/errors.ts:17-69`). **Decisão validada para evolução/reimplementação:** retornar mensagem genérica ao cliente em HTTP `500` (ocultando `err.message` bruto de SQLite/filesystem) e registrar detalhes/stack trace via `logger.error` no servidor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`). 🟢
- **Ausência de encerramento gracioso em `index.ts`:** embora `createServerApp` retorne `close()` (que encerra `gateway`, `io`, `httpServer` e `db`), o ponto de entrada `index.ts` desestrutura apenas `{ httpServer, config }` e não registra handlers para `SIGINT`/`SIGTERM` (`apps/server/src/index.ts:4-16`, `apps/server/src/app.ts:87-96`). 🟢
- **Provedor real de autenticação em `AUTH_MODE=credentials` e separação de rotas públicas (ADR-007 / ACH-03):** no estado atual do código legado, `createMasterIdentityMiddleware` não implementa provedor real (retorna `401` em qualquer chamada sob `/api`) e `masterAuth` envolve inclusive `POST /api/sessions/:sessionId/participants` (`apps/server/src/middleware/master-identity.ts:30-38`, `apps/server/src/app.ts:63-75`). **Decisão validada para evolução/reimplementação:** (1) para `AUTH_MODE=credentials`, preferir cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF na aplicação web e permitir JWT Bearer de curta duração para clientes nativos ou integrações externas; (2) migrar campanhas existentes via processo de associação de proprietário, sem manter `local-master-1` como credencial padrão (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`); (3) expor endpoints públicos de entrada de jogadores por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`). 🟢
- **Política de CORS e exposição de rede em deploy web:** no estado atual do código legado, o servidor aplica `origin: '*'` no Express e Socket.IO e `HOST=0.0.0.0` sem lista de origens permitidas (`apps/server/src/app.ts:29-31,40`). **Decisão validada para evolução/reimplementação:** adicionar variável `CORS_ORIGIN` com allowlist por ambiente, mantendo `*` apenas em dev/LAN (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Carregar configuração de ambiente (`loadConfig`) com valores padrão, detecção automática de IP LAN (`detectLocalLanIp`) e suporte a `overrides` programáticos 🟢 | Must | `loadConfig()` resolve `PORT`, `HOST`, `AUTH_MODE`, `DATA_DIR`, `UPLOAD_DIR`, `dbPath`, `PUBLIC_BASE_URL` (sem `/` final), `MASTER_HEARTBEAT_TIMEOUT_MS` e `webDistDir`, permitindo sobrescrita em testes via `overrides`. |
| RF-02 | Inicializar banco SQLite nativo (`openDatabase`), configurar pragmas (`foreign_keys=ON`, `journal_mode=WAL` fora de `:memory:`) e aplicar migrations SQL pendentes (`runMigrations`) 🟢 | Must | Abrir o banco cria diretórios ausentes, executa `001_initial_schema.sql` uma única vez registrando em `schema_migrations`, aplica as 10 tabelas + 5 índices e semeia o usuário `local-master-1`. |
| RF-03 | Compor a aplicação HTTP + Socket.IO (`createServerApp`), registrar middlewares globais, módulos de negócio, callback de sincronização de personagens e `close()` gracioso 🟢 | Must | `createServerApp()` instancia repositórios, storage, `SessionEngine`, `SessionGateway`, monta as 4 famílias de rotas sob `/api`, conecta `onCharacterChanged` ao broadcast do gateway e encerra todos os recursos em `close()`. |
| RF-04 | Expor `GET /api/health` público informando estado do servidor, `authMode` e `publicBaseUrl` 🟢 | Must | `GET /api/health` responde HTTP `200` com `{ status: 'ok', authMode, publicBaseUrl }` mesmo quando `AUTH_MODE=credentials`. |
| RF-05 | Servir arquivos estáticos de upload em `/uploads/*` com cabeçalhos de segurança e cache 🟢 | Must | `GET /uploads/<arquivo>` devolve o arquivo de `config.uploadDir` com `X-Content-Type-Options: nosniff` e `Cache-Control: public, max-age=86400`. |
| RF-06 | Servir condicionalmente o bundle compilado do frontend (`apps/web/dist`) com fallback SPA excluindo `/api`, `/uploads` e `/socket.io` 🟢 | Should | Quando `webDistDir` existe, arquivos estáticos são servidos na raiz e rotas de navegação não-reservadas retornam `index.html`; quando ausente, o servidor sobe sem erro. |
| RF-07 | Resolver identidade do Mestre em rotas `/api` via `createMasterIdentityMiddleware` 🟢 | Must | Em `local`, anexa `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`; em `credentials`, rejeita com `401 UNAUTHORIZED`. |
| RF-08 | Padronizar tratamento central de erros HTTP (`HttpError` e `errorHandler`) 🟢 | Must | `HttpError`, `ZodError`, `MulterError` (`LIMIT_FILE_SIZE` → `413`, outros → `400`) e erros genéricos (`500`) retornam sempre `{ error: { code, message, details? } }`. |
| RF-09 | Emitir logs JSON estruturados (`logger`) com suporte a silenciamento via `LOG_SILENT=true` 🟢 | Should | `logger.{info,warn,error}(event, meta)` escreve uma linha JSON contendo `level`, `ts`, `service: 'rpg-game-server'`, `event` e metadados no stream correspondente do `console`, suprimindo saída quando `LOG_SILENT=true`. |
| RF-10 | Iniciar escuta do servidor no entrypoint `index.ts` exibindo URLs local e de rede Wi-Fi 🟢 | Must | Executar `index.ts` inicia `httpServer.listen(config.port, config.host)`, registra evento `server.started` via `logger.info` e imprime URLs no stdout. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Portabilidade / Runtime | Exige Node.js com suporte ao módulo nativo `node:sqlite` (`DatabaseSync`, Node ≥ 24 em produção/estável ou experimental em 22) e ESM (`"type": "module"`) | `apps/server/src/db/database.ts:4`, `apps/server/package.json:5`, `_reversa_sdd/adrs/002-sqlite-nativo.md:14` | 🟢 |
| Integridade de Dados | Integridade referencial ativada por conexão (`PRAGMA foreign_keys = ON`) e concorrência de leitura/escrita local via `PRAGMA journal_mode = WAL` em arquivos em disco | `apps/server/src/db/database.ts:13-16` | 🟢 |
| Segurança | Cabeçalho `X-Content-Type-Options: nosniff` em uploads estáticos e limite de corpo JSON em `2mb` contra payloads excessivos | `apps/server/src/app.ts:41,56` | 🟢 |
| Segurança | Ausência de autenticação efetiva em `AUTH_MODE=local`, falha aberta para valores desconhecidos de `AUTH_MODE` (ACH-13), CORS irrestrito (`*`), `HOST=0.0.0.0` e exposição de `err.message` em HTTP 500 (ACH-14) | `apps/server/src/config/env.ts:35-36`, `apps/server/src/app.ts:29-31,40`, `apps/server/src/utils/errors.ts:62-67` | 🟢 |
| Performance / Cache | Cache HTTP público de 24 horas (`max-age=86400`) para imagens servidas em `/uploads/*` | `apps/server/src/app.ts:57` | 🟢 |
| Performance | Acesso ao banco via `DatabaseSync` é síncrono na thread principal do Node.js (bloqueia o event loop em queries pesadas) | `apps/server/src/db/database.ts:4,12,42` | 🟢 |
| Observabilidade | Logs estruturados em formato NDJSON (uma linha JSON por evento) com timestamp ISO-8601 e identificador fixo `service: 'rpg-game-server'` | `apps/server/src/utils/logger.ts:5-21` | 🟢 |
| Testabilidade | `createServerApp(overrides)` e `openDatabase(':memory:')` permitem instanciar servidores isolados em porta efêmera (`port: 0`) e diretórios temporários com limpeza completa via `close()` | `apps/server/src/app.ts:22-26,87-96`, `apps/server/tests/master-api.test.ts:18-28,212`, `apps/server/tests/session-engine.test.ts:10` | 🟢 |
| Build / Empacotamento | O build TypeScript exige cópia explícita de `src/db/migrations` para `dist/db/migrations` para que `runMigrations` localize os arquivos `.sql` em produção | `apps/server/package.json:8`, `apps/server/src/db/database.ts:22` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Inicialização, banco SQLite e health check (feliz e falha)
Dado que o servidor é instanciado via createServerApp com dbPath em disco e diretórios ainda inexistentes
Quando createServerApp executa openDatabase e inicia a escuta HTTP
Então os diretórios de upload e banco são criados, PRAGMA foreign_keys=ON e journal_mode=WAL são aplicados, 001_initial_schema.sql é registrada em schema_migrations com o usuário local-master-1 e GET /api/health responde 200 com status "ok", authMode e publicBaseUrl

Dado que uma migration SQL em migrations/ contém sintaxe SQL inválida
Quando openDatabase invoca runMigrations
Então db.exec lança exceção interrompendo a inicialização do servidor sem inserir o arquivo em schema_migrations (podendo deixar comandos anteriores do mesmo arquivo aplicados por ausência de transação)

# Fluxo 2: Middleware de identidade do Mestre (feliz e falha)
Dado um servidor configurado com AUTH_MODE=local (ou valor ausente/desconhecido)
Quando um cliente envia GET /api/campaigns sem cabeçalho Authorization
Então masterAuth injeta req.master com id "local-master-1", name "Mestre Local" e role "master" e encaminha a requisição para a rota

Dado um servidor configurado com AUTH_MODE=credentials
Quando um cliente envia GET /api/campaigns sem Authorization Bearer
Então masterAuth encaminha HttpError 401 UNAUTHORIZED com mensagem "Autenticação do Mestre necessária."

Dado um servidor configurado com AUTH_MODE=credentials
Quando um cliente envia GET /api/campaigns com header "Authorization: Bearer token-qualquer"
Então masterAuth encaminha HttpError 401 UNAUTHORIZED com mensagem "Modo credentials configurado sem provedor de sessão ativo."

# Fluxo 3: Tratamento central de erros HTTP (feliz/mapeado e fallback 500)
Dado uma rota que valida o payload via Zod e recebe dados inválidos
Quando o ZodError chega ao errorHandler
Então a API responde 400 com { error: { code: "VALIDATION_ERROR", message: "<1ª issue>", details: [{ field, message }] } }

Dado um upload de imagem que excede o limite do Multer (LIMIT_FILE_SIZE)
Quando o MulterError chega ao errorHandler
Então a API responde 413 com { error: { code: "PAYLOAD_TOO_LARGE", message: "A imagem excede o limite máximo de 5 MB." } }

Dado uma exceção inesperada (new Error("falha interna X")) lançada em uma rota
Quando o erro chega ao errorHandler
Então a API responde 500 com { error: { code: "INTERNAL_ERROR", message: "falha interna X" } }

# Fluxo 4: Arquivos estáticos /uploads e fallback SPA (feliz e falha)
Dado um arquivo de imagem previamente salvo em config.uploadDir
Quando um cliente requisita GET /uploads/<arquivo>
Então o servidor responde 200 com o conteúdo do arquivo e cabeçalhos "X-Content-Type-Options: nosniff" e "Cache-Control: public, max-age=86400"

Dado que config.webDistDir existe contendo index.html
Quando um cliente requisita GET /rota-spa-desconhecida
Então o servidor responde com index.html

Dado que config.webDistDir existe contendo index.html
Quando um cliente requisita GET /api/rota-inexistente
Então o fallback SPA não intercepta a rota e o Express responde 404 (sem devolver index.html)

# Fluxo 5: Encerramento gracioso close() (feliz e caso de borda)
Dado uma instância de createServerApp em escuta HTTP com conexões Socket.IO e banco SQLite aberto
Quando close() é invocado
Então gateway.cleanup() limpa timers, io.close() fecha sockets, httpServer.close() encerra a porta e db.close() fecha a conexão SQLite

Dado uma instância de createServerApp que ainda não chamou httpServer.listen()
Quando close() é invocado
Então httpServer.close() é pulado (httpServer.listening === false), io e db são encerrados normalmente sem travar a Promise
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Composição da aplicação (`createServerApp`, rotas, Socket.IO, `close()`) 🟢 | Must | Ponto único de bootstrap para produção (`index.ts`) e para os testes E2E (`master-api.test.ts`, `realtime-session.test.ts`). |
| Persistência SQLite (`openDatabase`, `runMigrations`, `001_initial_schema.sql` + seed `local-master-1`) 🟢 | Must | Pré-requisito de todos os 4 módulos de negócio; exercitado em todas as 3 suítes de teste. |
| Configuração por ambiente (`loadConfig`, `detectLocalLanIp`) 🟢 | Must | Define caminhos de persistência, porta, `authMode`, `publicBaseUrl` (usada no `inviteUrl` das sessões) e `masterHeartbeatTimeoutMs`. |
| Middleware `createMasterIdentityMiddleware` (`AUTH_MODE=local`) 🟢 | Must | Sem `req.master`, nenhuma rota dos 4 módulos de negócio consegue identificar o dono (`owner_id`). |
| Tratamento central de erros (`HttpError`, `errorHandler`) 🟢 | Must | Contrato transversal de resposta de erro para todas as rotas HTTP e validações Zod/Multer; validado em `master-api.test.ts`. |
| Servimento de `/uploads/*` e `GET /api/health` 🟢 | Must | `/uploads/*` é indispensável para cenários `image_grid`; `/api/health` expõe diagnóstico e `publicBaseUrl`. |
| Servimento estático do frontend (`apps/web/dist`) + fallback SPA 🟢 | Should | Necessário para deploy unificado/porta única, mas dispensável em desenvolvimento (Vite em porta separada). |
| Logger JSON estruturado (`logger`) e `LOG_SILENT` 🟢 | Should | Usado em inicialização e eventos de domínio; falha de log não impede o fluxo de negócio. |
| Encerramento gracioso via `SIGINT`/`SIGTERM` no `index.ts` e validação estrita de `AUTH_MODE` / `PORT` 🟡 | Could | Ausentes no legado; desejáveis para robustez operacional e segurança em produção. |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e presença nos testes (`apps/server/tests/{master-api,realtime-session,session-engine}.test.ts`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/index.ts` | Bootstrap do processo (`createServerApp()`, `httpServer.listen`, `logger.info('server.started')`) | 🟢 |
| `apps/server/src/app.ts` | `createServerApp`, `GET /api/health`, static `/uploads`, montagem de routers `/api`, static/SPA `webDistDir`, `close` | 🟢 |
| `apps/server/src/config/env.ts` | `ServerConfig`, `detectLocalLanIp`, `loadConfig` | 🟢 |
| `apps/server/src/db/database.ts` | `openDatabase`, `runMigrations` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | 10 tabelas (`schema_migrations`, `users`, `campaigns`, `story_milestones`, `campaign_memory`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants`, `session_events`), 5 índices, seed `local-master-1` | 🟢 |
| `apps/server/src/middleware/master-identity.ts` | `MasterIdentity`, `Express.Request.master`, `createMasterIdentityMiddleware` | 🟢 |
| `apps/server/src/utils/errors.ts` | `HttpError`, `errorHandler` | 🟢 |
| `apps/server/src/utils/logger.ts` | `LogMeta`, `writeLog`, `logger` (`info`, `warn`, `error`) | 🟢 |
| `.env.example` | Documentação das variáveis de ambiente (`PORT`, `HOST`, `AUTH_MODE`, `DATA_DIR`, `UPLOAD_DIR`, `PUBLIC_BASE_URL`, `MASTER_HEARTBEAT_TIMEOUT_MS`, `AI_PROVIDER`, `AI_API_KEY`) | 🟢 |
| `apps/server/package.json` | Scripts `dev`, `build` (cópia de `migrations`), `start`, `test`, `typecheck` e dependências | 🟢 |
| `apps/server/tests/master-api.test.ts` | Exercita indiretamente `createServerApp`, `loadConfig(overrides)`, `openDatabase`, `masterAuth(local)`, `errorHandler` (`ZodError` 400, `HttpError` 415) e `close()` | 🟢 |
| `apps/server/tests/realtime-session.test.ts` | Exercita indiretamente `createServerApp`, Socket.IO com `cors: '*'`, `masterHeartbeatTimeoutMs` e `close()` | 🟢 |
| `apps/server/tests/session-engine.test.ts` | Exercita diretamente `openDatabase(':memory:')` e `001_initial_schema.sql` | 🟢 |
