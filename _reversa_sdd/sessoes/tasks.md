# Sessões Ao Vivo, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `sessoes` a partir do legado (`apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos Zod e tipos (`ControlModeSchema`, `DiceTypeSchema`, `MoveDirectionSchema`, `ConnectionStatusSchema`, `DICE_SIDES`, `DynamicOverridesSchema`, `Master*Schema`, `Player*Schema`, `PublicSessionState`, `MasterSessionState`, `PublicParticipant`, `SessionTokenView`, `DiceRollEvent`, `SessionEventRecord`, `TILESET_THEMES`) disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:7-180,260-328`, `packages/shared/src/tilesets.ts:27-76`)
- [ ] Banco SQLite com `PRAGMA foreign_keys = ON` e schema das tabelas `campaigns`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants` e `session_events` aplicado (`apps/server/src/db/migrations/001_initial_schema.sql:74-114`)
- [ ] Repositórios `CampaignRepository`, `ScenarioRepository`, `CharacterRepository`, além de `HttpError`, `errorHandler`, `logger` e middleware `masterAuth` disponíveis
- [ ] Variáveis de configuração `PUBLIC_BASE_URL` e `MASTER_HEARTBEAT_TIMEOUT_MS` (padrão `10000`) carregadas via `loadConfig` (`apps/server/src/config/env.ts:41-42`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar base do `SessionEngine` (construtor, mapas voláteis `masterConnectedMap`/`lastRollMap`, `generateUniqueRoomCode`, `buildInviteUrl`, `requireSessionRow`, `parseOverrides`, `recordEvent`, `listRecentEvents`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:25-172`
  - Critério de pronto: códigos de sala usam 6 caracteres do alfabeto sem `I,O,0,1` com até 20 tentativas (`500 ROOM_CODE_EXHAUSTED`), eventos são persistidos em `session_events` e listados em ordem `created_at DESC` com limite padrão 25.
  - Confiança: 🟢

- [ ] T-02, Implementar ciclo de vida de sessão (`findActiveByCampaign`, `findByRoomCode`, `startSession`, `closeSession`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:174-221,630-656`
  - Critério de pronto: `startSession` exige `requireOwned`, é idempotente quando existe sessão `active`, escolhe cenário inicial (`currentScenarioId` válido → 1º cenário → `null`), cria em `LOCKED_NARRATION` e registra `MODE_CHANGED`; `closeSession` salva snapshot, marca `closed` + `LOCKED_NARRATION` de forma idempotente e limpa `masterConnectedMap`.
  - Confiança: 🟢

- [ ] T-03, Implementar gestão de participantes (`joinParticipant`, `findParticipantByToken`, `setParticipantConnection`, `releaseParticipant`, `listParticipantRows`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:236-309,658-662`
  - Critério de pronto: valida sessão `active`, teto `MAX_PLAYERS_PER_SESSION = 8` (`ROOM_FULL`), pertencimento do personagem à campanha, reentrada devolvendo `playerToken` existente, geração de token `randomBytes(24).hex`, permissões iniciais ativas somente em `FREE_EXPLORATION` e limpeza de `active_player_id` em `releaseParticipant`.
  - Confiança: 🟢

- [ ] T-04, Implementar projeções `getPublicState` e `getMasterState`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:668-752`
  - Critério de pronto: `getPublicState` nunca inclui `privateNotes`, `loreSummary`, `milestones`, `recentEvents` ou `player_token`, monta `tokens` (todos personagens + NPCs `visible`), retorna `masterConnected` (fallback `true`) e `lastDiceRoll`; `getMasterState` acrescenta `privateNotes`, `loreSummary`, `milestones` e 25 eventos recentes.
  - Confiança: 🟢

- [ ] T-05, Implementar controle de turnos, permissões granulares e desconexão/auto-lock do Mestre no `SessionEngine` (detalhado em `sessoes/controle-de-turnos/tasks.md`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:223-234,311-402`
  - Critério de pronto: transação `BEGIN/COMMIT/ROLLBACK` em `setControlMode`, atualização granular em `setPlayerPermissions` e auto-lock com `MASTER_DISCONNECTED` em `setMasterConnected(false)`.
  - Confiança: 🟢

- [ ] T-06, Implementar troca de cenário, cena dinâmica, movimentação de tokens e rolagem de dados no `SessionEngine` (detalhado em `sessoes/tabuleiro-e-dados/tasks.md`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:404-628`
  - Critério de pronto: realocação round-robin em spawns (EC-04), merge de `dynamic_overrides_json`, precedência do Mestre em `moveTokenByMaster`, colisão em 5 estágios em `handlePlayerMove` e rolagem via `crypto.randomInt` em `handlePlayerRollDice`.
  - Confiança: 🟢

- [ ] T-07, Implementar `SessionGateway` no namespace Socket.IO `/session` (handshake, salas, handlers `master:*`/`player:*`, timers de queda do Mestre, broadcasts e `cleanup`)
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:16-291`
  - Critério de pronto: handshake valida `role` + `sessionId`/`roomCode`, vincula `PLAYER` por `playerToken`, isola `:public` e `:master`, valida comandos via Zod com ack padronizado, dispara auto-lock após `masterHeartbeatTimeoutMs` sem sockets Mestre e cancela timers em `cleanup()`.
  - Confiança: 🟢

- [ ] T-08, Implementar factory de rotas HTTP `createSessionRoutes` e integração em `createServerApp` (incluindo `onCharacterChanged` e `close()`)
  - Origem no legado: `apps/server/src/modules/sessions/session.routes.ts:7-70`, `apps/server/src/app.ts:29-38,63-75,87-94`
  - Critério de pronto: 4 rotas montadas sob `/api` com `masterAuth`, status `201`/`200` corretos em `POST /campaigns/:campaignId/sessions`, broadcasts após `close`/`participants`/`release` e logs estruturados emitidos.
  - Confiança: 🟢

- [ ] T-09, Evoluir segurança e integridade conforme decisões validadas pelo stakeholder (não presentes no legado): autenticação explícita de `HOST_MASTER` no WS + remoção opcional de `sessionId` público (`ACH-01`), sanitização de `dynamicElements`/`spawnPoints`/NPCs ocultos em `getPublicState` (`ACH-02`/`ACH-15`), endpoints públicos de entrada por `roomCode` fora de `masterAuth` + bloqueio anti-sequestro até `releaseParticipant` (`ACH-03`/`ACH-10`/`IR-01`), reentrada por `playerToken` válido antes da checagem de 8 vagas (`IR-09`), `masterConnected = false` + `LOCKED_NARRATION` pós-restart + watchdog contínuo em `master:heartbeat` (`ADR-010`), limpeza de `requested_dice` pós-rolagem (`ACH-11`) e bloqueio uniforme em sessões `closed` / campanhas `archived` + remoção de `'paused'` (`ACH-12`)
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:101-151,224-227`, `apps/server/src/modules/sessions/session-engine.ts:83,181-192,247-268,375-656,707-734`, `apps/server/src/modules/sessions/session.routes.ts:40-67`
  - Critério de pronto: implementação e testes de regressão aderentes às decisões validadas em `questions.md#pergunta-1`, `#pergunta-2`, `#pergunta-3`, `#pergunta-6`, `#pergunta-7`, `#pergunta-8` e `#pergunta-9` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1], `#pergunta-2`, `#pergunta-3`, `#pergunta-6`, `#pergunta-7`, `#pergunta-8`, `#pergunta-9`).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path completo do `SessionEngine`: início em `LOCKED_NARRATION`, entrada de participantes, alternância de modos, movimento válido, rolagem de dados no servidor, troca de cenário com reposicionamento e isolamento de `privateNotes` (`apps/server/tests/session-engine.test.ts`)
- [ ] TT-02, Teste dos casos de erro do ciclo de vida e participantes: `409 SESSION_CLOSED`, `409 ROOM_FULL` (8 participantes), `404 NOT_FOUND` (campanha/sessão/personagem/participante) e encerramento idempotente com persistência de snapshot
- [ ] TT-03, Teste E2E de Socket.IO (`/session`): handshake válido/inválido (`INVALID_HANDSHAKE`, `NOT_FOUND`), isolamento `:public` vs `:master`, `FORBIDDEN` para não-Mestre e espectador sem token, broadcast em tempo real e auto-lock por desconexão do Mestre (`apps/server/tests/realtime-session.test.ts`)
- [ ] TT-04, Teste de rebroadcast via `broadcastCampaignUpdate` ao editar ou remover personagem durante sessão ativa (`apps/server/src/app.ts:72`)

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Criar tabelas `live_sessions`, `session_participants` e `session_events` com chaves estrangeiras `ON DELETE CASCADE` e índices `idx_sessions_room_code` e `idx_events_session_created` (`apps/server/src/db/migrations/001_initial_schema.sql:74-114`)

## Ordem Sugerida

1. **TM-01** (schema SQLite) + **T-01** (utilitários e auditoria do `SessionEngine`).
2. **T-02** e **T-03** (ciclo de vida e participantes) — base para os demais fluxos.
3. **T-04**, **T-05** e **T-06** (projeções, controle de turnos e tabuleiro/dados) — podem evoluir em paralelo sobre T-01..T-03.
4. **T-07** (`SessionGateway`) e **T-08** (`createSessionRoutes` + `app.ts`) — conectam o motor aos transportes HTTP e Socket.IO.
5. **TT-01..TT-04** — validação de regressão ponta a ponta.
6. **T-09** — desbloqueada após validação humana das decisões em `_reversa_sdd/questions.md` (implementação de evolução sobre a paridade do legado).

## Lacunas Pendentes — Validadas pelo Stakeholder

> Nenhuma lacuna pendente de decisão humana nesta unit — todas as lacunas anteriores foram validadas pelo stakeholder em 2026-12-04 (os comportamentos abaixo descrevem **decisões de evolução** ainda não implementadas no código legado):

- 🟢 **Autenticação de `HOST_MASTER` no WebSocket (ACH-01):** proteger o handshake `HOST_MASTER` com autenticação explícita (token efêmero de sessão do Mestre em `local`; cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).
- 🟢 **Sanitização de `getPublicState` (ACH-02 / ACH-15):** filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- 🟢 **Fluxo público de entrada de jogadores (ACH-03 / ACH-10 / IR-01):** criar endpoints públicos por `roomCode` fora de `masterAuth`, incorporar as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na SPA `apps/web` (substituindo o simulador) e bloquear reentrada em personagem já vinculado até `releaseParticipant` pelo Mestre ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]).
- 🟢 **Reentrada com sala cheia (IR-09):** permitir reentrada de personagem já vinculado quando apresentar `playerToken` válido correspondente ao vínculo existente, checando identidade antes do limite de 8 vagas (sem ocupar nova vaga) e exigindo `releaseParticipant` para transferência de dispositivo ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-6]).
- 🟢 **Persistência de `masterConnected` após restart e watchdog de heartbeat (ADR-010):** assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas, e transformar `master:heartbeat` em watchdog contínuo no servidor ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).
- 🟢 **Consumo de `requested_dice` (ACH-11):** limpar `requested_dice` automaticamente após rolagem bem-sucedida de dado solicitado e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).
- 🟢 **Sessões `closed`, campanhas `archived` e estado `'paused'` (ACH-12):** remover `'paused'` dos contratos enquanto não houver máquina de estados formal, bloquear uniformemente mutações e conexões WS em sessões `'closed'` (com `closeSession` zerando permissões) e impedir `startSession` em campanhas `'archived'` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
