# Núcleo do Servidor, Contratos Externos

> Especificação operacional das interfaces externas expostas pelo módulo `nucleo-servidor`: endpoint `GET /api/health`, servimento estático `GET /uploads/*`, fallback SPA, formato padrão de erro HTTP (`errorHandler`), contrato de variáveis de ambiente e formato de log estruturado.
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Convenções Transversais do Servidor

- **Protocolo e Porta:** servidor unificado HTTP/1.1 + Socket.IO (namespace `/session` em `/socket.io`), padrão `HOST=0.0.0.0`, `PORT=3000` (`apps/server/src/index.ts:6`, `apps/server/src/config/env.ts:34-35`). 🟢
- **CORS:** no estado atual do código legado, habilitado para todas as origens (`*`) tanto no Express (`cors()`) quanto no Socket.IO (`cors: { origin: '*' }`) (`apps/server/src/app.ts:29-31,40`). *Decisão validada para evolução:* introduzir `CORS_ORIGIN` (allowlist por ambiente), mantendo `*` apenas em dev/LAN (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`). 🟢
- **Body JSON:** `express.json({ limit: '2mb' })` aplicado globalmente (`apps/server/src/app.ts:41`). 🟢
- **Autenticação `/api` (`masterAuth`):** no estado atual do código legado, todas as rotas sob `/api` **exceto** `GET /api/health` passam por `createMasterIdentityMiddleware(config.authMode)` (`apps/server/src/app.ts:43-49,63-75`): 🟢
  - `AUTH_MODE=local`: sem credencial exigida; injeta `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`.
  - `AUTH_MODE=credentials`: exige `Authorization: Bearer <token>`, mas sempre retorna `401 UNAUTHORIZED` (provedor não implementado no legado).
  - *Decisão validada para evolução:* em `credentials`, preferir cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF para a aplicação web e permitir JWT Bearer de curta duração para clientes nativos/integrações externas (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`); expor endpoints públicos de entrada de jogadores por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`). 🟢

---

## 1. `GET /api/health` 🟢

- **Origem:** `apps/server/src/app.ts:43-49`
- **Autenticação:** Pública (registrada antes de `masterAuth`).
- **Headers / Parâmetros:** nenhum.
- **Resposta `200 OK` (`application/json`):**
  ```json
  {
    "status": "ok",
    "authMode": "local",
    "publicBaseUrl": "http://192.168.1.10:3000"
  }
  ```
  - `status`: literal `'ok'`.
  - `authMode`: `'local' | 'credentials'`.
  - `publicBaseUrl`: string sem barra final (`/`) configurada por `PUBLIC_BASE_URL` ou detectada via `detectLocalLanIp()`.
- **Erros:** nenhum previsto (não consulta banco SQLite nem disco; trata-se de liveness check do processo HTTP). 🟢

---

## 2. `GET /uploads/*` 🟢

- **Origem:** `apps/server/src/app.ts:52-60`
- **Autenticação:** Pública (sem `masterAuth`).
- **Comportamento:** serve arquivos estáticos a partir de `config.uploadDir` via `express.static`. Os arquivos gravados por `LocalAssetStorage` têm formato `/uploads/<uuid>.<png|jpg|webp>`.
- **Cabeçalhos garantidos na resposta:**
  - `X-Content-Type-Options: nosniff` (`app.ts:56`)
  - `Cache-Control: public, max-age=86400` (`app.ts:57`)
  - `Content-Type`, `ETag`, `Last-Modified` e `Content-Length` gerenciados pelo `express.static`. 🟢
- **Status codes:**
  - `200 OK` — arquivo encontrado.
  - `304 Not Modified` — cache condicional (`If-None-Match` / `If-Modified-Since`).
  - `404 Not Found` — arquivo inexistente (encaminhado ao próximo middleware; se `webDistDir` existir, a regex do SPA exclui `/uploads`, resultando em `404` padrão do Express). 🟢

---

## 3. Servimento Estático do Frontend e Fallback SPA (Condicional) 🟢

- **Origem:** `apps/server/src/app.ts:78-83`
- **Condição de ativação:** apenas quando `fs.existsSync(config.webDistDir)` (`<repoRoot>/apps/web/dist`) é verdadeiro na inicialização.
- **Rotas:**
  - Arquivos estáticos em `apps/web/dist` servidos diretamente na raiz (`/`).
  - `GET /^(?!\/api|\/uploads|\/socket\.io).*/` devolve `apps/web/dist/index.html` (`200 OK`, `text/html`).
- **Exclusões preservadas:** requisições iniciadas por `/api`, `/uploads` ou `/socket.io` **nunca** caem no fallback SPA (`app.ts:80`). 🟢

---

## 4. Formato Padrão de Erro HTTP (`errorHandler`) 🟢

- **Origem:** `apps/server/src/utils/errors.ts:5-69`
- **Envelope JSON (`application/json`):**
  ```json
  {
    "error": {
      "code": "STRING_EM_UPPER_SNAKE_CASE",
      "message": "Mensagem descritiva do erro",
      "details": [
        {
          "field": "caminho.do.campo",
          "message": "Motivo da falha no campo"
        }
      ]
    }
  }
  ```
  > O campo `details` é opcional (presente em `ZodError` e em `HttpError` quando informado no construtor; omitido na serialização JSON quando `undefined`). 🟢

### Tabela de Mapeamento de Exceções (`utils/errors.ts:17-69`) 🟢

| Tipo de erro | Status HTTP | `error.code` | `error.message` | `error.details` | Origem |
|--------------|-------------|--------------|-----------------|-----------------|--------|
| `HttpError` | `err.status` (ex.: `400`, `401`, `404`, `409`, `413`, `415`, `500`) | `err.code` (ex.: `UNAUTHORIZED`, `NOT_FOUND`, `VALIDATION_ERROR`, `ROOM_FULL`, `SESSION_CLOSED`, `UNSUPPORTED_MEDIA_TYPE`) | `err.message` | `err.details` (opcional) | `errors.ts:18-27` |
| `ZodError` | `400` | `VALIDATION_ERROR` | `err.issues[0]?.message \|\| 'Dados inválidos.'` | `[{ field: issue.path.join('.'), message: issue.message }]` | `errors.ts:29-41` |
| `multer.MulterError` (`code === 'LIMIT_FILE_SIZE'`) | `413` | `PAYLOAD_TOO_LARGE` | `'A imagem excede o limite máximo de 5 MB.'` | omitido | `errors.ts:43-52` |
| `multer.MulterError` (demais códigos) | `400` | `UPLOAD_ERROR` | `err.message` | omitido | `errors.ts:53-59` |
| Qualquer outro erro (fallback) | `500` | `INTERNAL_ERROR` | **Legado:** `err instanceof Error ? err.message : 'Erro interno inesperado.'` (**ACH-14**: vaza `err.message`). **Evolução validada:** mensagem genérica ao cliente + `logger.error` com stack trace no servidor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-5]`). | omitido | `errors.ts:62-68` |

### Respostas de Erro do Middleware `masterAuth` (`middleware/master-identity.ts:31-38`) 🟢

- **Sem header `Authorization: Bearer ...` em `AUTH_MODE=credentials` (`401`):**
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Autenticação do Mestre necessária."
    }
  }
  ```
- **Com header `Authorization: Bearer ...` em `AUTH_MODE=credentials` (`401`):**
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Modo credentials configurado sem provedor de sessão ativo."
    }
  }
  ```

---

## 5. Contrato de Variáveis de Ambiente 🟢

- **Origem:** `apps/server/src/config/env.ts:33-57`, `apps/server/src/utils/logger.ts:6`, `.env.example:1-22`
- **Carregamento:** lidas diretamente de `process.env` (não há `dotenv`; usar ambiente do SO ou `node --env-file=.env`). 🟢

| Variável | Obrigatória | Tipo / Valores | Padrão | Consumida por | Observações |
|----------|-------------|----------------|--------|---------------|-------------|
| `PORT` | Não | Número (porta TCP) | `3000` | `config/env.ts:34` | Convertida com `Number(process.env.PORT \|\| 3000)`; sem validação de `NaN` ou faixa `0..65535`. 🟢 |
| `HOST` | Não | String (IP/interface) | `'0.0.0.0'` | `config/env.ts:35` | Expõe o servidor a toda a rede local (LAN/Wi-Fi) por padrão. 🟢 |
| `AUTH_MODE` | Não | `'local' \| 'credentials'` | `'local'` | `config/env.ts:36` | **Legado (ACH-13):** qualquer valor ≠ `'credentials'` cai silenciosamente em `'local'`. **Evolução validada:** falhar fechado (abortar boot) em valores inválidos (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`). 🟢 |
| `CORS_ORIGIN` *(evolução validada)* | Não | String / allowlist de origens | `*` apenas em dev/LAN | **Ainda não existe no legado** | **Decisão validada para evolução:** controlar origens permitidas em Express e Socket.IO por ambiente (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`). 🟢 |
| `DATA_DIR` | Não | Caminho (relativo ao `repoRoot` ou absoluto) | `'./data'` | `config/env.ts:37,39` | Define base para `dbPath = path.join(dataDir, 'rpg-game.db')` e padrão de `UPLOAD_DIR`. 🟢 |
| `UPLOAD_DIR` | Não | Caminho (relativo ao `repoRoot` ou absoluto) | `<DATA_DIR>/uploads` | `config/env.ts:38` | Criado automaticamente via `fs.mkdirSync(..., { recursive: true })` em `app.ts:24`. 🟢 |
| `PUBLIC_BASE_URL` | Não | URL HTTP(S) | `http://<IPv4 LAN>:<PORT>` | `config/env.ts:40-41` | Barra final (`/`) removida; usada em `GET /api/health`, banner de boot e geração de `inviteUrl` das sessões. 🟢 |
| `MASTER_HEARTBEAT_TIMEOUT_MS` | Não | Número (ms) | `10000` | `config/env.ts:42` | Timeout após desconexão do último socket Mestre antes do auto-lock (`LOCKED_NARRATION`); sem validação de `NaN`/negativo. 🟢 |
| `LOG_SILENT` | Não | `'true'` \| outro | `undefined` (ativo) | `utils/logger.ts:6` | **Não documentada em `.env.example`** nem presente em `ServerConfig`; silencia logs JSON quando exatamente `'true'`. 🟢 |
| `AI_PROVIDER` | Não | String | `''` (`.env.example:21`) | **Não lida no código** | Reservada para a futura Feature 002 (Assistente de IA em nuvem). 🟢 |
| `AI_API_KEY` | Não | String (segredo) | `''` (`.env.example:22`) | **Não lida no código** | Reservada para a futura Feature 002 (Assistente de IA em nuvem). 🟢 |

> **Campos derivados apenas em `ServerConfig` (sem variável de ambiente dedicada, sobrescrevíveis via `overrides`):** `dbPath` (`path.join(dataDir, 'rpg-game.db')`) e `webDistDir` (`path.resolve(repoRoot, 'apps/web/dist')`) (`config/env.ts:39,43,55`). 🟢

---

## 6. Contrato de Log Estruturado (`logger`) 🟢

- **Origem:** `apps/server/src/utils/logger.ts:1-33`
- **Destino:** `stdout` (`console.log` para `info`), `stderr` (`console.warn` para `warn`, `console.error` para `error`).
- **Formato NDJSON:**
  ```json
  {
    "level": "info",
    "ts": "2026-12-04T22:00:00.000Z",
    "service": "rpg-game-server",
    "event": "server.started",
    "localUrl": "http://localhost:3000",
    "networkUrl": "http://192.168.1.10:3000",
    "authMode": "local",
    "dataDir": "/caminho/para/data"
  }
  ```
