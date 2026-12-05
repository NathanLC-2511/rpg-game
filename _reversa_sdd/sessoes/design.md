# Sessões Ao Vivo, Design Técnico

> Especificação de design técnico da unit `sessoes` (módulo legado `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP (montados sob `/api` com middleware `masterAuth`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/campaigns/:campaignId/sessions` | Path `campaignId: string` | `{ session: LiveSessionSummary }` | 201 (nova), 200 (existente), 401, 404, 500 |
| POST | `/api/sessions/:sessionId/close` | Path `sessionId: string` | `{ sessionId, status: 'closed', savedAt }` | 200, 401, 404 |
| POST | `/api/sessions/:sessionId/participants` | Path `sessionId`, Body `AddParticipantSchema` (`characterId`, `playerName`) | `{ participant: { id, playerToken, playerName, characterId } }` | 201, 400, 401, 404, 409 |
| POST | `/api/sessions/:sessionId/participants/:participantId/release` | Path `sessionId`, `participantId` | `{ participantId, released: true }` | 200, 401, 404 |

> Contratos detalhados de REST e de todos os eventos Socket.IO `/session` estão em [contracts.md](contracts.md).

### Classes e Funções (`session-engine.ts`, `session.gateway.ts`, `session.routes.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `SessionEngine.startSession` | `(campaignId: string, ownerId: string)` | `LiveSessionSummary` | Idempotente se já houver sessão `active`; inicializa em `LOCKED_NARRATION` (`session-engine.ts:188`). |
| `SessionEngine.findActiveByCampaign` | `(campaignId: string)` | `LiveSessionSummary \| null` | Busca sessão `status = 'active'` mais recente da campanha (`session-engine.ts:174`). |
| `SessionEngine.findByRoomCode` | `(roomCode: string)` | `LiveSessionSummary \| null` | Normaliza `trim().toUpperCase()`, não filtra `status` (`session-engine.ts:181`). |
| `SessionEngine.joinParticipant` | `(sessionId, characterId, playerName)` | `{ id, playerToken, playerName, characterId }` | Valida `active`, `< 8` participantes, personagem da campanha; reentrada devolve token existente (`session-engine.ts:236`). |
| `SessionEngine.findParticipantByToken` | `(sessionId: string, playerToken: string)` | `ParticipantRow \| null` | Autentica socket `PLAYER` no handshake (`session-engine.ts:284`). |
| `SessionEngine.setParticipantConnection` | `(participantId: string, status: ConnectionStatus)` | `void` | Atualiza `connection_status` e `last_seen_at` (`session-engine.ts:291`). |
| `SessionEngine.releaseParticipant` | `(sessionId: string, participantId: string)` | `{ participantId, released: boolean }` | Remove participante e limpa `active_player_id` se coincidir (`session-engine.ts:297`). |
| `SessionEngine.setMasterConnected` | `(sessionId, connected, reason?)` | `void` | Atualiza `masterConnectedMap`; ao cair, força `LOCKED_NARRATION` e registra `MASTER_DISCONNECTED` (`session-engine.ts:223`). |
| `SessionEngine.setControlMode` | `(sessionId, mode, activePlayerId?, actorRole?)` | `PublicSessionState` | Atualiza modo e permissões em transação SQL (`session-engine.ts:311`). |
| `SessionEngine.setPlayerPermissions` | `(sessionId, participantId, perms)` | `PublicSessionState` | Atualiza `can_move`, `can_roll_dice` e `requested_dice` individualmente (`session-engine.ts:370`). |
| `SessionEngine.changeScenario` | `(sessionId, scenarioId)` | `PublicSessionState` | Reposiciona personagens fora do grid nos spawns, reseta overrides e atualiza campanha (`session-engine.ts:404`). |
| `SessionEngine.updateDynamicScene` | `(sessionId, delta: DynamicOverrides)` | `PublicSessionState` | Mescla `elementVisibility` e substitui `atmosphere`/`npcs` se informados (`session-engine.ts:450`). |
| `SessionEngine.moveTokenByMaster` | `(sessionId, tokenId, tokenType, x, y)` | `PublicSessionState` | Valida apenas limites do grid; move personagem ou NPC (`session-engine.ts:474`). |
| `SessionEngine.handlePlayerMove` | `(sessionId, participantId, direction)` | `{ ok, code?, message?, state? }` | Executa validação autoritativa em 5 estágios (`session-engine.ts:509`). |
| `SessionEngine.handlePlayerRollDice` | `(sessionId, participantId, diceType)` | `{ ok, code?, message?, roll?, state? }` | Rola dado via `crypto.randomInt(1, sides+1)` no servidor (`session-engine.ts:583`). |
| `SessionEngine.closeSession` | `(sessionId, ownerId)` | `{ sessionId, status: 'closed', savedAt }` | Valida dono, grava snapshot, marca `closed` + `LOCKED_NARRATION` (`session-engine.ts:630`). |
| `SessionEngine.getPublicState` | `(sessionId: string)` | `PublicSessionState` | Projeção pública sem `privateNotes`, `loreSummary`, `milestones`, `recentEvents` nem `player_token` (`session-engine.ts:668`). |
| `SessionEngine.getMasterState` | `(sessionId: string)` | `MasterSessionState` | Estende `getPublicState` com dados privados e últimos 25 eventos (`session-engine.ts:739`). |
| `SessionEngine.recordEvent` / `listRecentEvents` | `(sessionId, ...)` | `SessionEventRecord` / `SessionEventRecord[]` | Persiste e lê trilha de auditoria em `session_events` (`session-engine.ts:141,159`). |
| `SessionGateway.broadcastState` | `(sessionId: string)` | `void` | Emite `session:state` para `:public` e `session:master_state` para `:master` (`session.gateway.ts:38`). |
| `SessionGateway.broadcastSessionClosed` | `(sessionId: string, savedAt: string)` | `void` | Limpa timer do Mestre e emite `session:closed` às duas salas (`session.gateway.ts:49`). |
| `SessionGateway.broadcastCampaignUpdate` | `(campaignId: string)` | `void` | Rebroadcasta estado se a campanha tiver sessão `active` (`session.gateway.ts:63`). |
| `SessionGateway.cleanup` | `()` | `void` | Cancela todos os `NodeJS.Timeout` em `masterDropTimers` (`session.gateway.ts:285`). |
| `createSessionRoutes` | `(deps: { sessions, gateway })` | `Router` | Registra as 4 rotas HTTP de sessão (`session.routes.ts:12`). |

## Fluxo Principal

### Abertura, operação em tempo real e encerramento de sessão 🟢
1. Mestre chama `POST /api/campaigns/:campaignId/sessions`. `session.routes.ts:18-27` checa `findActiveByCampaign` para escolher HTTP `200`/`201` e chama `sessions.startSession(campaignId, req.master!.id)`.
2. `SessionEngine.startSession` valida posse (`campaigns.requireOwned`), define cenário inicial, gera `room_code` único, grava `live_sessions` em `LOCKED_NARRATION`, registra `masterConnectedMap.set(id, true)` e persiste evento `MODE_CHANGED` (`session-engine.ts:188-221`).
3. Clientes conectam ao namespace `/session` enviando `socket.handshake.auth` (`role`, `sessionId` ou `roomCode`, e `playerToken` para `PLAYER`). O `SessionGateway` ingressa o socket nas salas correspondentes (`session:<id>:master`, `session:<id>:public` e/ou `session:<id>:player:<participantId>`) e entrega o snapshot inicial (`session:master_state` ou `session:state`) (`session.gateway.ts:100-159`).
4. Mutações de participantes via REST (`POST /participants` e `/release`) e comandos Socket.IO (`master:*`, `player:*`) passam pelo `SessionEngine` síncrono (SQLite) e disparam `gateway.broadcastState(sessionId)`, que recalcula `getPublicState` e `getMasterState` e os envia separadamente às salas `:public` e `:master` (`session.gateway.ts:38-47`).
5. Alterações de personagens feitas fora do módulo (`character.routes.ts`) acionam callback `onCharacterChanged` → `gateway.broadcastCampaignUpdate(campaignId)` (`app.ts:72`, `session.gateway.ts:63-68`).
6. Ao encerrar via `POST /api/sessions/:sessionId/close`, `SessionEngine.closeSession` grava snapshot da campanha, muda `status = 'closed'` e `control_mode = 'LOCKED_NARRATION'`, e `gateway.broadcastSessionClosed` cancela timers pendentes e notifica todas as salas com `session:closed` (`session-engine.ts:630-656`, `session.gateway.ts:49-61`).

## Fluxos Alternativos

- **Handshake inválido ou sessão inexistente:** ausência de `role` ou falha em resolver `sessionId` (inclusive via `roomCode`) emite `session:error { code: 'INVALID_HANDSHAKE' }` e desconecta o socket. Exceção em `getPublicState`/`getMasterState` emite `session:error { code: 'NOT_FOUND' }` e desconecta (`session.gateway.ts:116-120,152-159`). 🟢
- **Jogador conectando sem `playerToken` ou com token inválido:** socket entra na sala `:public` e recebe `session:state` como espectador silencioso (`participantId = null`); qualquer `player:move` ou `player:roll_dice` responde `ack { ok: false, error: { code: 'FORBIDDEN' } }` (`session.gateway.ts:139-151,230-233,250-253`). 🟢
- **Erro em comando do Mestre:** `safeMasterAction` captura qualquer exceção (`ZodError`, `HttpError` etc.) e devolve no ack `{ ok: false, error: { code: 'COMMAND_FAILED', message: err.message } }` sem fazer broadcast (`session.gateway.ts:172-187`). 🟢
- **Falha em `player:move`:** além do ack de erro (`ACTION_LOCKED`, `OUT_OF_BOUNDS`, `TILE_BLOCKED`, `TILE_OCCUPIED`), o gateway reenvia `session:state` ao próprio socket para reconciliar estado otimista do cliente (`session.gateway.ts:237-241`). 🟢
- **Exaustão de `room_code`:** após 20 tentativas colidindo em `live_sessions.room_code`, `generateUniqueRoomCode` lança `HttpError(500, 'ROOM_CODE_EXHAUSTED')` (`session-engine.ts:94-104`). 🟢
- **Encerramento repetido:** `closeSession` regrava o snapshot e emite `session:closed` novamente, mas não duplica o `UPDATE` de `live_sessions` nem o evento `SESSION_CLOSED` (`session-engine.ts:647-652`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`)** — leitura e escrita síncronas em `live_sessions`, `session_participants`, `session_events` e `campaigns.current_scenario_id` (`session-engine.ts:2`). 🟢
- **`node:crypto`** — `randomUUID`, `randomInt` (código de sala e dados) e `randomBytes(24)` (`playerToken`) (`session-engine.ts:1`). 🟢
- **`socket.io` (`Server`, `Namespace`, `Socket`)** — transporte em tempo real no namespace `/session` com `cors: { origin: '*' }` (`app.ts:29-31`, `session.gateway.ts:1,26`). 🟢
- **`CampaignRepository`** — `requireOwned`, `findById`, `saveSnapshot`, `listMilestones`, `getMemory` (`session-engine.ts:20`). 🟢
- **`ScenarioRepository`** — `listByCampaign`, `findById` (`session-engine.ts:21`). 🟢
- **`CharacterRepository`** — `listByCampaign`, `findById`, `updatePosition` (`session-engine.ts:22`). 🟢
- **`@rpg-game/shared`** — schemas Zod, `DICE_SIDES`, `TILESET_THEMES` e tipos de estado (`session-engine.ts:3-19`, `session.gateway.ts:2-10`). 🟢
- **`HttpError` e `logger`** — erros HTTP padronizados e logs JSON (`session-engine.ts:23`, `session.gateway.ts:12`, `session.routes.ts:5`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Motor autoritativo desacoplado do transporte: `SessionEngine` não importa `socket.io` nem `express`, permitindo testes unitários diretos em SQLite `:memory:` | `apps/server/src/modules/sessions/session-engine.ts:1-24`, `apps/server/tests/session-engine.test.ts:9-15` | 🟢 |
| Execução síncrona em processo único (`DatabaseSync`) serializa naturalmente comandos concorrentes de movimento e modo sem locks distribuídos | `apps/server/src/modules/sessions/session-engine.ts:87,509-581` | 🟢 |
| Segregação de broadcast por salas Socket.IO (`:public` vs `:master`) e função dedicada `getPublicState` vs `getMasterState` | `apps/server/src/modules/sessions/session.gateway.ts:30-47`, `apps/server/src/modules/sessions/session-engine.ts:668-752` | 🟢 |
| Recomputação completa do estado a cada evento (`broadcastState` envia `PublicSessionState` / `MasterSessionState` inteiros, não patches/deltas) | `apps/server/src/modules/sessions/session.gateway.ts:38-47` | 🟢 |
| `MasterSessionState extends PublicSessionState`: herança de interface não impede em tempo de compilação vazar campos sensíveis no estado público | `packages/shared/src/schemas.ts:292-328` | 🟡 |
| Estado de presença do Mestre (`masterConnectedMap`) e última rolagem (`lastRollMap`) mantidos em `Map` volátil em memória, não persistidos em SQLite | `apps/server/src/modules/sessions/session-engine.ts:83-84,734-735` | 🟢 |
| `active_player_id` e `active_scenario_id` em `live_sessions` armazenados sem FK no SQLite (evita restrições cruzadas, mas permite referências órfãs) | `apps/server/src/db/migrations/001_initial_schema.sql:79-80` | 🟡 |

## Estado Interno

### Persistido em SQLite (`001_initial_schema.sql:74-108`) 🟢
- **`live_sessions`**: `id (PK)`, `campaign_id (FK campaigns ON DELETE CASCADE)`, `room_code (UNIQUE)`, `control_mode`, `active_player_id (nullable)`, `active_scenario_id (nullable)`, `dynamic_overrides_json`, `status ('active'|'paused'|'closed')`, `created_at`, `closed_at`. Índice `idx_sessions_room_code(room_code)`.
- **`session_participants`**: `id (PK)`, `session_id (FK live_sessions ON DELETE CASCADE)`, `character_id (FK characters ON DELETE CASCADE)`, `player_name`, `player_token (UNIQUE)`, `connection_status`, `can_move (0|1)`, `can_roll_dice (0|1)`, `requested_dice (nullable)`, `last_seen_at`.
- **`session_events`**: `id (PK)`, `session_id (FK live_sessions ON DELETE CASCADE)`, `type`, `actor_role`, `actor_id`, `payload_json`, `created_at`. Índice `idx_events_session_created(session_id, created_at)`.

### Volátil em memória 🟢
- **`SessionEngine.masterConnectedMap: Map<string, boolean>`** (`session-engine.ts:83`) — preenchido em `startSession`/`setMasterConnected`, removido em `closeSession`; ausência faz fallback para `true` em `getPublicState` (`session-engine.ts:734`).
- **`SessionEngine.lastRollMap: Map<string, DiceRollEvent>`** (`session-engine.ts:84`) — guarda apenas a última rolagem da sessão; perdido em restart do servidor (`null` como fallback, `session-engine.ts:735`). Nunca limpo em `closeSession` 🟡.
- **`SessionGateway.masterSockets: Map<string, Set<string>>`** (`session.gateway.ts:18`) — conjunto de `socket.id` ativos por sessão para suportar múltiplas abas do Mestre. Nunca deleta a entrada vazia do `Map` no encerramento 🟡.
- **`SessionGateway.masterDropTimers: Map<string, NodeJS.Timeout>`** (`session.gateway.ts:19`) — temporizador de auto-lock por sessão, limpo em reconexão, `broadcastSessionClosed` e `cleanup()`.

## Observabilidade

- **Logs JSON estruturados emitidos:** 🟢
  - `logger.info('session.started', { sessionId, roomCode })` — `session.routes.ts:22`
  - `logger.info('session.closed', { sessionId, savedAt })` — `session.routes.ts:33`
  - `logger.info('session.participant_released', { sessionId, participantId })` — `session.routes.ts:59`
  - `logger.warn('session.master_timeout_autolock', { sessionId })` — `session.gateway.ts:86`
- **Auditoria persistida (`session_events.type`):** `MODE_CHANGED`, `PERMISSIONS_CHANGED`, `SCENARIO_CHANGED`, `DYNAMIC_UPDATE`, `MOVE`, `DICE_ROLL`, `MASTER_DISCONNECTED`, `SESSION_CLOSED` (`session-engine.ts:218,230,362,394,442,466,505,574,620,651`). 🟢
- **Lacunas de observabilidade:** `POST /participants` não emite `logger.info` nem `session_events`; desconexões/reconexões de `PLAYER` e erros de comando WS (`safeMasterAction`, `player:*`) não são logados; `broadcastState` engole exceções silenciosamente (`catch {}` em `session.gateway.ts:44-46`). 🟡

## Riscos e Lacunas

- 🔴 **Escalada para `HOST_MASTER` sem autenticação (ACH-01):** qualquer cliente que conheça `PublicSessionState.sessionId` ou `roomCode` pode abrir socket com `auth: { role: 'HOST_MASTER', sessionId }` e obter notas privadas + controle total da mesa.
- 🔴 **Vazamento de elementos ocultos e NPCs invisíveis em `getPublicState` (ACH-02 / ACH-15):** `activeScenario.layers.dynamicElements` (inclusive `visible: false`), `activeScenario.spawnPoints` e `dynamicOverrides.npcs` (inclusive `visible: false`) trafegam no payload público.
- 🔴 **Ausência de fluxo público de entrada e clientes jogador/mesa (ACH-03 / ACH-10):** `POST /sessions/:id/participants` exige `masterAuth`; não há `POST /join` nem telas para `/join/:roomCode` ou `TABLETOP_VIEW`.
- 🔴 **Reentrada bloqueada com sala cheia (IR-09):** jogador já vinculado recebe `409 ROOM_FULL` ao tentar entrar novamente via REST quando há 8 participantes.
- 🔴 **Estado `masterConnected` volátil e falso positivo pós-restart:** após reiniciar o servidor, `masterConnectedMap` volta vazio e `getPublicState` retorna `masterConnected: true` mesmo sem nenhum Mestre conectado nem timer armado.
- 🟡 **Comandos de Mestre aceitos em sessão `closed`:** apenas `setControlMode` e `joinParticipant` rejeitam sessão fechada; `changeScenario`, `updateDynamicScene`, `setPlayerPermissions` e `moveTokenByMaster` continuam mutando sessões `closed`.
- 🟡 **Ausência de rate limit em eventos de jogador (ACH-04):** `player:move` e `player:roll_dice` disparam `broadcastState` completo a cada chamada sem throttling.
- 🟡 **Rotas de participantes sem verificação de posse (`owner_id`):** `session.routes.ts:40-67` não chama `requireOwned` para a campanha da sessão.
