# Sessões Ao Vivo, Contratos Externos

> Especificação operacional das 4 rotas HTTP (`apps/server/src/modules/sessions/session.routes.ts`) e do protocolo bidirecional Socket.IO no namespace `/session` (`apps/server/src/modules/sessions/session.gateway.ts`).
> Prefixo HTTP base: `/api` (montado em `apps/server/src/app.ts:63-75`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Convenções Transversais

### HTTP (`/api`)

- **Content-Type:** `application/json` (limite de payload: `2mb`, `apps/server/src/app.ts:41`). 🟢
- **Autenticação (`masterAuth`):** aplicada a todas as 4 rotas de sessão sob `/api`. Em `AUTH_MODE=local`, injeta `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`; em `AUTH_MODE=credentials`, sempre retorna `401 UNAUTHORIZED` (`apps/server/src/middleware/master-identity.ts:18-38`). 🟢
- **Envelope de erro padrão (`errorHandler`):** `apps/server/src/utils/errors.ts:17-69` 🟢
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | NOT_FOUND | UNAUTHORIZED | SESSION_CLOSED | ROOM_FULL | ROOM_CODE_EXHAUSTED | INTERNAL_ERROR",
      "message": "Mensagem legível",
      "details": [{ "field": "characterId", "message": "..." }]
    }
  }
  ```

### WebSocket (Socket.IO `/session`)

- **Namespace:** `/session` (`session.gateway.ts:26`), compartilhando o servidor HTTP Express com CORS aberto (`cors: { origin: '*' }`, `apps/server/src/app.ts:29-31`). 🟢
- **Salas internas por sessão:** `session:<sessionId>:public`, `session:<sessionId>:master` e `session:<sessionId>:player:<participantId>` (`session.gateway.ts:30-36,145`). 🟢
- **Envelope de Ack padrão (`AckFn`):** `session.gateway.ts:14` 🟢
  ```json
  {
    "ok": true,
    "state": "PublicSessionState (opcional)",
    "roll": "DiceRollEvent (apenas em player:roll_dice)"
  }
  ```
  Em erro:
  ```json
  {
    "ok": false,
    "error": {
      "code": "FORBIDDEN | COMMAND_FAILED | VALIDATION_ERROR | ACTION_LOCKED | OUT_OF_BOUNDS | TILE_BLOCKED | TILE_OCCUPIED | INVALID_DICE | NOT_FOUND",
      "message": "Mensagem legível"
    }
  }
  ```
- **Nota de erro em comandos `master:*`:** `safeMasterAction` captura qualquer exceção (`HttpError` ou `ZodError`) e converte sempre para `code: "COMMAND_FAILED"`, preservando apenas `err.message` (`session.gateway.ts:178-186`). 🟢

---

## Parte 1 — Contratos HTTP

### 1. `POST /api/campaigns/:campaignId/sessions` 🟢

- **Origem:** `session.routes.ts:18-27`, `session-engine.ts:188-221`
- **Path Params:** `campaignId: string`
- **Body:** nenhum (ignorado).
- **Comportamento idempotente:** valida posse da campanha (`campaigns.requireOwned`); se já existir sessão com `status = 'active'`, retorna a existente com HTTP `200`; caso contrário cria nova sessão em `LOCKED_NARRATION` com código de sala de 6 caracteres e responde `201`. 🟢
- **Resposta `201 Created` (nova) ou `200 OK` (já ativa):**
  ```json
  {
    "session": {
      "id": "uuid",
      "campaignId": "uuid",
      "roomCode": "ABCDEF",
      "inviteUrl": "http://localhost:3000/join/ABCDEF",
      "controlMode": "LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION",
      "activePlayerId": "uuid | null",
      "activeScenarioId": "uuid | null",
      "status": "active | paused | closed",
      "createdAt": "ISO-8601"
    }
  }
  ```
- **Efeitos colaterais:** registra evento `MODE_CHANGED` (`reason: 'SESSION_STARTED'`) e emite log `session.started`. 🟢
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha inexistente ou de outro Mestre), `500 ROOM_CODE_EXHAUSTED` (após 20 colisões de `room_code`).

---

### 2. `POST /api/sessions/:sessionId/close` 🟢

- **Origem:** `session.routes.ts:29-38`, `session-engine.ts:630-656`, `session.gateway.ts:49-61`
- **Path Params:** `sessionId: string`
- **Body:** nenhum.
- **Comportamento:** valida existência da sessão e posse da campanha (`requireOwned`), grava snapshot completo em `campaigns.snapshot_json`, força `status = 'closed'` e `control_mode = 'LOCKED_NARRATION'` (idempotente se já `closed`), cancela timer de desconexão do Mestre e emite `session:closed` às salas `:public` e `:master`. 🟢
- **Resposta `200 OK` (retornada na raiz, sem wrapper):**
  ```json
  {
    "sessionId": "uuid",
    "status": "closed",
    "savedAt": "ISO-8601"
  }
  ```
- **Efeitos colaterais:** evento `SESSION_CLOSED` (na primeira vez), broadcast WS `session:closed` e log `session.closed`. 🟢
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (sessão ou campanha não encontrada / outro Mestre).

---

### 3. `POST /api/sessions/:sessionId/participants` 🟢

- **Origem:** `session.routes.ts:7-10,40-53`, `session-engine.ts:236-282`
- **Path Params:** `sessionId: string`
- **Body (`AddParticipantSchema`):**
  ```json
  {
    "characterId": "string (min 1, obrigatório)",
    "playerName": "string (trim, 1..60, obrigatório)"
  }
  ```
- **Regras relevantes:**
  - Valida `status === 'active'` e lotação `< 8` **antes** de checar reentrada no código legado (`IR-09`). **Decisão validada para evolução:** validar `playerToken` de reentrada antes do limite de 8 participantes (sem ocupar nova vaga) e exigir `releaseParticipant` pelo Mestre para transferência de dispositivo ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-6]). 🟢
  - No código legado, se `characterId` já está vinculado à sessão, atualiza `player_name`/`connection_status = 'online'` e retorna o mesmo `playerToken` (`IR-01`). **Decisão validada para evolução:** bloquear reentrada em personagem já vinculado por outro dispositivo até `releaseParticipant` pelo Mestre ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]). 🟢
  - **Fluxo público de entrada (`ACH-03`):** no código legado, a rota é protegida por `masterAuth`, sem endpoint público por `roomCode` e sem checagem de `campaigns.owner_id`. **Decisão validada para evolução:** expor endpoints públicos por `roomCode` fora de `masterAuth`, incorporando as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na SPA `apps/web` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]). 🟢
- **Resposta `201 Created`:**
  ```json
  {
    "participant": {
      "id": "uuid",
      "playerToken": "48-hex-chars (192 bits)",
      "playerName": "string",
      "characterId": "uuid"
    }
  }
  ```
- **Efeitos colaterais:** broadcast WS `session:state` (`:public`) e `session:master_state` (`:master`). 🟢
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (sessão ou personagem fora da campanha), `409 SESSION_CLOSED`, `409 ROOM_FULL`.

---

### 4. `POST /api/sessions/:sessionId/participants/:participantId/release` 🟢

- **Origem:** `session.routes.ts:55-67`, `session-engine.ts:297-309`
- **Path Params:** `sessionId: string`, `participantId: string`
- **Body:** nenhum.
- **Comportamento:** remove fisicamente o participante de `session_participants` (invalidando o `playerToken`) e limpa `live_sessions.active_player_id` se coincidir com `participantId` (mantendo `control_mode` intacto). Não valida `campaigns.owner_id` (`session.routes.ts:55-67`, `session-engine.ts:297-309`). 🟢
- **Resposta `200 OK` (retornada na raiz):**
  ```json
  {
    "participantId": "uuid",
    "released": true
  }
  ```
- **Efeitos colaterais:** broadcast WS (`broadcastState`) e log `session.participant_released`. 🟢
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (sessão ou participante não encontrado).

---

## Parte 2 — Contratos Socket.IO (`/session`)

### 1. Handshake de Conexão 🟢

- **Origem:** `session.gateway.ts:100-159`
- **Payload `socket.handshake.auth`:**
  ```json
  {
    "role": "HOST_MASTER | TABLETOP_VIEW | PLAYER",
    "sessionId": "uuid (opcional se roomCode informado)",
    "roomCode": "string(6) (opcional se sessionId informado; normalizado trim+upper)",
    "playerToken": "string (usado apenas quando role === 'PLAYER')"
  }
  ```
- **Regras por papel:**
  - Sem `role` ou sem sessão resolvida (`sessionId`/`roomCode`): emite `session:error { code: "INVALID_HANDSHAKE", message: "Sessão ou papel inválido." }` e desconecta. 🟢
  - `HOST_MASTER`: entra em `:master`, cancela timer de queda, marca `masterConnected = true`, recebe `session:master_state` e notifica `:public` com `session:master_status { connected: true }` + `session:state`. No código legado, não valida credencial de Mestre (`ACH-01`). **Decisão validada para evolução:** exigir autenticação explícita no handshake `HOST_MASTER` (token efêmero de sessão do Mestre em `local`; cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`) e remover `sessionId` de `PublicSessionState` caso desnecessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]). 🟢
  - `TABLETOP_VIEW`: entra em `:public` e recebe `session:state`. 🟢
  - `PLAYER`: entra em `:public`; se `playerToken` casar com participante da sessão, entra também em `session:<id>:player:<participantId>`, marca `connection_status = 'online'` e dispara `broadcastState`; por fim envia `session:state` ao próprio socket (sem token válido permanece conectado como espectador somente leitura). 🟢
  - Se `sessionId` não existir no banco ao montar estado: emite `session:error { code: "NOT_FOUND", message }` e desconecta. 🟢
  - **Observação (`ACH-12`):** no código legado, o handshake não bloqueia conexões em sessões com `status = 'closed'` (`session-engine.ts:181-186`, `session.gateway.ts:111-151`). **Decisão validada para evolução:** bloquear uniformemente conexões WS e mutações em sessões `'closed'`, impedir `startSession` em campanhas `'archived'` e remover `'paused'` dos contratos ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]). 🟢

---

### 2. Comandos Cliente → Servidor (Mestre)

Todos exigem `role === 'HOST_MASTER'` (caso contrário ack `{ ok: false, error: { code: "FORBIDDEN", message: "Apenas o Mestre pode executar este comando." } }`). Em sucesso, disparam `broadcastState(sessionId)` e respondem ack `{ ok: true, state: PublicSessionState }`. 🟢

#### `master:set_control_mode` 🟢
- **Origem:** `session.gateway.ts:189-194`, `schemas.ts:151-154`, `session-engine.ts:311-368`
- **Payload (`MasterSetControlModeSchema`):**
  ```json
  {
    "mode": "LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION",
    "activePlayerId": "uuid | null (padrão null; obrigatório quando mode === 'PLAYER_TURN')"
  }
  ```
- **Falhas (`COMMAND_FAILED` no ack):** sessão `closed`, `activePlayerId` ausente em `PLAYER_TURN`, participante inexistente na sessão ou erro Zod.

#### `master:set_player_permissions` 🟢
- **Origem:** `session.gateway.ts:196-201`, `schemas.ts:156-161`, `session-engine.ts:370-402`
- **Payload (`MasterSetPermissionsSchema`):**
  ```json
  {
    "participantId": "uuid (obrigatório)",
    "canMove": true,
    "canRollDice": true,
    "requestedDice": "D4 | D6 | D8 | D10 | D12 | D20 | null (padrão null)"
  }
  ```
- **Falhas (`COMMAND_FAILED` no ack):** participante inexistente na sessão ou erro Zod. (Não verifica `status === 'closed'`, `session-engine.ts:375`). 🟢

#### `master:change_scenario` 🟢
- **Origem:** `session.gateway.ts:203-208`, `schemas.ts:163-165`, `session-engine.ts:404-448`
- **Payload (`MasterChangeScenarioSchema`):**
  ```json
  {
    "scenarioId": "uuid (obrigatório)"
  }
  ```
- **Efeitos:** reposiciona personagens fora dos limites nos `spawnPoints` (round-robin), reinicia `dynamic_overrides_json` (`npcs: []`, `elementVisibility` inicial, `atmosphere`), atualiza `campaigns.current_scenario_id` e grava evento `SCENARIO_CHANGED`. 🟢
- **Falhas (`COMMAND_FAILED` no ack):** cenário não encontrado na campanha ou erro Zod.

#### `master:update_dynamic_scene` 🟢
- **Origem:** `session.gateway.ts:210-215`, `schemas.ts:136-149`, `session-engine.ts:450-472`
- **Payload (`DynamicOverridesSchema` — todos os campos opcionais; merge parcial em `elementVisibility`, substituição integral em `atmosphere` e `npcs`):**
  ```json
  {
    "elementVisibility": { "el-1": true },
    "atmosphere": "default | night | fog | tension",
    "npcs": [
      {
        "id": "string (min 1)",
        "name": "string (trim, 1..60)",
        "spriteId": "string (padrão 'npc-guard')",
        "x": 3,
        "y": 4,
        "visible": true
      }
    ]
  }
  ```
- **Efeitos:** persiste `dynamic_overrides_json` e grava evento `DYNAMIC_UPDATE`. 🟢

#### `master:move_token` 🟢
- **Origem:** `session.gateway.ts:217-222`, `schemas.ts:167-172`, `session-engine.ts:474-507`
- **Payload (`MasterMoveTokenSchema`):**
  ```json
  {
    "tokenId": "uuid | npc-id",
    "tokenType": "character | npc",
    "x": 0,
    "y": 0
  }
  ```
- **Regras:** valida apenas limites do cenário ativo (`0 <= x < gridWidth`, `0 <= y < gridHeight`), ignorando obstáculos, terreno sólido e ocupação por outros tokens (precedência do Mestre). 🟢
- **Falhas (`COMMAND_FAILED` no ack):** fora dos limites, personagem/NPC inexistente ou erro Zod.

#### `master:heartbeat` 🟢
- **Origem:** `session.gateway.ts:224-227`
- **Payload:** nenhum; sem ack.
- **Comportamento:** no código legado, se `role === 'HOST_MASTER'`, apenas cancela eventual timer de queda (`clearMasterTimer`). **Decisão validada para evolução:** transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect`, e assumir `masterConnected = false` + `LOCKED_NARRATION` pós-restart ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]). 🟢

---

### 3. Comandos Cliente → Servidor (Jogador)

Ambos exigem `role === 'PLAYER'` e `participantId` resolvido via `playerToken` no handshake (caso contrário ack `{ ok: false, error: { code: "FORBIDDEN", message: "Participante não autenticado." } }`). 🟢

#### `player:move` 🟢
- **Origem:** `session.gateway.ts:229-247`, `schemas.ts:174-176`, `session-engine.ts:509-581`
- **Payload (`PlayerMoveSchema`):**
  ```json
  {
    "direction": "up | down | left | right"
  }
  ```
- **Sucesso:** atualiza posição do personagem (`±1` em X ou Y), registra evento `MOVE`, dispara `broadcastState` e responde ack `{ ok: true, state: PublicSessionState }`. 🟢
- **Rejeições de negócio (além de retornar `{ ok: false, error }`, reenvia `session:state` ao próprio socket para ressincronizar):**
  - `NOT_FOUND` (participante ou personagem inexistente)
  - `ACTION_LOCKED` (`control_mode === 'LOCKED_NARRATION'` ou `can_move !== 1`)
  - `OUT_OF_BOUNDS` (fora do grid ou coordenada negativa)
  - `TILE_BLOCKED` (obstáculo explícito ou tile sólido em `mode === 'tilemap'`)
  - `TILE_OCCUPIED` (outro personagem na célula destino)
  - `VALIDATION_ERROR` (erro Zod no payload)

#### `player:roll_dice` 🟢
- **Origem:** `session.gateway.ts:249-268`, `schemas.ts:178-180`, `session-engine.ts:583-628`
- **Payload (`PlayerRollDiceSchema`):**
  ```json
  {
    "diceType": "D4 | D6 | D8 | D10 | D12 | D20"
  }
  ```
- **Sucesso:** sorteia `1..DICE_SIDES[diceType]` com `crypto.randomInt`, armazena em `lastRollMap`, registra evento `DICE_ROLL`, emite `session:dice_rolled` às salas `:public` e `:master`, dispara `broadcastState` e responde ack `{ ok: true, roll: DiceRollEvent, state: PublicSessionState }`. 🟢
- **Observação (`ACH-11`):** no código legado, `requested_dice` não é limpo após a rolagem bem-sucedida (`session-engine.ts:599-628`). **Decisão validada para evolução:** após rolagem bem-sucedida de dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]). 🟢
- **Rejeições:** `NOT_FOUND`, `ACTION_LOCKED` (`can_roll_dice !== 1`), `INVALID_DICE` (`requested_dice` configurado difere de `diceType`), `VALIDATION_ERROR`.

---

### 4. Eventos Servidor → Cliente

| Evento | Destino | Payload | Quando ocorre | Confiança |
|--------|---------|---------|---------------|-----------|
| `session:state` | `:public` ou socket individual | `PublicSessionState` (`schemas.ts:292-311`) | Handshake (`TABLETOP_VIEW`/`PLAYER`), mutações de estado, reconexão do Mestre, rejeição em `player:move`, edição/remoção de personagem via REST | 🟢 |
| `session:master_state` | `:master` | `MasterSessionState` (`PublicSessionState` + `privateNotes`, `loreSummary`, `milestones`, `recentEvents[25]`) | Handshake (`HOST_MASTER`) e qualquer `broadcastState` | 🟢 |
| `session:dice_rolled` | `:public` e `:master` | `DiceRollEvent` (`{ id, characterId, characterName, diceType, result, timestamp }`) | Após `player:roll_dice` bem-sucedido (`session.gateway.ts:261-262`) | 🟢 |
| `session:master_status` | `:public` | `{ connected: true }` ou `{ connected: false, reason: "HEARTBEAT_TIMEOUT" }` | Conexão de `HOST_MASTER` (`:134`) ou expiração do timer após desconexão do último socket `HOST_MASTER` (`:87-90`) | 🟢 |
| `session:closed` | `:public` e `:master` | `{ sessionId, savedAt, message: "Sessão salva e encerrada pelo Mestre." }` | Encerramento via `POST /api/sessions/:sessionId/close` (`:49-60`) | 🟢 |
| `session:error` | Socket individual (seguido de `disconnect`) | `{ code: "INVALID_HANDSHAKE" \| "NOT_FOUND", message }` | Falha no handshake de `/session` (`:117,153`) | 🟢 |

---

### 5. Payloads Principais (`@rpg-game/shared`)

#### `PublicSessionState` (`packages/shared/src/schemas.ts:292-311`) 🟢
```json
{
  "sessionId": "uuid",
  "campaignId": "uuid",
  "campaignTitle": "string",
  "roomCode": "ABCDEF",
  "inviteUrl": "http://localhost:3000/join/ABCDEF",
  "status": "active | paused | closed",
  "controlMode": "LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION",
  "activePlayerId": "uuid | null",
  "activeScenario": "Scenario2D | null",
  "dynamicOverrides": {
    "elementVisibility": { "el-1": true },
    "atmosphere": "default | night | fog | tension",
    "npcs": "NpcToken[]"
  },
  "tokens": [
    {
      "id": "uuid | npc-id",
      "type": "character | npc",
      "name": "string",
      "spriteId": "string",
      "x": 1,
      "y": 1,
      "isActiveTurn": false,
      "visible": true
    }
  ],
  "participants": [
    {
      "id": "uuid",
      "characterId": "uuid",
      "characterName": "string",
      "spriteId": "string",
      "playerName": "string",
      "connectionStatus": "online | disconnected",
      "canMove": false,
      "canRollDice": false,
      "requestedDice": "D4 | D6 | D8 | D10 | D12 | D20 | null"
    }
  ],
  "masterConnected": true,
  "lastDiceRoll": "DiceRollEvent | null"
}
```
> **Sanitização pública (`ACH-02` / `ACH-15`):** no código legado, embora `privateNotes`, `loreSummary`, `milestones`, `recentEvents` e `player_token` sejam omitidos, `activeScenario` e `dynamicOverrides.npcs` são enviados sem filtrar itens com `visible: false`. **Decisão validada para evolução:** filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]). 🟢

#### `MasterSessionState` (`packages/shared/src/schemas.ts:323-328`) 🟢
Estende `PublicSessionState` com:
```json
{
  "privateNotes": "string",
  "loreSummary": "string",
  "milestones": "StoryMilestone[]",
  "recentEvents": [
    {
      "id": "uuid",
      "sessionId": "uuid",
      "type": "MODE_CHANGED | PERMISSIONS_CHANGED | SCENARIO_CHANGED | DYNAMIC_UPDATE | MOVE | DICE_ROLL | MASTER_DISCONNECTED | SESSION_CLOSED",
      "actorRole": "HOST_MASTER | PLAYER | SYSTEM",
      "actorId": "string",
      "payload": {},
      "createdAt": "ISO-8601"
    }
  ]
}
```
