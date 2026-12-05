# Tabuleiro em Tempo Real, Cena Dinâmica e Dados, Design Técnico

> Especificação de design técnico da sub-unit `sessoes/tabuleiro-e-dados` (recorte de `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Eventos e Comandos Socket.IO (`/session`) 🟢

| Direção | Evento | Papel exigido | Payload de entrada | Saída / Efeito |
|---------|--------|---------------|--------------------|----------------|
| C → S | `master:change_scenario` | `HOST_MASTER` | `MasterChangeScenarioSchema` (`{ scenarioId }`) | Ack `{ ok, state \| error }` + `broadcastState` (`session.gateway.ts:203-208`) |
| C → S | `master:update_dynamic_scene` | `HOST_MASTER` | `DynamicOverridesSchema` (`{ elementVisibility?, atmosphere?, npcs? }`) | Ack `{ ok, state \| error }` + `broadcastState` (`session.gateway.ts:210-215`) |
| C → S | `master:move_token` | `HOST_MASTER` | `MasterMoveTokenSchema` (`{ tokenId, tokenType: 'character' \| 'npc', x, y }`) | Ack `{ ok, state \| error }` + `broadcastState` (`session.gateway.ts:217-222`) |
| C → S | `player:move` | `PLAYER` (autenticado) | `PlayerMoveSchema` (`{ direction: 'up' \| 'down' \| 'left' \| 'right' }`) | Ack `{ ok, state \| error }`; em sucesso `broadcastState`, em erro de negócio reenvia `session:state` ao próprio socket (`session.gateway.ts:229-247`) |
| C → S | `player:roll_dice` | `PLAYER` (autenticado) | `PlayerRollDiceSchema` (`{ diceType: 'D4' \| 'D6' \| 'D8' \| 'D10' \| 'D12' \| 'D20' }`) | Ack `{ ok, roll?, state? \| error }`; em sucesso emite `session:dice_rolled` (`:public` e `:master`) + `broadcastState` (`session.gateway.ts:249-268`) |
| S → C | `session:dice_rolled` | `:public` e `:master` | — | `DiceRollEvent` (`{ id, characterId, characterName, diceType, result, timestamp }`) (`session.gateway.ts:261-262`) |
| S → C | `session:state` / `session:master_state` | `:public` / `:master` | — | Snapshot completo atualizado (`activeScenario`, `dynamicOverrides`, `tokens`, `lastDiceRoll`) (`session.gateway.ts:38-47,239`) |

### Classes e Funções (`session-engine.ts`, `session.gateway.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `SessionEngine.parseOverrides` | `(raw: string)` | `NormalizedDynamicOverrides` | Faz `JSON.parse(raw \|\| '{}')` com defaults `{ elementVisibility: {}, atmosphere: 'default', npcs: [] }` (`session-engine.ts:132-139`). |
| `SessionEngine.changeScenario` | `(sessionId: string, scenarioId: string)` | `PublicSessionState` | Realoca personagens fora do grid nos spawns (EC-04), reseta `dynamic_overrides_json`, atualiza `live_sessions` e `campaigns.current_scenario_id`, grava `SCENARIO_CHANGED` (`session-engine.ts:404-448`). |
| `SessionEngine.updateDynamicScene` | `(sessionId: string, delta: DynamicOverrides)` | `PublicSessionState` | Mescla `elementVisibility`, substitui `atmosphere`/`npcs` se definidos e grava `DYNAMIC_UPDATE` (`session-engine.ts:450-472`). |
| `SessionEngine.moveTokenByMaster` | `(sessionId: string, tokenId: string, tokenType: 'character' \| 'npc', x: number, y: number)` | `PublicSessionState` | Valida apenas limites do cenário ativo; atualiza `characters` ou `dynamic_overrides_json.npcs` e grava `MOVE` (`session-engine.ts:474-507`). |
| `SessionEngine.handlePlayerMove` | `(sessionId: string, participantId: string, direction: MoveDirection)` | `{ ok: boolean; code?: string; message?: string; state?: PublicSessionState }` | Executa validação em 5 estágios; retorna objeto de resultado sem lançar `HttpError` de negócio (`session-engine.ts:509-581`). |
| `SessionEngine.handlePlayerRollDice` | `(sessionId: string, participantId: string, diceType: DiceType)` | `{ ok: boolean; code?: string; message?: string; roll?: DiceRollEvent; state?: PublicSessionState }` | Valida permissão e `requested_dice`, sorteia com `crypto.randomInt(1, DICE_SIDES[diceType] + 1)`, atualiza `lastRollMap` e grava `DICE_ROLL` (`session-engine.ts:583-628`). |
| `SessionEngine.getPublicState` | `(sessionId: string)` | `PublicSessionState` | Monta `tokens` (todos personagens + NPCs `visible: true`) e anexa `activeScenario`, `dynamicOverrides` e `lastDiceRoll` (`session-engine.ts:668-737`). |

## Fluxo Principal

### 1. Troca de cenário (`master:change_scenario`) 🟢
1. `SessionGateway` valida papel `HOST_MASTER` via `safeMasterAction` e payload via `MasterChangeScenarioSchema` (`session.gateway.ts:203-208`).
2. `SessionEngine.changeScenario` busca sessão (`requireSessionRow`) e valida `scenarios.findById(scenarioId, row.campaign_id)` (`404 NOT_FOUND` se ausente) (`session-engine.ts:405-409`).
3. Carrega `chars = characters.listByCampaign(row.campaign_id)` e define `spawns = scenario.spawnPoints.length > 0 ? scenario.spawnPoints : [{ x: 0, y: 0, label: 'Padrão' }]` (`session-engine.ts:412-413`).
4. Para cada personagem fora do grid (`posX >= gridWidth || posY >= gridHeight || posX < 0 || posY < 0`), seleciona `sp = spawns[idx % spawns.length]`, aplica clamp `Math.min(Math.max(coord, 0), dim - 1)` e persiste `characters.updatePosition(char.id, safeX, safeY)` (`session-engine.ts:414-421`).
5. Reconstrói `initialVisibility` a partir de `scenario.layers.dynamicElements` (`el.id → el.visible`) e monta `nextOverrides = { elementVisibility: initialVisibility, atmosphere: scenario.layers.atmosphere || 'default', npcs: [] }` (`session-engine.ts:423-432`).
6. Persiste `live_sessions` (`active_scenario_id`, `dynamic_overrides_json`), atualiza `campaigns` (`current_scenario_id`, `updated_at`), grava evento `SCENARIO_CHANGED` (`{ scenarioId, scenarioName }`) e devolve `getPublicState` para `broadcastState` (`session-engine.ts:434-447`).

### 2. Atualização de cena dinâmica (`master:update_dynamic_scene`) 🟢
1. `SessionGateway` valida `HOST_MASTER` e `DynamicOverridesSchema` (`session.gateway.ts:210-215`).
2. `SessionEngine.updateDynamicScene` lê `current = parseOverrides(row.dynamic_overrides_json)` e constrói `merged`:
   - `elementVisibility`: `{ ...current.elementVisibility, ...(delta.elementVisibility || {}) }` (merge raso).
   - `atmosphere`: `delta.atmosphere ?? current.atmosphere` (substituição).
   - `npcs`: `delta.npcs ?? current.npcs` (substituição completa do array).
3. Atualiza `live_sessions.dynamic_overrides_json`, grava evento `DYNAMIC_UPDATE` (`{ atmosphere, npcCount }`) e retorna `getPublicState` para `broadcastState` (`session-engine.ts:450-472`).

### 3. Movimentação soberana pelo Mestre (`master:move_token`) 🟢
1. `SessionGateway` valida `HOST_MASTER` e `MasterMoveTokenSchema` (`schemas.ts:167-172`, `session.gateway.ts:217-222`).
2. `SessionEngine.moveTokenByMaster` carrega sessão e cenário ativo (se houver); se `scenario` existir e `(x < 0 || y < 0 || x >= scenario.gridWidth || y >= scenario.gridHeight)`, lança `HttpError(400, 'OUT_OF_BOUNDS')` (`session-engine.ts:481-488`).
3. Não consulta obstáculos, terreno sólido nem ocupação:
   - Se `tokenType === 'character'`: valida `characters.findById(tokenId, row.campaign_id)` (`404 NOT_FOUND`) e executa `characters.updatePosition(tokenId, x, y)`.
   - Se `tokenType === 'npc'`: faz `parseOverrides`, busca `npc` por `id` (`404 NOT_FOUND`), atualiza `npc.x` e `npc.y` e salva `live_sessions.dynamic_overrides_json`.
4. Registra evento `MOVE` (`actorRole: 'HOST_MASTER'`, `{ tokenId, tokenType, x, y }`) e retorna `getPublicState` para `broadcastState` (`session-engine.ts:490-507`).

### 4. Movimentação autoritativa do jogador (`player:move`) 🟢
1. `SessionGateway` exige `role === 'PLAYER' && participantId != null` (`FORBIDDEN`) e valida `PlayerMoveSchema` (`direction: 'up' | 'down' | 'left' | 'right'`) (`session.gateway.ts:229-236`).
2. `SessionEngine.handlePlayerMove` executa 5 estágios (`session-engine.ts:514-580`):
   - **Estágio 1 (Permissão/Modo):** busca `session_participants` (`NOT_FOUND`); checa `row.control_mode === 'LOCKED_NARRATION' || participant.can_move !== 1` (`ACTION_LOCKED`); busca `character` (`NOT_FOUND`).
   - **Estágio 2 (Limites do grid):** calcula `(nextX, nextY)` via `deltaMap[direction]`; se há cenário ativo, rejeita fora de `[0, gridWidth - 1] × [0, gridHeight - 1]`; sem cenário ativo, rejeita apenas `nextX < 0 || nextY < 0` (`OUT_OF_BOUNDS`).
   - **Estágio 3 (Obstáculos e Tile Sólido):** com cenário ativo, checa `scenario.layers.obstacles.some(o => o.x === nextX && o.y === nextY)` (`TILE_BLOCKED`). Se `scenario.mode === 'tilemap'`, lê `tileId = scenario.layers.ground[nextY]?.[nextX]`, busca em `TILESET_THEMES[scenario.tilesetTheme]?.tiles` e rejeita se `tileDef?.solid` (`TILE_BLOCKED`).
   - **Estágio 4 (Ocupação):** lista `characters.listByCampaign(row.campaign_id)` e rejeita se outro personagem (`c.id !== character.id`) ocupa `(nextX, nextY)` (`TILE_OCCUPIED`). NPCs em `dynamicOverrides.npcs` não são consultados.
   - **Estágio 5 (Persistência e Auditoria):** chama `characters.updatePosition(character.id, nextX, nextY)` e grava evento `MOVE` (`actorRole: 'PLAYER'`, `actorId: participantId`, `{ characterId, x: nextX, y: nextY }`), retornando `{ ok: true, state }`.
3. No `SessionGateway`, em caso de sucesso executa `broadcastState(sessionId)` e `ack({ ok: true, state })`; em caso de `!result.ok`, responde `ack({ ok: false, error })` e reenvia `socket.emit('session:state', engine.getPublicState(sessionId))` ao socket solicitante (`session.gateway.ts:237-243`).

### 5. Rolagem criptográfica de dados (`player:roll_dice`) 🟢
1. `SessionGateway` exige `role === 'PLAYER' && participantId != null` (`FORBIDDEN`) e valida `PlayerRollDiceSchema` (`session.gateway.ts:249-256`).
2. `SessionEngine.handlePlayerRollDice` (`session-engine.ts:588-628`):
   - Busca participante (`NOT_FOUND`), valida `participant.can_roll_dice === 1` (`ACTION_LOCKED`) e valida `!(participant.requested_dice && participant.requested_dice !== diceType)` (`INVALID_DICE`).
   - Obtém `sides = DICE_SIDES[diceType]` e sorteia `result = crypto.randomInt(1, sides + 1)`.
   - Monta `DiceRollEvent` (`id: randomUUID()`, `characterId`, `characterName: character?.name || participant.player_name`, `diceType`, `result`, `timestamp: ISO-8601`).
   - Atualiza `lastRollMap.set(sessionId, roll)` e grava evento `DICE_ROLL` em `session_events` (`actorRole: 'PLAYER'`, `actorId: participantId`).
3. No `SessionGateway`, em sucesso emite `session:dice_rolled` para `:public` **e** `:master`, dispara `broadcastState(sessionId)` e responde `ack({ ok: true, roll, state })` (`session.gateway.ts:261-264`).

## Fluxos Alternativos

- **Erro Zod em `player:move` ou `player:roll_dice`:** capturado no `catch` do handler, responde `ack({ ok: false, error: { code: 'VALIDATION_ERROR', message } })` sem reenviar `session:state` (`session.gateway.ts:244-246,265-267`). 🟢
- **Erro em `master:change_scenario`, `master:update_dynamic_scene` ou `master:move_token`:** `safeMasterAction` converte tanto `ZodError` quanto `HttpError` (`400 OUT_OF_BOUNDS`, `404 NOT_FOUND`) para `ack({ ok: false, error: { code: 'COMMAND_FAILED', message } })` sem broadcast (`session.gateway.ts:178-186`). 🟢
- **Sessão sem cenário ativo (`active_scenario_id === null`):** `moveTokenByMaster` aceita qualquer `(x >= 0, y >= 0)` sem checagem de teto; `handlePlayerMove` bloqueia apenas coordenadas negativas (`nextX < 0 || nextY < 0`) e ainda valida ocupação por outros personagens (`session-engine.ts:482-488,531-571`). 🟢
- **Cenário em modo `image_grid`:** `handlePlayerMove` checa limites, `layers.obstacles` e ocupação por personagens, mas pula a checagem de `layers.ground` / `TILESET_THEMES` (`session-engine.ts:555-562`). 🟢
- **Rejeição em `player:roll_dice`:** ao contrário de `player:move`, `!result.ok` apenas responde no ack e **não** reenvia `session:state` ao socket (`session.gateway.ts:257-260`). 🟢
- **Personagem removido antes da rolagem:** `handlePlayerRollDice` faz fallback de `characterName` para `participant.player_name` em vez de retornar `NOT_FOUND` (`session-engine.ts:607,613`). 🟢

## Dependências

- **`node:crypto`** — `crypto.randomInt(1, sides + 1)` para rolagem justa e `crypto.randomUUID()` para IDs de `DiceRollEvent` e `session_events` (`session-engine.ts:1,148,609,611`). 🟢
- **`node:sqlite` (`DatabaseSync`)** — leitura/escrita síncrona em `live_sessions`, `campaigns`, `session_participants` e `session_events` (`session-engine.ts:2`). 🟢
- **`ScenarioRepository` (`findById`)** — busca cenário ativo ou alvo pertencente à campanha (`session-engine.ts:21,406,483,532,672`). 🟢
- **`CharacterRepository` (`listByCampaign`, `findById`, `updatePosition`)** — fonte da verdade das coordenadas `(posX, posY)` de personagens (`session-engine.ts:22,412,419,491,493,526,567,573,607`). 🟢
- **`@rpg-game/shared`** — `DICE_SIDES`, `TILESET_THEMES`, `DynamicOverridesSchema`, `MasterChangeScenarioSchema`, `MasterMoveTokenSchema`, `PlayerMoveSchema`, `PlayerRollDiceSchema` (`packages/shared/src/schemas.ts:6-19,136-180`, `packages/shared/src/tilesets.ts:27-76`). 🟢
- **`socket.io` (`Namespace`, `Socket`)** — recebimento de comandos, acks, reconciliação pontual e emissão de `session:dice_rolled` / `session:state` / `session:master_state` (`session.gateway.ts:1,203-268`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Posição de personagens persistida diretamente em `characters.(pos_x, pos_y)`, enquanto posição/visibilidade de NPCs e overrides de cena vivem em `live_sessions.dynamic_overrides_json` | `apps/server/src/modules/sessions/session-engine.ts:419,453-464,493-503` | 🟢 |
| Retorno estruturado `{ ok, code, message }` para ações de jogador (`handlePlayerMove`, `handlePlayerRollDice`) vs. exceções `HttpError` para comandos do Mestre (`changeScenario`, `moveTokenByMaster`) | `apps/server/src/modules/sessions/session-engine.ts:408,487,513,587` | 🟢 |
| Checagem de terreno sólido via `TILESET_THEMES` aplicada exclusivamente ao modo `tilemap`, preservando `image_grid` dependente apenas de `layers.obstacles` | `apps/server/src/modules/sessions/session-engine.ts:550-562`, `packages/shared/src/tilesets.ts:27-76` | 🟢 |
| NPCs não ocupam célula bloqueante para movimentação de jogadores (apenas `characters` da campanha são checados em `TILE_OCCUPIED`) | `apps/server/src/modules/sessions/session-engine.ts:567-571` | 🟢 |
| Última rolagem (`lastRollMap`) mantida apenas em memória volátil e propagada tanto via evento pontual `session:dice_rolled` quanto via campo `PublicSessionState.lastDiceRoll` | `apps/server/src/modules/sessions/session-engine.ts:84,619,735`, `apps/server/src/modules/sessions/session.gateway.ts:261-263` | 🟢 |
| Reconciliação no erro de `player:move` reenviando `PublicSessionState` completo ao socket do jogador (em vez de delta/coordenada) | `apps/server/src/modules/sessions/session.gateway.ts:238-240` | 🟢 |
| Múltiplas atualizações em `changeScenario` (`characters`, `live_sessions`, `campaigns`, `session_events`) executadas sem bloco `BEGIN/COMMIT` explícito | `apps/server/src/modules/sessions/session-engine.ts:404-448` | 🟢 |

## Estado Interno

### Persistido em SQLite 🟢
- **`live_sessions.active_scenario_id`** e **`live_sessions.dynamic_overrides_json`** (JSON `{ elementVisibility, atmosphere, npcs }`).
- **`campaigns.current_scenario_id`** e **`campaigns.updated_at`** (sincronizados por `changeScenario`).
- **`characters.pos_x`**, **`characters.pos_y`** e **`characters.updated_at`** (atualizados por `changeScenario`, `moveTokenByMaster` e `handlePlayerMove`).
- **`session_events`** (histórico de `SCENARIO_CHANGED`, `DYNAMIC_UPDATE`, `MOVE`, `DICE_ROLL`).

### Volátil em memória 🟢
- **`SessionEngine.lastRollMap: Map<string, DiceRollEvent>`** (`session-engine.ts:84`) — retém apenas a última rolagem de cada sessão; retorna `null` após restart (`:735`). Não é removido em `closeSession` (`session-engine.ts:630-656`) 🟢.

## Observabilidade

- **Auditoria persistida em `session_events`:** 🟢
  - `SCENARIO_CHANGED` (`actorRole: 'HOST_MASTER'`) — `{ scenarioId, scenarioName }` (`session-engine.ts:442-445`).
  - `DYNAMIC_UPDATE` (`actorRole: 'HOST_MASTER'`) — `{ atmosphere, npcCount }` (`session-engine.ts:466-469`).
  - `MOVE` (`actorRole: 'HOST_MASTER'`) — `{ tokenId, tokenType, x, y }` (`session-engine.ts:505`).
  - `MOVE` (`actorRole: 'PLAYER'`, `actorId: participantId`) — `{ characterId, x, y }` (`session-engine.ts:574-578`).
  - `DICE_ROLL` (`actorRole: 'PLAYER'`, `actorId: participantId`) — `{ characterId, characterName, diceType, result }` (`session-engine.ts:620-625`).
- **Lacunas:** nenhum comando de tabuleiro ou dado emite `logger.info`/`logger.warn`; rejeições de movimento/dado e erros de validação Zod em WebSocket não são logados nem auditados (`session-engine.ts:404-628`, `session.gateway.ts:203-268`). 🟢

## Riscos e Lacunas

- 🟢 **Vazamento de elementos ocultos e NPCs invisíveis em `getPublicState` (`ACH-02` / `ACH-15` / `Q-SESS-02`):** no código legado, `activeScenario.layers.dynamicElements` (inclusive `visible: false`), `activeScenario.spawnPoints` e `dynamicOverrides.npcs` (inclusive `visible: false`) são enviados sem filtragem para a sala `:public` (`session-engine.ts:707-731`). **Decisão validada para evolução:** filtrar no servidor todos os `dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- 🟢 **Não limpeza automática de `requested_dice` após rolagem (`ACH-11` / `Q-SESS-06`):** no código legado, `handlePlayerRollDice` valida `requested_dice` mas mantém o valor no banco após a rolagem bem-sucedida (`session-engine.ts:599-627`). **Decisão validada para evolução:** limpar `requested_dice` automaticamente após rolagem bem-sucedida e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).
- 🟢 **Ausência de bloqueio em sessão `closed` (`ACH-12` / `Q-SESS-07`):** no código legado, `changeScenario`, `updateDynamicScene`, `moveTokenByMaster`, `handlePlayerMove` e `handlePlayerRollDice` não rejeitam sessões com `status === 'closed'` (`session-engine.ts:404-628`, e `closeSession:649` não zera `can_roll_dice`). **Decisão validada para evolução:** bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'`, com `closeSession` zerando permissões ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
- 🟡 **Ausência de rate limit em `player:move` e `player:roll_dice` (`ACH-04` / `Q-SESS-09`):** cada comando aciona `broadcastState` completo (`activeScenario.layers.ground` + 25 eventos para o Mestre) sem throttling (`session.gateway.ts:229-268`).
- 🟢 **Atomicidade parcial em `changeScenario`:** realocação de personagens, atualização de `live_sessions` e atualização de `campaigns` ocorrem fora de uma transação SQL única (`session-engine.ts:404-448`).
- 🟢 **Coordenadas não limitadas em `updateDynamicScene` e `moveTokenByMaster` sem cenário:** NPCs podem ser inseridos via `updateDynamicScene` fora das dimensões `(gridWidth, gridHeight)` do cenário ativo (`session-engine.ts:450-488`, `schemas.ts:140-141,170-171`), e `lastRollMap` nunca é limpo em `closeSession` (`session-engine.ts:630-656`).
