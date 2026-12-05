# Núcleo do Servidor, Lacunas e Perguntas para Validação Humana

> Consolidação de lacunas (🔴) e inferências críticas (🟡) da unit `nucleo-servidor` (`apps/server/src/{index,app}.ts`, `config/`, `db/`, `middleware/`, `utils/`) que exigem decisão técnica ou de produto antes de evoluções/reimplementação.
> Escala de confiança: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## Perguntas Respondidas (🟢)

### Q-CORE-01 — Falha aberta de `AUTH_MODE` com `HOST=0.0.0.0` (ACH-13) 🟢
- **Contexto no código:** Em `apps/server/src/config/env.ts:35-36`, `const host = process.env.HOST || '0.0.0.0'` e `const authMode = process.env.AUTH_MODE === 'credentials' ? 'credentials' : 'local'`. Qualquer erro de digitação (ex.: `AUTH_MODE=credential` ou `AUTH_MODE=prod`) reverte silenciosamente para `'local'`, concedendo privilégios totais de `local-master-1` a qualquer dispositivo na rede.
- **Pergunta:** Quando `AUTH_MODE` for informado com valor fora de `{'local', 'credentials'}`, o servidor deve **falhar fechado na inicialização** (lançando erro e abortando o boot) em vez de aplicar fallback silencioso para `'local'`? E em `AUTH_MODE=local`, `HOST` deve continuar `0.0.0.0` (necessário para jogadores no Wi-Fi local)?
- **Impacto:** Validação de configuração em `loadConfig` (`config/env.ts:33-57`) e experiência de deploy em nuvem/web.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`)
- **Resposta:** Sim — falhar fechado em valores inválidos de `AUTH_MODE` (abortando o boot) e adicionar `CORS_ORIGIN` (allowlist por ambiente, mantendo `*` apenas em dev/LAN).

### Q-CORE-02 — Vazamento de `err.message` e ausência de log em HTTP `500` (ACH-14) 🟢
- **Contexto no código:** Em `apps/server/src/utils/errors.ts:62-68`, qualquer erro não mapeado (`HttpError`, `ZodError`, `MulterError`) retorna HTTP `500 INTERNAL_ERROR` expondo `err.message` diretamente ao cliente (ex.: mensagens internas do `node:sqlite`, caminhos de disco ou detalhes de exceção) e **não registra nenhum log** via `logger.error`.
- **Pergunta:** Em erros `500 INTERNAL_ERROR`, o servidor deve retornar sempre uma mensagem genérica ao cliente (ex.: `'Erro interno inesperado.'`) — eventualmente expondo detalhes apenas fora de produção — e registrar `logger.error('http.unhandled_error', { method, path, message, stack })` no servidor?
- **Impacto:** Contrato de resposta de erro 500 (`contracts.md`), observabilidade e segurança contra vazamento de informações internas.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`)
- **Resposta:** Sim — retornar mensagem genérica em HTTP `500` ao cliente e logar detalhes/stack trace via `logger.error` no servidor.

### Q-CORE-03 — Provedor real de autenticação para `AUTH_MODE=credentials` e separação de rotas públicas (ADR-007 / ACH-03) 🟢
- **Contexto no código:** `createMasterIdentityMiddleware` (`apps/server/src/middleware/master-identity.ts:30-38`) bloqueia todas as rotas sob `/api` com `401 UNAUTHORIZED` quando `AUTH_MODE=credentials`, pois não há provedor de sessão/JWT nem rotas de cadastro/login (`/api/auth/*`). Além disso, `app.ts:63-75` aplica `masterAuth` a `createSessionRoutes`, o que também bloqueia `POST /api/sessions/:sessionId/participants` (entrada de jogador) nesse modo.
- **Pergunta:**
  1. Qual estratégia de autenticação deve ser adotada quando `AUTH_MODE=credentials` for ativado (ex.: JWT Bearer assinado, sessão persistida com cookie `HttpOnly`, hashing com `scrypt`/`argon2`, endpoints `/api/auth/register` e `/api/auth/login`)?
  2. Como ficam as campanhas já criadas sob `local-master-1` ao migrar uma instalação de `local` para `credentials`?
  3. Quais rotas devem ficar explicitamente fora de `masterAuth` (ex.: entrada pública de jogador via `roomCode`)?
- **Impacto:** Evolução da tabela `users`, criação de módulo de autenticação, reorganização de middlewares em `app.ts:63-75` e interoperabilidade com `sessoes` (`Q-SESS-01`, `Q-SESS-03`).
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-4]`)
- **Resposta:** (1) Preferir cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF para a aplicação web; permitir JWT Bearer de curta duração para clientes nativos ou integrações externas. (2) Migrar campanhas existentes via processo de associação de proprietário, sem manter `local-master-1` como credencial padrão. (3) Criar endpoints públicos por `roomCode` fora de `masterAuth` para entrada de jogadores.

### Q-CORE-04 — Política de CORS para Express e Socket.IO em ambiente web 🟢
- **Contexto no código:** `apps/server/src/app.ts:29-31,40` habilita `cors()` (equivalente a `origin: '*'`) no Express e `cors: { origin: '*' }` no `SocketIOServer`, sem suporte a allowlist via variável de ambiente.
- **Pergunta:** Para o cenário de hospedagem web futura (ADR-001/ADR-007), devemos introduzir uma variável de ambiente `CORS_ORIGIN` (mantendo `*` apenas como padrão local/dev ou restringindo a `PUBLIC_BASE_URL` quando `AUTH_MODE=credentials`)?
- **Impacto:** Configuração de `cors()` e `SocketIOServer` em `app.ts`, `.env.example` e `ServerConfig`.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`)
- **Resposta:** Sim — adicionar variável `CORS_ORIGIN` (allowlist por ambiente, mantendo `*` apenas em dev/LAN).

### Q-CORE-05 — Migrations transacionais em `runMigrations` 🟢
- **Contexto no código:** Em `apps/server/src/db/database.ts:38-44`, cada arquivo `.sql` é aplicado com `db.exec(sql)` seguido de `insertStmt.run(file, ...)` sem `BEGIN` / `COMMIT` / `ROLLBACK`. Caso uma futura migration (`002_*.sql`) falhe no meio do script, alterações anteriores permanecem no SQLite enquanto a versão não é registrada em `schema_migrations`, travando reinicializações subsequentes.
- **Pergunta:** Cada arquivo de migration deve ser envolvido em uma transação SQLite (`BEGIN` → `db.exec(sql)` → `INSERT schema_migrations` → `COMMIT`, com `ROLLBACK` no `catch`) antes de adicionar novas migrations ao projeto?
- **Impacto:** Confiabilidade de evoluções de schema em `apps/server/src/db/database.ts:38-44`.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`)
- **Resposta:** Sim — executar cada arquivo SQL de `runMigrations` dentro de transação (`BEGIN`/`COMMIT`/`ROLLBACK`).

---

## Pontos Inferidos para Confirmação (🟡)

### Q-CORE-06 — Encerramento gracioso no processo principal (`SIGINT`/`SIGTERM`) 🟡
- **Contexto no código:** `createServerApp()` implementa e exporta `close()` (`apps/server/src/app.ts:87-96`), mas `apps/server/src/index.ts:4-16` não captura `close` nem registra listeners para `SIGINT` ou `SIGTERM`. Ao encerrar o servidor com Ctrl+C ou stop de contêiner, `gateway.cleanup()`, `io.close()`, `httpServer.close()` e `db.close()` (checkpoint WAL) não são chamados.
- **Pergunta:** Devemos registrar handlers para `SIGINT` e `SIGTERM` em `index.ts` invocando `await close()` com encerramento limpo do processo?

### Q-CORE-07 — Tratamento de erros de parsing JSON (`express.json`) no `errorHandler` 🟡
- **Contexto no código:** `apps/server/src/app.ts:41` aplica `express.json({ limit: '2mb' })`. Em caso de JSON malformado (`SyntaxError` com `status: 400`) ou corpo maior que `2mb` (`PayloadTooLargeError` com `status: 413`), o erro gerado pelo `body-parser` não é instância de `HttpError`, `ZodError` nem `MulterError`, caindo no fallback `500 INTERNAL_ERROR` (`apps/server/src/utils/errors.ts:62-68`).
- **Pergunta:** O `errorHandler` deve mapear explicitamente `SyntaxError` de body JSON para `400 INVALID_JSON` e `entity.too.large` para `413 PAYLOAD_TOO_LARGE`?

### Q-CORE-08 — Validação de variáveis de ambiente, carregamento de `.env` e `LOG_SILENT` 🟡
- **Contexto no código:** `loadConfig` converte `PORT` e `MASTER_HEARTBEAT_TIMEOUT_MS` com `Number(...)` sem rejeitar `NaN` ou valores ≤ 0 (`config/env.ts:34,42`); o servidor não carrega automaticamente arquivos `.env` (sem `dotenv`); `LOG_SILENT` é lida em `utils/logger.ts:6` sem constar em `.env.example` nem em `ServerConfig`; e `AI_PROVIDER`/`AI_API_KEY` estão apenas em `.env.example:21-22`.
- **Pergunta:** Devemos validar todas as variáveis de ambiente na inicialização (ex.: schema Zod para `process.env`), documentar `LOG_SILENT` em `.env.example` e adotar `--env-file=.env` (nativo do Node) nos scripts de `package.json`?

### Q-CORE-09 — Profundidade do `GET /api/health` e higiene de índices do schema 🟡
- **Contexto no código:** `GET /api/health` (`app.ts:43-49`) responde estaticamente sem testar conectividade com o SQLite (ex.: `SELECT 1`), e `001_initial_schema.sql:110-114` cria `idx_sessions_room_code` (redundante com `UNIQUE(room_code)`) enquanto não indexa `characters(campaign_id)` nem `session_participants(session_id)` (`erd-complete.md:128`). Além disso, `writeLog` (`utils/logger.ts:7-13`) permite que chaves de `meta` sobrescrevam `level`/`ts`/`service`/`event`.
- **Pergunta:**
  1. `GET /api/health` deve permanecer um liveness check leve ou incluir verificação do banco (`SELECT 1`)?
  2. Em uma próxima migration, devemos adicionar índices para `characters(campaign_id)` e `session_participants(session_id)` e proteger os campos reservados no `logger` (espalhando `...meta` antes de `level`, `ts`, `service`, `event`)?
