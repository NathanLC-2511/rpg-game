# Sessões Ao Vivo

> Especificação de requisitos da unit de módulo `sessoes` (módulo legado `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-units de casos de uso: `sessoes/controle-de-turnos/` e `sessoes/tabuleiro-e-dados/`.

## Visão Geral

Núcleo autoritativo em tempo real do RPG Game responsável pelo ciclo de vida de sessões ao vivo de uma campanha, gestão de participantes e tokens de reconexão, separação entre estado público (`getPublicState`) e estado privado do Mestre (`getMasterState`), auditoria de eventos (`session_events`) e sincronização bidirecional via Socket.IO (`/session`). Orquestra os subdomínios de controle de turnos/permissões/auto-lock e de tabuleiro/cenário dinâmico/rolagem de dados. 🟢

## Responsabilidades

- Iniciar (de forma idempotente) e encerrar sessões ao vivo vinculadas a campanhas de propriedade do Mestre, gerando código de sala único de 6 caracteres e `inviteUrl`. 🟢
- Vincular, reconectar e liberar participantes associados a personagens da campanha, emitindo `playerToken` de 192 bits e respeitando o teto de 8 participantes por sala. 🟢
- Manter projeções distintas de estado: `getPublicState` para mesa/jogadores e `getMasterState` acrescido de `privateNotes`, `loreSummary`, `milestones` e `recentEvents` (últimos 25) para o Mestre. 🟢
- Gerenciar conexões WebSocket no namespace `/session` por papel (`HOST_MASTER`, `TABLETOP_VIEW`, `PLAYER`) e salas dedicadas (`session:<id>:public`, `session:<id>:master`, `session:<id>:player:<participantId>`). 🟢
- Persistir trilha de auditoria em `session_events` e propagar atualizações em tempo real (incluindo alterações de personagens originadas via REST). 🟢
- Orquestrar os casos de uso de controle de turnos/auto-lock (`sessoes/controle-de-turnos/`) e tabuleiro/cenário dinâmico/dados (`sessoes/tabuleiro-e-dados/`). 🟢

## Regras de Negócio

- **Sessão ativa única por campanha (IR-02):** `startSession` exige posse da campanha (`requireOwned`); se já existir sessão com `status = 'active'` para a campanha, retorna a sessão existente sem criar outra (HTTP `200`, ou `201` quando nova) (`session-engine.ts:188-192`, `session.routes.ts:20-23`). 🟢
- **Geração de código de sala e convite (IR-04):** o `room_code` tem 6 caracteres gerados com `crypto.randomInt` sobre o alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sem `I`, `O`, `0`, `1`), com até 20 tentativas de unicidade; exaustão lança `500 ROOM_CODE_EXHAUSTED`. Busca normaliza via `trim().toUpperCase()`. `inviteUrl` segue `${publicBaseUrl}/join/${roomCode}` (`session-engine.ts:25,94-108,181-186`). 🟢
- **Cenário inicial e modo inicial (RN-05):** nova sessão nasce com `status = 'active'`, `control_mode = 'LOCKED_NARRATION'`, `active_player_id = NULL`, `dynamic_overrides_json = { elementVisibility: {}, atmosphere: 'default', npcs: [] }`, `masterConnectedMap = true`, e registra `MODE_CHANGED` (`reason: 'SESSION_STARTED'`). O cenário inicial é `campaign.currentScenarioId` se existir na campanha; senão o primeiro cenário listado; senão `null` (`session-engine.ts:193-220`). 🟢
- **Limite de 8 participantes e ordem de checagem (IR-09):** no estado atual do código legado, `joinParticipant` rejeita sessão não `active` (`409 SESSION_CLOSED`) e rejeita qualquer chamada quando `participants.length >= 8` (`409 ROOM_FULL`) **antes** de verificar se o personagem já está vinculado — impedindo reentrada via REST quando a sala está lotada (reconexão por WebSocket com `playerToken` não passa por essa checagem) (`session-engine.ts:26,241-256`). **Decisão validada para evolução/reimplementação:** permitir a reentrada de personagem já vinculado quando a solicitação apresentar um `playerToken` válido correspondente ao vínculo existente, realizando a verificação de identidade **antes** da validação do limite de 8 participantes (sem ocupar nova vaga); não permitir que outro dispositivo assuma o personagem automaticamente, exigindo `releaseParticipant` pelo Mestre para transferência ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-6]). 🟢
- **Reentrada idempotente por personagem (IR-01 / IR-05):** se o personagem já estiver vinculado à sessão (e sala com `< 8` participantes), `joinParticipant` atualiza `connection_status = 'online'`, `player_name` e `last_seen_at`, devolvendo o **mesmo `playerToken`**. Novo vínculo gera `playerToken = randomBytes(24).toString('hex')` e nasce com `can_move = can_roll_dice = 1` somente se `control_mode === 'FREE_EXPLORATION'` (`0` nos demais modos) (`session-engine.ts:256-281`). 🟢
- **Liberação de participante:** `releaseParticipant` remove fisicamente o registro em `session_participants` (invalidando o `playerToken` anterior) e zera `live_sessions.active_player_id` caso fosse o jogador ativo, mas **mantém `control_mode = 'PLAYER_TURN'`** se a sessão estivesse nesse modo (`session-engine.ts:297-309`). 🟢
- **Exclusão de personagem em cascata (IR-15):** excluir um personagem remove silenciosamente seu participante em `session_participants` (`ON DELETE CASCADE`), invalidando seu `playerToken` (`001_initial_schema.sql:90`). 🟢
- **Encerramento idempotente com snapshot (IR-07):** `closeSession` valida posse da campanha (`requireOwned`), grava snapshot completo (`sessionId`, `milestones`, `memory`, `characters`, `currentScenarioId`) via `campaigns.saveSnapshot`, e — se ainda não `closed` — marca `status = 'closed'`, força `control_mode = 'LOCKED_NARRATION'`, preenche `closed_at` e registra evento `SESSION_CLOSED`; depois limpa `masterConnectedMap` e emite `session:closed` às salas pública e do Mestre (`session-engine.ts:630-656`, `session.routes.ts:29-38`). 🟢
- **Separação de estado público vs. Mestre (RN-06):** `getPublicState` omite `privateNotes`, `loreSummary`, `milestones`, `recentEvents` e `player_token`; inclui apenas NPCs com `visible = true` no array `tokens` (`session-engine.ts:668-737`). `getMasterState` estende `getPublicState` com `privateNotes`, `loreSummary`, `milestones` e `listRecentEvents(sessionId, 25)` (`session-engine.ts:739-752`). 🟢
- **Autenticação para `HOST_MASTER` no WebSocket (ACH-01):** no estado atual do código legado, o handshake de `/session` confia cegamente em `auth.role === 'HOST_MASTER'` acompanhado de `sessionId` ou `roomCode`, sem validar credencial; como `PublicSessionState.sessionId` é público, qualquer cliente conectado pode assumir papel de Mestre e ler dados privados (`session.gateway.ts:101-135`, `session-engine.ts:722`). **Decisão validada para evolução/reimplementação:** proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e autenticação por cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em modo `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]). 🟢
- **Sanitização de elementos ocultos no estado público (ACH-02 / ACH-15):** no estado atual do código legado, `getPublicState` expõe `activeScenario` integral (incluindo `layers.dynamicElements` com `visible = false` e `spawnPoints`) e `dynamicOverrides.npcs` sem filtrar `visible = false`; apenas `tokens` filtra NPCs invisíveis (`session-engine.ts:707-731`). **Decisão validada para evolução/reimplementação:** filtrar no servidor todos os `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]). 🟢
- **Entrada pública de jogadores e proteção anti-sequestro (ACH-03 / ACH-10 / IR-01):** no estado atual do código legado, `POST /api/sessions/:sessionId/participants` fica atrás de `masterAuth` (em `AUTH_MODE=credentials` ninguém entra; em `local` qualquer host na LAN entra sem restrição), não existe endpoint público por `roomCode` nem UI para `/join/:roomCode` ou `TABLETOP_VIEW`, e a reentrada devolve o `playerToken` existente sem bloqueio (`app.ts:63,75`, `session.routes.ts:40-53`, `session-engine.ts:256-268`). **Decisão validada para evolução/reimplementação:** criar endpoints públicos por `roomCode` fora de `masterAuth`, incorporar as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador), e bloquear reentrada em personagem já vinculado por outro dispositivo até `releaseParticipant` pelo Mestre ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]). 🟢
- **Ausência de verificação de posse em rotas de participante:** `POST /sessions/:sessionId/participants` e `POST /sessions/:sessionId/participants/:participantId/release` não validam `campaigns.owner_id` contra `req.master.id`, diferentemente de `startSession` e `closeSession` (`session.routes.ts:40-67`, `session-engine.ts:189,236-282,297-309,632`). 🟢
- **Campanha arquivada, sessões encerradas e estado `paused` (ACH-12):** no estado atual do código legado, `startSession` e `campaigns.requireOwned` não bloqueiam iniciar sessão em campanha `archived`; `status = 'paused'` existe apenas nas declarações de tipo e nunca é gravado pelo servidor; sockets podem conectar em sessão `closed` porque `findByRoomCode` e o handshake não filtram `status` (`campaign.repository.ts:109-115`, `session-engine.ts:181-192`, `session.gateway.ts:111-151`, `schemas.ts:298,340`). **Decisão validada para evolução/reimplementação:** remover `'paused'` dos contratos enquanto não houver funcionalidade definida com máquina de estados explícita, bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` (com `closeSession` zerando permissões) e impedir `startSession` em campanhas `'archived'` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Iniciar sessão ao vivo para uma campanha do Mestre de forma idempotente 🟢 | Must | `POST /api/campaigns/:campaignId/sessions` devolve `201` para nova sessão (`LOCKED_NARRATION`, `roomCode` 6 chars, `inviteUrl`) ou `200` com a sessão `active` existente. |
| RF-02 | Vincular e reconectar participantes na sessão (máx. 8) com `playerToken` 🟢 | Must | `POST /api/sessions/:sessionId/participants` valida sessão ativa, lotação e personagem da campanha, retorna `201` com `{ id, playerToken, playerName, characterId }` e faz broadcast do estado. |
| RF-03 | Liberar participante da sessão para trocar dispositivo ou desocupar vaga 🟢 | Should | `POST /api/sessions/:sessionId/participants/:participantId/release` remove o registro, limpa `active_player_id` se aplicável, retorna `{ participantId, released: true }` e faz broadcast. |
| RF-04 | Encerrar sessão ao vivo salvando snapshot da campanha 🟢 | Must | `POST /api/sessions/:sessionId/close` grava snapshot, marca `status = 'closed'` e `control_mode = 'LOCKED_NARRATION'`, limpa timer do Mestre e emite `session:closed` às salas. |
| RF-05 | Sincronizar estado em tempo real via Socket.IO `/session` com projeções pública (`getPublicState`) e do Mestre (`getMasterState`) 🟢 | Must | Handshake conecta clientes às salas corretas (`public`, `master`, `player:<id>`); mutações propagam `session:state` ao público e `session:master_state` ao Mestre. |
| RF-06 | Controlar modos de turno, permissões granulares e auto-lock por desconexão do Mestre (>10 s) 🟢 | Must | Regras autoritativas executadas no `SessionEngine` e expostas no `SessionGateway` (detalhado em `sessoes/controle-de-turnos/`). |
| RF-07 | Gerenciar cenário ativo, cena dinâmica, movimentação de tokens com colisão em 5 estágios e rolagem de dados no servidor 🟢 | Must | Comandos `master:*` e `player:*` validam regras no servidor e persistem eventos em `session_events` (detalhado em `sessoes/tabuleiro-e-dados/`). |
| RF-08 | Rebroadcastar estado da sessão quando um personagem da campanha é alterado via REST 🟢 | Should | `gateway.broadcastCampaignUpdate(campaignId)` localiza sessão `active` e reenvia estado atualizado. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Token de participante gerado com CSPRNG de 192 bits (`crypto.randomBytes(24).toString('hex')`) e código de sala com `crypto.randomInt`; `player_token` nunca incluído em `getPublicState` nem `getMasterState` | `apps/server/src/modules/sessions/session-engine.ts:98,271,681-694` | 🟢 |
| Segurança | Middleware `masterAuth` aplicado às 4 rotas HTTP de sessão sob `/api`; comandos `master:*` exigem papel `HOST_MASTER` no socket e `player:*` exigem papel `PLAYER` com `participantId` resolvido via token (não payload) | `apps/server/src/app.ts:63,75`, `apps/server/src/modules/sessions/session.gateway.ts:161-170,230,250` | 🟢 |
| Segurança | Validação de entrada por Zod em todas as rotas HTTP (`AddParticipantSchema`) e comandos Socket.IO (`Master*Schema`, `DynamicOverridesSchema`, `Player*Schema`) | `apps/server/src/modules/sessions/session.routes.ts:7-10,42`, `apps/server/src/modules/sessions/session.gateway.ts:2-10,191-255` | 🟢 |
| Confiabilidade | Auto-lock automático após `MASTER_HEARTBEAT_TIMEOUT_MS` (padrão `10000 ms`) sem nenhum socket `HOST_MASTER` conectado, com limpeza de timers em `close()`/`cleanup()` | `apps/server/src/config/env.ts:42`, `apps/server/src/modules/sessions/session.gateway.ts:70-97,285-290`, `apps/server/src/app.ts:88` | 🟢 |
| Integridade | Alterações em lote de `control_mode` + permissões de participantes executadas sob transação explícita `BEGIN / COMMIT / ROLLBACK`; chaves estrangeiras `ON DELETE CASCADE` ativas no SQLite síncrono | `apps/server/src/modules/sessions/session-engine.ts:334-360`, `apps/server/src/db/database.ts:13`, `apps/server/src/db/migrations/001_initial_schema.sql:74-108` | 🟢 |
| Observabilidade | Trilha persistida em `session_events` (8 tipos de evento, índice `(session_id, created_at)`) e logs estruturados JSON para `session.started`, `session.closed`, `session.participant_released` e `session.master_timeout_autolock` | `apps/server/src/modules/sessions/session-engine.ts:141-172`, `apps/server/src/modules/sessions/session.routes.ts:22,33,59`, `apps/server/src/modules/sessions/session.gateway.ts:86` | 🟢 |
| Capacidade | Teto rígido de 8 participantes simultâneos por sessão (`MAX_PLAYERS_PER_SESSION = 8`) e janela de 25 eventos recentes em `getMasterState` | `apps/server/src/modules/sessions/session-engine.ts:26,159,743` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Início idempotente de sessão (feliz e falha)
Dado uma campanha ativa pertencente ao Mestre sem sessão ativa
Quando o Mestre envia POST /api/campaigns/:campaignId/sessions
Então a API responde 201 com roomCode de 6 caracteres do alfabeto seguro, status "active", controlMode "LOCKED_NARRATION" e registra o evento MODE_CHANGED (SESSION_STARTED)

Dado a mesma campanha já com sessão ativa
Quando o Mestre envia novamente POST /api/campaigns/:campaignId/sessions
Então a API responde 200 retornando a mesma sessão existente sem criar novo registro

Dado um campaignId inexistente ou de outro Mestre
Quando envia POST /api/campaigns/:campaignId/sessions
Então a API responde 404 com código NOT_FOUND

# Fluxo 2: Entrada, reentrada e limite de participantes (feliz e falha)
Dado uma sessão ativa com menos de 8 participantes e um personagem pertencente à campanha
Quando envia POST /api/sessions/:sessionId/participants com { characterId, playerName }
Então a API responde 201 com playerToken de 48 caracteres hex, status "online", permissões ativas apenas se controlMode for FREE_EXPLORATION, e faz broadcast do estado

Dado a mesma sessão já com 8 participantes vinculados
Quando envia POST /api/sessions/:sessionId/participants (inclusive para um personagem já vinculado)
Então a API responde 409 com código ROOM_FULL e mensagem "Sala cheia (máximo de 8 jogadores)."

Dado uma sessão com status "closed"
Quando envia POST /api/sessions/:sessionId/participants
Então a API responde 409 com código SESSION_CLOSED

# Fluxo 3: Handshake WebSocket e isolamento de projeções (feliz e falha)
Dado uma sessão ativa com privateNotes preenchidas na campanha
Quando um cliente conecta em /session com auth { role: "TABLETOP_VIEW", roomCode }
Então ele recebe session:state sem privateNotes, loreSummary, milestones ou recentEvents e recebe ack FORBIDDEN ao emitir master:set_control_mode

Dado um cliente conectando em /session sem role ou sem sessionId/roomCode válido
Quando o handshake é processado pelo SessionGateway
Então o servidor emite session:error com código INVALID_HANDSHAKE (ou NOT_FOUND) e desconecta o socket

# Fluxo 4: Liberação de participante e encerramento com snapshot (feliz e falha)
Dado uma sessão ativa pertencente ao Mestre com participantes conectados
Quando o Mestre envia POST /api/sessions/:sessionId/close
Então o servidor salva snapshot em campaigns.snapshot_json, marca status "closed" e controlMode "LOCKED_NARRATION", registra SESSION_CLOSED, cancela timer de queda e emite session:closed às salas pública e do Mestre

Dado um participantId inexistente na sessão
Quando envia POST /api/sessions/:sessionId/participants/:participantId/release
Então a API responde 404 com código NOT_FOUND
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Ciclo de vida de sessão (`startSession`, `closeSession`, `roomCode`) 🟢 | Must | Ponto de entrada obrigatório de toda partida ao vivo; coberto por `master-api.test.ts`, `session-engine.test.ts` e `realtime-session.test.ts`. |
| Projeções `getPublicState` e `getMasterState` + broadcast Socket.IO (`/session`) 🟢 | Must | Núcleo da sincronização em tempo real e separação de visões do painel do Mestre e da mesa; coberto por `session-engine.test.ts` e `realtime-session.test.ts`. |
| Controle de turnos, permissões e auto-lock por queda do Mestre 🟢 | Must | Garante autoridade narrativa (RN-05/RN-07); coberto pelos testes de motor e tempo real. |
| Tabuleiro, colisão em 5 estágios, cena dinâmica e rolagem de dados no servidor 🟢 | Must | Execução efetiva da jogabilidade em tempo real; coberto em `session-engine.test.ts`. |
| Gestão de participantes (`joinParticipant`, `releaseParticipant`) 🟢 | Must | Essencial para vincular jogadores a personagens, embora atualmente usada via simulação na UI (`ACH-03`/`ACH-10`). |
| Rebroadcast em edição de personagem (`broadcastCampaignUpdate`) 🟢 | Should | Mantém tokens sincronizados quando o Mestre edita fichas durante uma sessão ativa. |
| Autenticação de `HOST_MASTER` no WS e filtro de dados ocultos (`ACH-01`/`ACH-02`/`ACH-15`) 🟢 | Must (evolução) | Ausente no legado; validado para evolução com autenticação explícita no handshake `HOST_MASTER`, remoção opcional de `sessionId` público e sanitização de elementos/`spawnPoints`/NPCs ocultos em `getPublicState()` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1], [questions.md#pergunta-2]). |
| Estado `paused` de sessão (`ACH-12`) 🟢 | Won't (remover) | Declarado nos tipos do legado sem uso; decidido remover `'paused'` dos contratos enquanto não houver máquina de estados formal ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e cobertura em `session-engine.test.ts`, `realtime-session.test.ts` e `master-api.test.ts`.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/sessions/session-engine.ts` | `SessionEngine` (ciclo de vida, participantes, modos, permissões, cenário, movimento, dados, `getPublicState`, `getMasterState`, auditoria) | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | `SessionGateway` (namespace `/session`, handshake, salas, handlers `master:*`/`player:*`, heartbeat/auto-lock, broadcasts, `cleanup`) | 🟢 |
| `apps/server/src/modules/sessions/session.routes.ts` | `createSessionRoutes`, `AddParticipantSchema` | 🟢 |
| `apps/server/src/app.ts` | Montagem de `SocketIOServer`, `SessionEngine`, `SessionGateway`, `createSessionRoutes`, `onCharacterChanged`, `close()` | 🟢 |
| `apps/server/src/config/env.ts` | `publicBaseUrl`, `masterHeartbeatTimeoutMs` | 🟢 |
| `packages/shared/src/schemas.ts` | `ControlModeSchema`, `DiceTypeSchema`, `MoveDirectionSchema`, `ConnectionStatusSchema`, `DICE_SIDES`, `DynamicOverridesSchema`, `Master*Schema`, `Player*Schema`, `PublicSessionState`, `MasterSessionState`, `PublicParticipant`, `SessionTokenView`, `DiceRollEvent`, `SessionEventRecord` | 🟢 |
| `packages/shared/src/tilesets.ts` | `TILESET_THEMES` (tiles sólidos) | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabelas `live_sessions`, `session_participants`, `session_events` e índices `idx_sessions_room_code`, `idx_events_session_created` | 🟢 |
| `apps/server/tests/session-engine.test.ts` | Teste unitário do motor (estados, colisões, dados, troca de cenário, isolamento de notas) | 🟢 |
| `apps/server/tests/realtime-session.test.ts` | Teste E2E Socket.IO (handshake, isolamento, `FORBIDDEN`, broadcast, auto-lock por timeout) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Teste E2E HTTP de início e encerramento de sessão (`master-api.test.ts:196-210`; não cobre rotas de participantes) | 🟢 |
