# Controle de Turnos, Permissões e Auto-Lock

> Especificação de requisitos da sub-unit `sessoes/controle-de-turnos` (caso de uso do módulo `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Gerencia a máquina de estados de controle da mesa ao vivo (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`), o ajuste granular de permissões individuais por participante (`canMove`, `canRollDice`, `requestedDice`), o suporte a múltiplas abas/sockets do Mestre e o mecanismo de trava automática (`auto-lock`) quando o Mestre perde conexão além do timeout de heartbeat. 🟢

## Responsabilidades

- Alternar atomicamente o modo de controle da sessão (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`) e recalcular as permissões (`can_move`, `can_roll_dice`, `requested_dice`) de todos os participantes em transação SQLite. 🟢
- Conceder ou revogar permissões individuais de movimentação, rolagem de dados e dado específico solicitado (`requestedDice`) a qualquer participante da sessão, independentemente do modo global. 🟢
- Rastrear múltiplos sockets simultâneos com papel `HOST_MASTER` por sessão, gerenciar heartbeats (`master:heartbeat`) e agendar o temporizador de queda do Mestre (`MASTER_HEARTBEAT_TIMEOUT_MS`). 🟢
- Executar auto-lock para `LOCKED_NARRATION` quando o timeout de desconexão do Mestre expira sem nenhum socket `HOST_MASTER` ativo, auditando o evento `MASTER_DISCONNECTED` e notificando a sala pública. 🟢
- Refletir o turno ativo (`isActiveTurn`) na projeção pública de tokens (`SessionTokenView`) e registrar auditoria (`MODE_CHANGED`, `PERMISSIONS_CHANGED`, `MASTER_DISCONNECTED`) em `session_events`. 🟢

## Regras de Negócio

- **Estado inicial seguro (RN-05):** toda sessão nasce em `LOCKED_NARRATION`, com `active_player_id = NULL` e `masterConnected = true`; novos participantes que entram via `joinParticipant` recebem `can_move = can_roll_dice = 1` apenas se `control_mode === 'FREE_EXPLORATION'` (`0` em `LOCKED_NARRATION` e `PLAYER_TURN`) (`session-engine.ts:205-217,272-279`). 🟢
- **Bloqueio de alteração de modo em sessão encerrada:** `setControlMode` rejeita sessões com `status === 'closed'` lançando `409 SESSION_CLOSED` (`session-engine.ts:318-320`). 🟢
- **Validação de jogador ativo em `PLAYER_TURN`:** ao transicionar para `PLAYER_TURN`, `activePlayerId` é obrigatório (`400 VALIDATION_ERROR` se ausente/nulo) e deve existir em `session_participants` para aquela `session_id` (`404 NOT_FOUND` caso contrário). Nos modos `LOCKED_NARRATION` e `FREE_EXPLORATION`, `active_player_id` é forçado para `NULL` (`session-engine.ts:322-338`). 🟢
- **Matriz de permissões em lote por modo (transacional):** dentro de `BEGIN / COMMIT / ROLLBACK`, `setControlMode` aplica (`session-engine.ts:334-360`): 🟢
  - `LOCKED_NARRATION`: todos os participantes → `can_move = 0`, `can_roll_dice = 0`, `requested_dice = NULL`.
  - `FREE_EXPLORATION`: todos os participantes → `can_move = 1`, `can_roll_dice = 1`, `requested_dice = NULL`.
  - `PLAYER_TURN`: primeiro zera todos (`can_move = 0`, `can_roll_dice = 0`, `requested_dice = NULL`); em seguida concede `can_move = 1`, `can_roll_dice = 1` exclusivamente ao `activePlayerId`.
- **Override granular por participante:** `setPlayerPermissions` sobrescreve `can_move`, `can_roll_dice` e `requested_dice` (`null` se omitido) de um participante específico sem alterar `live_sessions.control_mode` nem `active_player_id`; lança `404 NOT_FOUND` se o participante não pertence à sessão (`session-engine.ts:370-402`). 🟢
- **Precedência de `LOCKED_NARRATION` sobre `can_move` vs. `can_roll_dice`:** na execução de `player:move`, o motor bloqueia se `control_mode === 'LOCKED_NARRATION' || participant.can_move !== 1` (`session-engine.ts:522`), impedindo movimento mesmo que o Mestre tenha ligado `canMove = true` em `LOCKED_NARRATION`. Já em `player:roll_dice`, o motor checa apenas `participant.can_roll_dice !== 1` (`session-engine.ts:596`), permitindo que o Mestre peça rolagem de dados mesmo durante `LOCKED_NARRATION`. 🟢
- **Múltiplas abas do Mestre e auto-lock (ADR-010):** `SessionGateway` mantém um `Set<socketId>` por sessão em `masterSockets`. O temporizador de queda (`scheduleMasterTimeout`) só é agendado quando o **último** socket `HOST_MASTER` desconecta; qualquer reconexão `HOST_MASTER` ou evento `master:heartbeat` cancela o timer (`clearMasterTimer`). Quando o timer dispara sem sockets ativos, chama `engine.setMasterConnected(sessionId, false, 'HEARTBEAT_TIMEOUT')`, emite `session:master_status { connected: false, reason: 'HEARTBEAT_TIMEOUT' }` e `broadcastState` (`session.gateway.ts:70-97,125-135,224-227,270-276`). 🟢
- **Condição de transição no auto-lock:** `setMasterConnected(sessionId, false)` ignora sessões `closed`, grava `masterConnectedMap.set(sessionId, false)` e **somente** chama `setControlMode(sessionId, 'LOCKED_NARRATION', null, 'SYSTEM')` + `recordEvent('MASTER_DISCONNECTED')` se o modo atual não for já `LOCKED_NARRATION` (`session-engine.ts:223-234`). 🟢
- **Reconhecimento de reconexão do Mestre:** ao conectar um socket `HOST_MASTER`, `SessionGateway` chama `setMasterConnected(sessionId, true)` (restaurando a flag `masterConnected = true` **sem** restaurar o modo anterior — a mesa permanece em `LOCKED_NARRATION` até decisão manual do Mestre), envia `session:master_state` ao Mestre e emite `session:master_status { connected: true }` + `session:state` à sala pública (`session.gateway.ts:125-135`). 🟢
- **Comportamento pós-restart em `masterConnected` e watchdog de `master:heartbeat` (ADR-010):** no estado atual do código legado, `masterConnectedMap` é volátil e `getPublicState` usa fallback `?? true`, podendo exibir Mestre como conectado após reinício do servidor sem nenhum socket `HOST_MASTER` aberto, e `master:heartbeat` apenas limpa timer pendente (`session-engine.ts:83,734`, `session.gateway.ts:224-227`). **Decisão validada para evolução/reimplementação:** assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas, e transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]). 🟢
- **Limpeza de `requested_dice` após rolagem (ACH-11):** no estado atual do código legado, `requested_dice` não é limpo automaticamente após rolagem bem-sucedida e só é zerado em novo `setPlayerPermissions` ou troca de `control_mode` (`session-engine.ts:599-627`). **Decisão validada para evolução/reimplementação:** após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]). 🟢
- **Comportamento de `setPlayerPermissions` em sessão `closed` e de `releaseParticipant`:** no estado atual do código legado, `setPlayerPermissions` não bloqueia `status === 'closed'` (`session-engine.ts:370-388`), e liberar o `active_player_id` em `releaseParticipant` limpa o ponteiro mas mantém `control_mode = 'PLAYER_TURN'` sem jogador ativo (`session-engine.ts:305-308`; `Q-SESS-08` permanece como ponto inferido em `../questions.md`). **Decisão validada para evolução/reimplementação (`ACH-12` / `Q-SESS-07`):** bloquear uniformemente todas as mutações (incluindo `setPlayerPermissions`) e conexões WS em sessões `'closed'`, com `closeSession` zerando permissões ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Alternar modo global de controle (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`) via comando `master:set_control_mode` 🟢 | Must | Transação atualiza `live_sessions` e `session_participants`, grava `MODE_CHANGED` e faz broadcast de `session:state` e `session:master_state`. |
| RF-02 | Ajustar permissões individuais (`canMove`, `canRollDice`, `requestedDice`) via comando `master:set_player_permissions` 🟢 | Must | Atualiza linha do participante, grava `PERMISSIONS_CHANGED` e faz broadcast; rejeita participante inexistente. |
| RF-03 | Tratar heartbeats e desconexão de sockets `HOST_MASTER` com auto-lock após `MASTER_HEARTBEAT_TIMEOUT_MS` 🟢 | Must | Após desconexão do último socket do Mestre e expiração do timer, força `LOCKED_NARRATION`, grava `MASTER_DISCONNECTED`, emite `session:master_status` e `broadcastState`. |
| RF-04 | Reconectar `HOST_MASTER` cancelando timer pendente e atualizando status de conexão sem destravar a mesa automaticamente 🟢 | Must | Reconexão cancela `masterDropTimers`, marca `masterConnected = true`, envia `session:master_state` e mantém `controlMode` atual. |
| RF-05 | Expor `controlMode`, `activePlayerId`, `masterConnected`, `isActiveTurn` e flags de permissão em `PublicSessionState` 🟢 | Must | Participantes e mesa pública refletem estado atualizado imediatamente após cada transição. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Confiabilidade | Auto-lock automático configurável por `MASTER_HEARTBEAT_TIMEOUT_MS` (padrão `10000 ms` via `Number(process.env.MASTER_HEARTBEAT_TIMEOUT_MS \|\| 10000)`, sem clamp mínimo no env; sobrescritível via `overrides` em testes para `250 ms`) | `apps/server/src/config/env.ts:42`, `apps/server/src/modules/sessions/session.gateway.ts:78-97`, `apps/server/tests/realtime-session.test.ts:28` | 🟢 |
| Integridade | Atualização conjunta de `live_sessions.control_mode` e de todos os `session_participants` protegida por transação explícita `BEGIN / COMMIT / ROLLBACK` | `apps/server/src/modules/sessions/session-engine.ts:334-360` | 🟢 |
| Segurança | Comandos `master:set_control_mode`, `master:set_player_permissions` e `master:heartbeat` exigem `role === 'HOST_MASTER'` no socket e validação Zod nos payloads | `apps/server/src/modules/sessions/session.gateway.ts:161-201,224-227` | 🟢 |
| Observabilidade | Auditoria persistida em `session_events` (`MODE_CHANGED`, `PERMISSIONS_CHANGED`, `MASTER_DISCONNECTED`) e log estruturado `logger.warn('session.master_timeout_autolock')` | `apps/server/src/modules/sessions/session-engine.ts:230,362,394`, `apps/server/src/modules/sessions/session.gateway.ts:86` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Alternância de modos em transação (feliz e falha)
Dado uma sessão ativa com participantes P1 e P2 em LOCKED_NARRATION
Quando o Mestre emite master:set_control_mode com { mode: "PLAYER_TURN", activePlayerId: "P1" }
Então P1 recebe canMove=true e canRollDice=true, P2 mantém canMove=false e canRollDice=false, token de P1 fica com isActiveTurn=true e o evento MODE_CHANGED é persistido

Dado uma sessão ativa
Quando o Mestre emite master:set_control_mode com { mode: "PLAYER_TURN", activePlayerId: null }
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Selecione um jogador para o modo PLAYER_TURN." } } e o estado não muda

Dado uma sessão já encerrada (status "closed")
Quando o Mestre tenta alterar o modo para FREE_EXPLORATION
Então setControlMode lança 409 SESSION_CLOSED e nenhum participante é alterado

# Fluxo 2: Permissões granulares e dado solicitado (feliz e falha)
Dado uma sessão ativa em LOCKED_NARRATION com participante P1
Quando o Mestre emite master:set_player_permissions com { participantId: "P1", canMove: false, canRollDice: true, requestedDice: "D20" }
Então P1 passa a ter canRollDice=true e requestedDice="D20", o evento PERMISSIONS_CHANGED é gravado e P1 consegue rolar D20 mesmo em LOCKED_NARRATION

Dado um cliente conectado como TABLETOP_VIEW ou PLAYER
Quando ele emite master:set_control_mode ou master:set_player_permissions
Então o servidor responde ack { ok: false, error: { code: "FORBIDDEN" } } sem alterar a sessão

# Fluxo 3: Queda e reconexão do Mestre com auto-lock (feliz e borda)
Dado uma sessão ativa em FREE_EXPLORATION com 1 socket HOST_MASTER conectado
Quando o socket HOST_MASTER desconecta e decorre MASTER_HEARTBEAT_TIMEOUT_MS sem reconexão
Então o servidor força controlMode="LOCKED_NARRATION", zera canMove/canRollDice de todos, define masterConnected=false, grava MODE_CHANGED (SYSTEM) e MASTER_DISCONNECTED, e emite session:master_status e session:state

Dado uma sessão ativa em FREE_EXPLORATION com 2 abas HOST_MASTER conectadas
Quando apenas uma das abas desconecta
Então nenhum timer de auto-lock é agendado e a sessão permanece em FREE_EXPLORATION
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Transição transacional de modos (`setControlMode`) 🟢 | Must | Núcleo da dinâmica da mesa; coberto em `session-engine.test.ts` e `realtime-session.test.ts`. |
| Auto-lock por desconexão do Mestre com suporte a múltiplos sockets (`scheduleMasterTimeout` / `setMasterConnected`) 🟢 | Must | Garantia de integridade narrativa em queda de rede (ADR-010); coberto em `realtime-session.test.ts`. |
| Permissões granulares e `requestedDice` (`setPlayerPermissions`) 🟢 | Must | Permite testes de dado sob demanda durante narração e controle fino do Mestre; coberto em `session-engine.test.ts`. |
| Evento `master:heartbeat` explícito 🟢 | Should | Complementa reconexão de socket limpando timer pendente (`session.gateway.ts:224-227`). |
| Auto-transição para `LOCKED_NARRATION` ao liberar `active_player_id` 🟡 | Could | Não implementada no legado; depende de decisão em `sessoes/questions.md` (`Q-SESS-08`). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e presença de testes.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/sessions/session-engine.ts` | `setMasterConnected`, `setControlMode`, `setPlayerPermissions`, `getPublicState` (`isActiveTurn`, `masterConnected`) | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | `masterSockets`, `masterDropTimers`, `clearMasterTimer`, `scheduleMasterTimeout`, handlers `master:set_control_mode`, `master:set_player_permissions`, `master:heartbeat`, `disconnect`, `cleanup` | 🟢 |
| `packages/shared/src/schemas.ts` | `ControlModeSchema`, `MasterSetControlModeSchema`, `MasterSetPermissionsSchema`, `DiceTypeSchema` | 🟢 |
| `apps/server/src/config/env.ts` | `MASTER_HEARTBEAT_TIMEOUT_MS` (`masterHeartbeatTimeoutMs`) | 🟢 |
| `apps/server/tests/session-engine.test.ts` | Testes de modos de controle, permissões granulares e `requestedDice` | 🟢 |
| `apps/server/tests/realtime-session.test.ts` | Teste E2E de broadcast de modo, `FORBIDDEN` e auto-lock por desconexão do Mestre | 🟢 |
