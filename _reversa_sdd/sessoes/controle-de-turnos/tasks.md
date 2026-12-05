# Controle de Turnos, Permissões e Auto-Lock, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a sub-unit `sessoes/controle-de-turnos` a partir do legado (`apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Schemas Zod `ControlModeSchema`, `DiceTypeSchema` (`D4 | D6 | D8 | D10 | D12 | D20`), `MasterSetControlModeSchema` e `MasterSetPermissionsSchema` disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:7-8,151-161`)
- [ ] Tabelas SQLite `live_sessions`, `session_participants` e `session_events` criadas com as colunas de controle (`control_mode`, `active_player_id`, `can_move`, `can_roll_dice`, `requested_dice`) (`apps/server/src/db/migrations/001_initial_schema.sql:74-108`)
- [ ] Base do `SessionEngine` (`requireSessionRow`, `recordEvent`, `getPublicState`, `getMasterState`) e `SessionGateway` (salas `:public` e `:master`, `broadcastState`) disponíveis
- [ ] Configuração `MASTER_HEARTBEAT_TIMEOUT_MS` (`masterHeartbeatTimeoutMs`, padrão `10000 ms`) carregada em `loadConfig` (`apps/server/src/config/env.ts:42`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar `SessionEngine.setControlMode` com validação de estado e transação SQLite (`BEGIN / COMMIT / ROLLBACK`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:311-368`
  - Critério de pronto: rejeita `status === 'closed'` com `409 SESSION_CLOSED`; exige `activePlayerId` válido em `session_participants` para `PLAYER_TURN` (`400 VALIDATION_ERROR` / `404 NOT_FOUND`); atualiza atomicamente `live_sessions` e todas as linhas de `session_participants` conforme a matriz dos 3 modos; grava evento `MODE_CHANGED` e retorna `PublicSessionState`.
  - Confiança: 🟢

- [ ] T-02, Implementar `SessionEngine.setPlayerPermissions` para override granular de permissões e `requestedDice`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:370-402`
  - Critério de pronto: atualiza `can_move`, `can_roll_dice` e `requested_dice` (`null` quando omitido) de um participante específico sem modificar `live_sessions.control_mode`; lança `404 NOT_FOUND` se `changes === 0`; registra `PERMISSIONS_CHANGED` e retorna `PublicSessionState`.
  - Confiança: 🟢

- [ ] T-03, Implementar `SessionEngine.setMasterConnected` e projeção de `isActiveTurn` / `masterConnected` em `getPublicState`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:83,217,223-234,654,679,704,734`
  - Critério de pronto: `setMasterConnected` ignora sessão `closed`, atualiza `masterConnectedMap` e, ao receber `false` fora de `LOCKED_NARRATION`, chama `setControlMode(sessionId, 'LOCKED_NARRATION', null, 'SYSTEM')` e grava `MASTER_DISCONNECTED`; `getPublicState` reflete `isActiveTurn` no token do personagem do `active_player_id` e expõe `masterConnected`.
  - Confiança: 🟢

- [ ] T-04, Implementar gestão de múltiplos sockets `HOST_MASTER` e temporizador de auto-lock em `SessionGateway` (`masterSockets`, `masterDropTimers`, `clearMasterTimer`, `scheduleMasterTimeout`, `cleanup`)
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:18-19,49-50,70-97,125-135,270-276,285-290`
  - Critério de pronto: conexão `HOST_MASTER` registra `socket.id` no `Set`, limpa timer, marca `masterConnected = true`, envia `session:master_state` e emite `session:master_status { connected: true }` + `session:state` para `:public`; `disconnect` agenda timeout somente quando o último socket Mestre sai; expiração do timeout executa auto-lock, loga `session.master_timeout_autolock`, emite `session:master_status { connected: false, reason: 'HEARTBEAT_TIMEOUT' }` e `broadcastState`; `broadcastSessionClosed` e `cleanup()` cancelam timers pendentes.
  - Confiança: 🟢

- [ ] T-05, Implementar handlers Socket.IO `master:set_control_mode`, `master:set_player_permissions` e `master:heartbeat` com guarda `requireMaster` e `safeMasterAction`
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:161-201,224-227`
  - Critério de pronto: não-Mestres recebem ack `FORBIDDEN`; erros Zod ou `HttpError` retornam ack `COMMAND_FAILED` sem broadcast; sucesso dispara `broadcastState` e ack `{ ok: true, state }`; `master:heartbeat` cancela timer apenas para `HOST_MASTER`.
  - Confiança: 🟢

- [ ] T-06, Garantir tratamento de `active_player_id` em `releaseParticipant` e permissões iniciais em `joinParticipant`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:272-279,305-308`
  - Critério de pronto: novos participantes recebem `can_move = can_roll_dice = 1` apenas em `FREE_EXPLORATION` (`0` nos demais modos); `releaseParticipant` zera `active_player_id` se coincidir com o participante removido.
  - Confiança: 🟢

- [ ] T-07, Evoluir regras de controle conforme decisões validadas pelo stakeholder (não presentes no legado): autenticação explícita no handshake `HOST_MASTER` (`ACH-01`), recuperação segura com `masterConnected = false` + `LOCKED_NARRATION` pós-restart e watchdog contínuo em `master:heartbeat` (`ADR-010` / `Q-SESS-05`), limpeza automática de `requested_dice` + revogação de `can_roll_dice` em `LOCKED_NARRATION` (`ACH-11`), e bloqueio de `setPlayerPermissions` + zeramento de permissões em sessão `closed` (`ACH-12` / `Q-SESS-07`) (observação: transição de modo ao liberar jogador ativo em `Q-SESS-08` permanece opcional/inferida)
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:101-135,224-227,270-276`, `apps/server/src/modules/sessions/session-engine.ts:83,305-308,375,599-627,649,734`
  - Critério de pronto: comportamento de evolução implementado com testes de regressão cobrindo cada ajuste validado ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1], `#pergunta-7`, `#pergunta-8`, `#pergunta-9`).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste unitário de `setControlMode` em `SessionEngine`: início em `LOCKED_NARRATION`, transição para `PLAYER_TURN` (apenas jogador ativo liberado e `isActiveTurn = true`), `FREE_EXPLORATION` (todos liberados) e rollback/erro em `PLAYER_TURN` sem `activePlayerId`, participante inexistente e sessão `closed` (`apps/server/tests/session-engine.test.ts:66-101`)
- [ ] TT-02, Teste unitário de `setPlayerPermissions`: override granular com `canMove: false, canRollDice: true, requestedDice: 'D20'` (inclusive em `LOCKED_NARRATION`), validação de participante inexistente (`404`) e auditoria `PERMISSIONS_CHANGED` (`apps/server/tests/session-engine.test.ts:102-110`)
- [ ] TT-03, Teste E2E Socket.IO de controle de modos e autorização: `TABLETOP_VIEW` e `PLAYER` recebem `FORBIDDEN` em `master:set_control_mode` e `master:set_player_permissions`; `HOST_MASTER` alterna para `FREE_EXPLORATION` e sala `:public` recebe `session:state` (`apps/server/tests/realtime-session.test.ts:71-86`)
- [ ] TT-04, Teste E2E de queda e reconexão do Mestre com `masterHeartbeatTimeoutMs: 250`: desconexão do único socket força `LOCKED_NARRATION`, `masterConnected: false`, `session:master_status` e eventos `MODE_CHANGED` (`SYSTEM`) + `MASTER_DISCONNECTED`; reconexão posterior marca `masterConnected: true` mantendo `LOCKED_NARRATION` (`apps/server/tests/realtime-session.test.ts:28,87-101`)
- [ ] TT-05, Teste E2E de múltiplas abas `HOST_MASTER` e `master:heartbeat`: desconectar 1 de 2 abas não agenda auto-lock; emitir `master:heartbeat` ou reconectar antes do timeout cancela o timer sem travar a mesa

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Garantir colunas `control_mode`, `active_player_id` e `status` em `live_sessions`, `can_move`, `can_roll_dice` e `requested_dice` em `session_participants` e índice `idx_events_session_created` em `session_events` (`apps/server/src/db/migrations/001_initial_schema.sql:74-108`)

## Ordem Sugerida

1. **TM-01** (schema SQLite) + **T-01** (`setControlMode`) e **T-02** (`setPlayerPermissions`) — núcleo transacional do motor.
2. **T-03** (`setMasterConnected` + projeções) e **T-06** (regras de entrada/liberação vinculadas a turno).
3. **T-04** (múltiplos sockets e timer de auto-lock) e **T-05** (handlers `master:*` no `SessionGateway`).
4. **TT-01..TT-05** — cobertura unitária e E2E de transições, permissões e auto-lock.
5. **T-07** — desbloqueada após validação humana das decisões em `_reversa_sdd/questions.md` (implementação de evolução sobre a paridade do legado).

## Lacunas Pendentes — Validadas pelo Stakeholder

> Nenhuma lacuna pendente de decisão humana nesta unit — todas as lacunas anteriores foram validadas pelo stakeholder em 2026-12-04 (os comportamentos abaixo descrevem **decisões de evolução** ainda não implementadas no código legado):

- 🟢 **Autenticação de `HOST_MASTER` no handshake WS (`ACH-01` / `Q-SESS-01`):** proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em `local`; cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`) e remover `sessionId` de `PublicSessionState` caso desnecessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).
- 🟢 **Estado `masterConnected` após reinício do processo (`Q-SESS-05`):** assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).
- 🟢 **Detecção de aba travada do Mestre (`ADR-010`):** transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).
- 🟢 **Limpeza automática de `requested_dice` (`ACH-11` / `Q-SESS-06`):** após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).
- 🟢 **Bloqueio de `setPlayerPermissions` em sessão `closed` (`ACH-12` / `Q-SESS-07`):** bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` e zerar permissões em `closeSession` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
