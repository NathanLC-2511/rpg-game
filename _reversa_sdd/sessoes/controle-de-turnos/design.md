# Controle de Turnos, Permissões e Auto-Lock, Design Técnico

> Especificação de design técnico da sub-unit `sessoes/controle-de-turnos` (recorte de `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Eventos e Comandos Socket.IO (`/session`) 🟢

| Direção | Evento | Papel exigido | Payload de entrada | Saída / Efeito |
|---------|--------|---------------|--------------------|----------------|
| C → S | `master:set_control_mode` | `HOST_MASTER` | `MasterSetControlModeSchema` (`{ mode, activePlayerId? }`) | Ack `{ ok, state \| error }` + `broadcastState` (`session.gateway.ts:189-194`) |
| C → S | `master:set_player_permissions` | `HOST_MASTER` | `MasterSetPermissionsSchema` (`{ participantId, canMove, canRollDice, requestedDice? }`) | Ack `{ ok, state \| error }` + `broadcastState` (`session.gateway.ts:196-201`) |
| C → S | `master:heartbeat` | `HOST_MASTER` | nenhum | Sem ack; executa `clearMasterTimer(sessionId)` (`session.gateway.ts:224-227`) |
| S → C | `session:master_status` | `:public` | — | `{ connected: true }` na conexão (`:134`) ou `{ connected: false, reason: 'HEARTBEAT_TIMEOUT' }` no auto-lock (`:87-90`) |
| S → C | `session:state` | `:public` | — | `PublicSessionState` contendo `controlMode`, `activePlayerId`, `masterConnected`, `participants[*].{canMove,canRollDice,requestedDice}` e `tokens[*].isActiveTurn` (`:42,135`) |
| S → C | `session:master_state` | `:master` | — | `MasterSessionState` estendendo `PublicSessionState` com `recentEvents` (`:43,133`) |

### Classes e Funções (`session-engine.ts`, `session.gateway.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `SessionEngine.setControlMode` | `(sessionId: string, mode: ControlMode, activePlayerId?: string \| null, actorRole?: string)` | `PublicSessionState` | Atualiza `live_sessions` e `session_participants` em transação `BEGIN/COMMIT/ROLLBACK` e grava `MODE_CHANGED` (`session-engine.ts:311-368`). |
| `SessionEngine.setPlayerPermissions` | `(sessionId: string, participantId: string, perms: { canMove: boolean; canRollDice: boolean; requestedDice?: DiceType \| null })` | `PublicSessionState` | Sobrescreve flags individuais em `session_participants` sem alterar `control_mode` e grava `PERMISSIONS_CHANGED` (`session-engine.ts:370-402`). |
| `SessionEngine.setMasterConnected` | `(sessionId: string, connected: boolean, reason?: string)` | `void` | Ignora sessão `closed`; atualiza `masterConnectedMap`; se `!connected && control_mode !== 'LOCKED_NARRATION'`, força `LOCKED_NARRATION` com ator `SYSTEM` e grava `MASTER_DISCONNECTED` (`session-engine.ts:223-234`). |
| `SessionEngine.getPublicState` | `(sessionId: string)` | `PublicSessionState` | Deriva `isActiveTurn` comparando `activeParticipant?.character_id === c.id` (`:679,704`) e resolve `masterConnected` via `masterConnectedMap.get(sessionId) ?? true` (`:734`). |
| `SessionGateway.clearMasterTimer` | `(sessionId: string)` | `void` | Executa `clearTimeout` e remove a entrada de `masterDropTimers` (`session.gateway.ts:70-76`). |
| `SessionGateway.scheduleMasterTimeout` | `(sessionId: string)` | `void` | Cancela timer anterior e agenda `setTimeout(..., masterHeartbeatTimeoutMs)`; ao disparar sem sockets Mestre ativos, invoca `setMasterConnected(sessionId, false, 'HEARTBEAT_TIMEOUT')`, loga warning e notifica `:public` + `broadcastState` (`session.gateway.ts:78-97`). |
| `SessionGateway.requireMaster` | `(ack?: AckFn)` | `boolean` | Closure interna por conexão; rejeita com `FORBIDDEN` quando `role !== 'HOST_MASTER'` (`session.gateway.ts:161-170`). |
| `SessionGateway.safeMasterAction` | `(fn: () => unknown, ack?: AckFn)` | `void` | Executa `requireMaster`, invoca `fn()`, dispara `broadcastState` e captura exceções convertendo para `COMMAND_FAILED` (`session.gateway.ts:172-187`). |
| `SessionGateway.cleanup` | `()` | `void` | Cancela todos os `NodeJS.Timeout` pendentes em `masterDropTimers` ao encerrar a aplicação (`session.gateway.ts:285-290`). |

## Fluxo Principal

### 1. Alternância transacional de modo de controle (`master:set_control_mode`) 🟢
1. Cliente `HOST_MASTER` emite `master:set_control_mode` com `{ mode, activePlayerId? }` e callback `ack` (`session.gateway.ts:189-194`).
2. `safeMasterAction` verifica `role === 'HOST_MASTER'` e valida o payload com `MasterSetControlModeSchema` (`schemas.ts:151-154`, default `activePlayerId: null`).
3. `SessionEngine.setControlMode` carrega `live_sessions` via `requireSessionRow(sessionId)` e rejeita `status === 'closed'` com `HttpError(409, 'SESSION_CLOSED')` (`session-engine.ts:317-320`).
4. Se `mode === 'PLAYER_TURN'`, exige `activePlayerId` preenchido (`400 VALIDATION_ERROR`) e verifica existência na tabela `session_participants` para o `sessionId` (`404 NOT_FOUND`) (`session-engine.ts:322-332`).
5. Abre transação SQL explícita `BEGIN` (`session-engine.ts:334-360`):
   - Atualiza `live_sessions.control_mode = mode` e `active_player_id = mode === 'PLAYER_TURN' ? activePlayerId : null`.
   - Em `LOCKED_NARRATION`: seta `can_move = 0, can_roll_dice = 0, requested_dice = NULL` para todos os participantes da sessão.
   - Em `FREE_EXPLORATION`: seta `can_move = 1, can_roll_dice = 1, requested_dice = NULL` para todos os participantes.
   - Em `PLAYER_TURN`: primeiro zera todos (`can_move = 0, can_roll_dice = 0, requested_dice = NULL`) e em seguida ativa `can_move = 1, can_roll_dice = 1` apenas para `id = activePlayerId`.
   - Efetiva `COMMIT` (ou executa `ROLLBACK` e relança em caso de erro).
6. Persiste evento de auditoria `MODE_CHANGED` em `session_events` com `actorRole` (`'HOST_MASTER'` ou `'SYSTEM'`) e `actorId` (`'master'` ou `'server'`) (`session-engine.ts:362-365`).
7. Retorna `getPublicState(sessionId)`; o gateway executa `broadcastState(sessionId)` (enviando `session:state` para `:public` e `session:master_state` para `:master`) e responde `ack({ ok: true, state })` (`session.gateway.ts:175-177`).

### 2. Ajuste granular de permissões (`master:set_player_permissions`) 🟢
1. `HOST_MASTER` emite `master:set_player_permissions` validado por `MasterSetPermissionsSchema` (`schemas.ts:156-161`, com `DiceTypeSchema = 'D4' | 'D6' | 'D8' | 'D10' | 'D12' | 'D20'`, default `requestedDice: null`).
2. `SessionEngine.setPlayerPermissions` garante existência da sessão (`requireSessionRow`) e executa `UPDATE session_participants SET can_move = ?, can_roll_dice = ?, requested_dice = ? WHERE id = ? AND session_id = ?` (`session-engine.ts:375-388`).
3. Se `result.changes === 0`, lança `HttpError(404, 'NOT_FOUND')` (`session-engine.ts:390-392`).
4. Grava evento `PERMISSIONS_CHANGED` em `session_events` (`session-engine.ts:394-399`) e retorna `getPublicState(sessionId)` para broadcast e ack.

### 3. Queda do Mestre, auto-lock e reconexão (ADR-010) 🟢
1. Na conexão de um socket `HOST_MASTER` (`session.gateway.ts:125-135`):
   - Entra na sala `session:<sessionId>:master` e adiciona `socket.id` ao `Set` em `masterSockets.get(sessionId)`.
   - Chama `clearMasterTimer(sessionId)` cancelando qualquer contagem de queda pendente.
   - Chama `engine.setMasterConnected(sessionId, true)` (atualiza apenas `masterConnectedMap`, preservando `control_mode` atual).
   - Emite `session:master_state` ao próprio socket e `session:master_status { connected: true }` + `session:state` à sala `:public`.
2. Quando um socket `HOST_MASTER` desconecta (`session.gateway.ts:270-276`):
   - Remove `socket.id` de `masterSockets.get(sessionId)`.
   - Apenas se `!set || set.size === 0` (última aba do Mestre desconectada), chama `scheduleMasterTimeout(sessionId)`.
3. Após decorrer `masterHeartbeatTimeoutMs` (`10000 ms` padrão em `env.ts:42`) sem reconexão nem `master:heartbeat` (`session.gateway.ts:80-96`):
   - Revalida que `masterSockets.get(sessionId)` continua vazio.
   - Chama `engine.setMasterConnected(sessionId, false, 'HEARTBEAT_TIMEOUT')`: marca `masterConnectedMap.set(sessionId, false)` e, se `row.control_mode !== 'LOCKED_NARRATION'`, invoca `setControlMode(sessionId, 'LOCKED_NARRATION', null, 'SYSTEM')` e grava `MASTER_DISCONNECTED` (`session-engine.ts:227-233`).
   - Emite `logger.warn('session.master_timeout_autolock', { sessionId })`, envia `session:master_status { connected: false, reason: 'HEARTBEAT_TIMEOUT' }` para `:public` e dispara `broadcastState(sessionId)`.

## Fluxos Alternativos

- **Sessão encerrada (`status === 'closed'`):** `setControlMode` lança `409 SESSION_CLOSED` (convertido em `COMMAND_FAILED` no ack WS); `setMasterConnected` retorna silenciosamente sem alterar estado nem registrar eventos (`session-engine.ts:225,318-320`). `setPlayerPermissions` **não** checa `status === 'closed'` (`session-engine.ts:375-388`) 🟢.
- **Cliente sem papel `HOST_MASTER`:** `requireMaster` responde `ack({ ok: false, error: { code: 'FORBIDDEN', message: 'Apenas o Mestre pode executar este comando.' } })` sem invocar o engine; em `master:heartbeat`, o evento é ignorado silenciosamente (`session.gateway.ts:161-170,224-227`). 🟢
- **Erro de validação Zod ou `HttpError` em comandos `master:*`:** `safeMasterAction` intercepta qualquer exceção e responde `ack({ ok: false, error: { code: 'COMMAND_FAILED', message: err.message } })` sem executar `broadcastState` (`session.gateway.ts:178-186`). 🟢
- **Múltiplas abas do Mestre:** enquanto restar ao menos 1 `socket.id` em `masterSockets.get(sessionId)`, o encerramento de outra aba não agenda `scheduleMasterTimeout` (`session.gateway.ts:272-276`). 🟢
- **Queda do Mestre já em `LOCKED_NARRATION`:** `setMasterConnected(sessionId, false)` atualiza `masterConnectedMap = false`, porém **não** chama `setControlMode` nem registra eventos `MODE_CHANGED` / `MASTER_DISCONNECTED`; o gateway ainda loga `session.master_timeout_autolock` e emite `session:master_status { connected: false }` + `broadcastState` (`session-engine.ts:227-233`, `session.gateway.ts:85-91`). 🟢
- **Encerramento da sessão com timer armado:** `broadcastSessionClosed` chama `clearMasterTimer(sessionId)` (`session.gateway.ts:50`) e `closeSession` remove a sessão de `masterConnectedMap` (`session-engine.ts:654`). 🟢
- **Liberação do jogador ativo (`releaseParticipant`):** deleta a linha em `session_participants` e zera `live_sessions.active_player_id` via `CASE WHEN active_player_id = ? THEN NULL`, mantendo `control_mode = 'PLAYER_TURN'` sem jogador ativo (`session-engine.ts:297-309`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`)** — transação síncrona `BEGIN/COMMIT/ROLLBACK` e queries sobre `live_sessions`, `session_participants` e `session_events` (`session-engine.ts:2,334-360`). 🟢
- **`socket.io` (`Namespace`, `Socket`)** — transporte `/session`, isolamento em salas `:master` e `:public`, callbacks de ack e evento `disconnect` (`session.gateway.ts:1,26,100,270`). 🟢
- **`@rpg-game/shared`** — `ControlModeSchema`, `DiceTypeSchema`, `MasterSetControlModeSchema`, `MasterSetPermissionsSchema` e tipos `ControlMode`, `DiceType`, `PublicSessionState`, `MasterSessionState` (`packages/shared/src/schemas.ts:7-8,151-161,292-328`). 🟢
- **`apps/server/src/config/env.ts`** — `MASTER_HEARTBEAT_TIMEOUT_MS` (`masterHeartbeatTimeoutMs`, padrão `10000`, `env.ts:42`). 🟢
- **`HttpError` e `logger`** — erros tipados no motor (`session-engine.ts:23`) e log estruturado de auto-lock (`session.gateway.ts:12,86`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Atualização atômica de `live_sessions` + todos os `session_participants` em transação explícita `BEGIN/COMMIT/ROLLBACK` ao trocar `control_mode` | `apps/server/src/modules/sessions/session-engine.ts:334-360` | 🟢 |
| Suporte a múltiplas abas do Mestre via `Map<sessionId, Set<socketId>>` (`masterSockets`), disparando timeout apenas ao desconectar o último socket | `apps/server/src/modules/sessions/session.gateway.ts:18,127-130,271-276` | 🟢 |
| Auto-lock conservador (ADR-010): reconexão do Mestre marca `masterConnected = true` sem restaurar o modo anterior, mantendo a mesa em `LOCKED_NARRATION` até ação explícita | `apps/server/src/modules/sessions/session.gateway.ts:132`, `apps/server/src/modules/sessions/session-engine.ts:227-228` | 🟢 |
| Assimetria intencional/observada em `LOCKED_NARRATION`: `handlePlayerMove` bloqueia pelo modo (`control_mode === 'LOCKED_NARRATION'`), enquanto `handlePlayerRollDice` checa apenas `can_roll_dice`, permitindo pedidos de rolagem durante narração travada | `apps/server/src/modules/sessions/session-engine.ts:522,596` | 🟢 |
| Detecção de queda do Mestre guiada pelo evento Socket.IO `disconnect` (e não por expiração contínua de heartbeats); `master:heartbeat` apenas limpa timer já agendado | `apps/server/src/modules/sessions/session.gateway.ts:78-97,224-227,270-276` | 🟢 |
| Flag de presença do Mestre (`masterConnectedMap`) mantida em `Map` volátil em memória com fallback `?? true` em `getPublicState` | `apps/server/src/modules/sessions/session-engine.ts:83,734` | 🟢 |
| `safeMasterAction` unifica erros de domínio (`HttpError`) e de schema (`ZodError`) no código genérico `COMMAND_FAILED` no ack | `apps/server/src/modules/sessions/session.gateway.ts:178-186` | 🟢 |

## Estado Interno

### Persistido em SQLite (`001_initial_schema.sql:74-108`) 🟢
- **`live_sessions`**: `control_mode` (`'LOCKED_NARRATION' | 'PLAYER_TURN' | 'FREE_EXPLORATION'`), `active_player_id` (`TEXT NULL`, sem FK explícita), `status` (`'active' | 'paused' | 'closed'`).
- **`session_participants`**: `can_move` (`INTEGER 0|1`), `can_roll_dice` (`INTEGER 0|1`), `requested_dice` (`TEXT NULL`, valores de `DiceType`).
- **`session_events`**: trilha de auditoria (`type`, `actor_role`, `actor_id`, `payload_json`, `created_at`).

### Volátil em memória 🟢
- **`SessionEngine.masterConnectedMap: Map<string, boolean>`** (`session-engine.ts:83`) — preenchido em `startSession` (`true`) e `setMasterConnected`, deletado em `closeSession`; ausência retorna `true` em `getPublicState` (`:734`).
- **`SessionGateway.masterSockets: Map<string, Set<string>>`** (`session.gateway.ts:18`) — rastreia `socket.id` conectados com papel `HOST_MASTER` por `sessionId`. Não remove a chave vazia do `Map` no `disconnect` nem no `broadcastSessionClosed` (`session.gateway.ts:49-61,271-276`) 🟢.
- **`SessionGateway.masterDropTimers: Map<string, NodeJS.Timeout>`** (`session.gateway.ts:19`) — armazena timer único por `sessionId`, limpo em reconexão, `master:heartbeat`, `broadcastSessionClosed` e `cleanup()`.

## Observabilidade

- **Log estruturado emitido:** `logger.warn('session.master_timeout_autolock', { sessionId })` quando o timer de desconexão do Mestre dispara (`session.gateway.ts:86`). 🟢
- **Auditoria persistida em `session_events`:** 🟢
  - `MODE_CHANGED` — `{ mode, activePlayerId }` com `actorRole: 'HOST_MASTER' | 'SYSTEM'`, `actorId: 'master' | 'server'` (`session-engine.ts:362-365`, e `{ mode: 'LOCKED_NARRATION', reason: 'SESSION_STARTED' }` em `:218`).
  - `PERMISSIONS_CHANGED` — `{ participantId, canMove, canRollDice, requestedDice }` com `actorRole: 'HOST_MASTER'` (`session-engine.ts:394-399`).
  - `MASTER_DISCONNECTED` — `{ reason }` com `actorRole: 'SYSTEM'`, `actorId: 'server'` (`session-engine.ts:230-232`).
- **Lacunas:** reconexão do Mestre, recebimento de `master:heartbeat` e erros em `safeMasterAction` não geram logs estruturados; se `setMasterConnected` falhar dentro do `setTimeout` (`session.gateway.ts:92-94`), a exceção é silenciada (`catch {}`; `session.gateway.ts:92-94,125-135,178-186,224-227`). 🟢

## Riscos e Lacunas

- 🟢 **Escalada para `HOST_MASTER` sem autenticação no handshake WS (ACH-01):** no código legado, qualquer cliente que conheça `sessionId` ou `roomCode` pode conectar como `HOST_MASTER`, cancelar timers de auto-lock e executar `master:set_control_mode` / `master:set_player_permissions` (`session.gateway.ts:101-135`). **Decisão validada para evolução:** proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`; cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em modo `credentials`) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).
- 🟢 **Falso positivo de `masterConnected` após reinício do servidor (`Q-SESS-05`):** no código legado, com `masterConnectedMap` vazio pós-restart, `getPublicState` retorna `masterConnected: true` mesmo sem nenhum Mestre conectado e sem timer armado (`session-engine.ts:83,734`). **Decisão validada para evolução:** assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).
- 🟢 **Não limpeza automática de `requested_dice` após rolagem (`ACH-11` / `Q-SESS-06`):** no código legado, `requested_dice` permanece ativo até novo `setPlayerPermissions` ou troca de `control_mode` (`session-engine.ts:599-627`). **Decisão validada para evolução:** limpar `requested_dice` automaticamente após rolagem bem-sucedida e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).
- 🟢 **Semântica parcial de `master:heartbeat` (ADR-010):** no código legado, embora o cliente envie `master:heartbeat` a cada 3 s (`apps/web/src/pages/LiveSessionPage.tsx:64-66`), o servidor só inicia o timer no evento `disconnect`; uma aba do Mestre congelada que mantenha o WebSocket aberto nunca dispara auto-lock (`session.gateway.ts:224-227,270-276`). **Decisão validada para evolução:** transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).
- 🟢 **`setPlayerPermissions` não bloqueia sessão `closed` (`ACH-12` / `Q-SESS-07`):** no código legado, permite alterar permissões de participantes mesmo após `closeSession` (`session-engine.ts:375-388`). **Decisão validada para evolução:** bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` e fazer `closeSession` zerar permissões ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
- 🟢 **Estado híbrido ao liberar o jogador ativo (`Q-SESS-08`):** `releaseParticipant` limpa `active_player_id = NULL` mas deixa `control_mode = 'PLAYER_TURN'` sem nenhum jogador ativo (`session-engine.ts:305-308`).
- 🟢 **Retenção de conjuntos vazios em `masterSockets`:** `masterSockets.get(sessionId)` nunca tem sua chave deletada quando `size === 0` ou ao encerrar a sessão (`session.gateway.ts:49-61,272-276`).
