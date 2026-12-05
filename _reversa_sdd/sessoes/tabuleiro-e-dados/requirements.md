# Tabuleiro em Tempo Real, Cena Dinâmica e Dados

> Especificação de requisitos da sub-unit `sessoes/tabuleiro-e-dados` (caso de uso do módulo `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Controla a operação em tempo real do tabuleiro 2D e da rolagem autoritativa de dados durante uma sessão ao vivo: troca de cenário ativo com reposicionamento seguro de personagens, mutação dinâmica de atmosfera/elementos/NPCs, movimentação soberana de tokens pelo Mestre, movimentação validada em 5 estágios para jogadores com reconciliação de estado e sorteio criptográfico de dados no servidor. 🟢

## Responsabilidades

- Trocar o cenário 2D ativo da sessão e sincronizar `campaigns.current_scenario_id`, realocando personagens fora do novo grid nos `spawnPoints` e reiniciando `dynamic_overrides_json` (`changeScenario`). 🟢
- Aplicar alterações dinâmicas na cena ativa (visibilidade de elementos, atmosfera e lista de NPCs) e projetá-las na mesa em tempo real (`updateDynamicScene`). 🟢
- Permitir ao Mestre mover livremente tokens de personagens (`'character'`) e NPCs (`'npc'`) dentro dos limites do grid, com precedência sobre obstáculos, terreno sólido e ocupação (`moveTokenByMaster`). 🟢
- Validar no servidor cada passo ortogonal solicitado por um jogador (`player:move`) em 5 estágios (permissão/modo, limites do grid, obstáculo/tile sólido, ocupação por outro personagem e persistência/reconciliação) (`handlePlayerMove` + `SessionGateway`). 🟢
- Sortear resultados de dados (`D4`, `D6`, `D8`, `D10`, `D12`, `D20`) exclusivamente no servidor com `crypto.randomInt`, respeitando `can_roll_dice` e `requested_dice`, publicando `session:dice_rolled` e atualizando `lastDiceRoll` (`handlePlayerRollDice`). 🟢

## Regras de Negócio

- **Troca de cenário e realocação segura nos spawns (EC-04):** `changeScenario` exige que `scenarioId` pertença à campanha da sessão (`404 NOT_FOUND` caso contrário). Percorre `characters.listByCampaign` (ordenados por `name ASC`) e **somente** para personagens com coordenada fora do novo grid (`posX < 0 || posY < 0 || posX >= gridWidth || posY >= gridHeight`) escolhe um ponto de spawn em round-robin (`spawns[idx % spawns.length]`, com fallback `[{ x: 0, y: 0, label: 'Padrão' }]` quando `spawnPoints` está vazio), aplica clamp (`[0, gridWidth - 1]` e `[0, gridHeight - 1]`) e persiste via `characters.updatePosition`. Personagens já dentro do novo grid permanecem em suas coordenadas (`session-engine.ts:404-421`). 🟢
- **Reset de `dynamicOverrides` e sincronização da campanha na troca de cenário:** `changeScenario` reinicia `live_sessions.dynamic_overrides_json` com `elementVisibility` populado a partir de `scenario.layers.dynamicElements` (`el.id → el.visible`), `atmosphere = scenario.layers.atmosphere || 'default'` e `npcs = []`; atualiza `live_sessions.active_scenario_id` e `campaigns.current_scenario_id` (+ `updated_at`), registrando evento `SCENARIO_CHANGED` (`session-engine.ts:423-447`). 🟢
- **Semântica de merge da cena dinâmica (`updateDynamicScene`):** aceita `DynamicOverridesSchema` (`elementVisibility?`, `atmosphere?: 'default' | 'night' | 'fog' | 'tension'`, `npcs?: NpcToken[]`). Faz **merge raso** de `elementVisibility` (`{ ...current.elementVisibility, ...(delta.elementVisibility || {}) }`) e **substituição integral** de `atmosphere` (`delta.atmosphere ?? current.atmosphere`) e de `npcs` (`delta.npcs ?? current.npcs`), gravando evento `DYNAMIC_UPDATE` (`{ atmosphere, npcCount }`) (`session-engine.ts:450-472`, `schemas.ts:6,136-149`). 🟢
- **Sanitização de elementos ocultos e NPCs invisíveis na projeção pública (ACH-02 / ACH-15):** no estado atual do código legado, em `getPublicState`, o array `tokens` filtra NPCs com `visible: true`, porém `activeScenario` (incluindo `layers.dynamicElements` com `visible: false` e `spawnPoints`) e `dynamicOverrides.npcs` (incluindo NPCs com `visible: false`) são enviados sem sanitização à sala `:public` (`session-engine.ts:707-731`). **Decisão validada para evolução/reimplementação:** filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]). 🟢
- **Precedência do Mestre na movimentação de tokens (RN-07):** `moveTokenByMaster` aceita `tokenType: 'character' | 'npc'` (`MasterMoveTokenSchema`, `schemas.ts:167-172`), valida **apenas** limites do grid do cenário ativo quando existe (`0 <= x < gridWidth`, `0 <= y < gridHeight` → `400 OUT_OF_BOUNDS`), ignorando obstáculos, tiles sólidos e ocupação por outros tokens. Atualiza `characters` (`updatePosition`) ou muta o NPC correspondente em `dynamic_overrides_json` (`404 NOT_FOUND` se inexistente) e grava evento `MOVE` com `actorRole = 'HOST_MASTER'` (`session-engine.ts:474-507`). 🟢
- **Validação autoritativa do jogador em 5 estágios (`handlePlayerMove` + `SessionGateway`):** todo `player:move` exige socket `PLAYER` autenticado (`FORBIDDEN` caso contrário) e executa em sequência (`session-engine.ts:509-581`, `session.gateway.ts:229-247`): 🟢
  1. **Participante, permissão e modo:** rejeita participante inexistente (`NOT_FOUND`), rejeita `row.control_mode === 'LOCKED_NARRATION' || participant.can_move !== 1` (`ACTION_LOCKED`) e rejeita personagem inexistente (`NOT_FOUND`).
  2. **Limites do grid:** calcula destino ortogonal (`up: [0,-1]`, `down: [0,1]`, `left: [-1,0]`, `right: [1,0]`). Se há cenário ativo, rejeita fora de `[0, gridWidth - 1] × [0, gridHeight - 1]`; sem cenário ativo, rejeita apenas `nextX < 0 || nextY < 0` (`OUT_OF_BOUNDS`).
  3. **Obstáculos e terreno sólido:** se há cenário ativo, bloqueia se `scenario.layers.obstacles` contém `(nextX, nextY)` (`TILE_BLOCKED`); adicionalmente, **apenas** quando `scenario.mode === 'tilemap'`, consulta `tileId = scenario.layers.ground[nextY]?.[nextX]` em `TILESET_THEMES[scenario.tilesetTheme].tiles` e bloqueia se `tileDef?.solid === true` (`TILE_BLOCKED`). Em modo `image_grid`, `layers.ground` não é consultado.
  4. **Ocupação por outro personagem:** bloqueia se qualquer outro personagem da campanha (`c.id !== character.id`) ocupa `(nextX, nextY)` (`TILE_OCCUPIED`). **NPCs não bloqueiam** a movimentação de jogadores (`session-engine.ts:567-571`).
  5. **Persistência e reconciliação:** em sucesso, atualiza `characters.updatePosition`, grava evento `MOVE` (`actorRole = 'PLAYER'`), dispara `broadcastState` e responde `ack({ ok: true, state })`; em qualquer rejeição de negócio (`!result.ok`), o gateway responde `ack({ ok: false, error })` e reenvia `session:state` ao próprio socket para reconciliar estado otimista do cliente (`session.gateway.ts:237-241`).
- **Rolagem autoritativa de dados no servidor (`handlePlayerRollDice`):** exige socket `PLAYER` autenticado (`FORBIDDEN`), participante existente (`NOT_FOUND`), `participant.can_roll_dice === 1` (`ACTION_LOCKED` — sem verificar `control_mode`, permitindo rolagens autorizadas pelo Mestre durante `LOCKED_NARRATION`) e conformidade com `requested_dice` se definido (`INVALID_DICE`). Aceita exclusivamente `D4 | D6 | D8 | D10 | D12 | D20` (`DICE_SIDES`), sorteia `crypto.randomInt(1, sides + 1)`, armazena em `lastRollMap`, persiste evento `DICE_ROLL` em `session_events`, emite `session:dice_rolled` às salas `:public` e `:master` e dispara `broadcastState` (`session-engine.ts:583-628`, `session.gateway.ts:249-268`, `schemas.ts:8,12-19`). **Fronteira de escopo (evolução validada):** o campo próprio de rolador de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) com abas separadas `Mesa` e `Histórico` — posicionado na lateral da Sessão Ao Vivo do Mestre (`interface-web/painel-ao-vivo`, `QuickDiceRoller`) e previsto como aba própria na visão dos jogadores, usando `crypto.getRandomValues()` (fallback `Math.random()`), sem animação 3D pesada — é um componente isolado no cliente e **não** substitui nem altera a rolagem autoritativa server-side dos jogadores (`[Validado pelo stakeholder em 2026-12-04 — questions.md#observacao-1]`). 🟢
- **Limpeza automática de `requested_dice` após rolagem (ACH-11):** no estado atual do código legado, após uma rolagem bem-sucedida, `handlePlayerRollDice` **não** limpa `session_participants.requested_dice`, permitindo que o jogador repita a rolagem do mesmo dado indefinidamente até nova ação do Mestre (`session-engine.ts:599-627`). **Decisão validada para evolução/reimplementação:** após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]). 🟢
- **Mutações sem guarda de sessão `closed` (ACH-12):** no estado atual do código legado, `changeScenario`, `updateDynamicScene`, `moveTokenByMaster`, `handlePlayerMove` e `handlePlayerRollDice` não verificam `row.status === 'closed'` (`session-engine.ts:404-628`; embora `closeSession:649` grave `control_mode = 'LOCKED_NARRATION'` bloqueando `handlePlayerMove`, não zera `session_participants.can_roll_dice`). **Decisão validada para evolução/reimplementação:** bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'`, com `closeSession` zerando permissões ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]). 🟢
- **Validação de limites em `updateDynamicScene` e `moveTokenByMaster` sem cenário:** `updateDynamicScene` aceita coordenadas de NPCs fora do grid do cenário ativo (valida apenas `int >= 0` no Zod), e `moveTokenByMaster` sem `active_scenario_id` não aplica teto superior de coordenadas (`session-engine.ts:450-488`, `schemas.ts:140-141,170-171`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Trocar cenário ativo via `master:change_scenario`, realocando personagens fora do grid nos `spawnPoints` e reiniciando `dynamicOverrides` 🟢 | Must | Personagens fora do grid vão para `spawns[idx % len]` com clamp; `dynamic_overrides_json` é resetado; `campaigns.current_scenario_id` é atualizado; evento `SCENARIO_CHANGED` é gravado e estado é broadcastado. |
| RF-02 | Atualizar cena dinâmica via `master:update_dynamic_scene` (merge de `elementVisibility`, substituição de `atmosphere` e `npcs`) 🟢 | Must | `live_sessions.dynamic_overrides_json` preserva chaves não enviadas de `elementVisibility`, substitui `atmosphere`/`npcs` quando informados, grava `DYNAMIC_UPDATE` e faz broadcast. |
| RF-03 | Mover tokens de personagem ou NPC pelo Mestre via `master:move_token` ignorando colisões 🟢 | Must | Valida limites do cenário ativo (`OUT_OF_BOUNDS`), move `character` ou `npc` mesmo sobre obstáculo/outro token, grava `MOVE` (`HOST_MASTER`) e faz broadcast. |
| RF-04 | Processar movimento ortogonal do jogador via `player:move` com validação autoritativa em 5 estágios e reconciliação em falha 🟢 | Must | Rejeita com código exato (`ACTION_LOCKED`, `OUT_OF_BOUNDS`, `TILE_BLOCKED`, `TILE_OCCUPIED`) e reenvia `session:state` ao socket; em sucesso persiste posição, grava `MOVE` (`PLAYER`) e faz broadcast. |
| RF-05 | Processar rolagem de dados via `player:roll_dice` com sorteio criptográfico no servidor (`crypto.randomInt`) 🟢 | Must | Valida `can_roll_dice` e `requested_dice`, sorteia `1..DICE_SIDES[diceType]`, atualiza `lastDiceRoll`, grava `DICE_ROLL`, emite `session:dice_rolled` (`:public` e `:master`) e faz broadcast. |
| RF-06 | Projetar tokens visíveis (`characters` + `npcs` com `visible = true`) e `lastDiceRoll` em `PublicSessionState` 🟢 | Must | `tokens` lista todos os personagens da campanha e somente NPCs visíveis; `lastDiceRoll` reflete a última rolagem em memória. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Aleatoriedade criptograficamente segura no sorteio de dados via `crypto.randomInt(1, sides + 1)`, impedindo manipulação do resultado pelo cliente | `apps/server/src/modules/sessions/session-engine.ts:1,608-609` | 🟢 |
| Segurança | Autorização por papel no socket (`HOST_MASTER` para comandos de tabuleiro do Mestre; `PLAYER` com `participantId` autenticado por `playerToken` para `player:move` e `player:roll_dice`) e validação Zod em todos os payloads | `apps/server/src/modules/sessions/session.gateway.ts:161-170,203-268` | 🟢 |
| Integridade | Serialização natural de movimentações concorrentes por execução síncrona em `node:sqlite` (`DatabaseSync`) em processo único | `apps/server/src/modules/sessions/session-engine.ts:2,87,509-581` | 🟢 |
| Consistência | Reconciliação imediata de estado otimista do cliente jogador via reenvio de `session:state` ao próprio socket sempre que `handlePlayerMove` retorna `!result.ok` | `apps/server/src/modules/sessions/session.gateway.ts:237-241` | 🟢 |
| Observabilidade | Trilha de auditoria persistida em `session_events` para `SCENARIO_CHANGED`, `DYNAMIC_UPDATE`, `MOVE` e `DICE_ROLL` | `apps/server/src/modules/sessions/session-engine.ts:442,466,505,574,620` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Troca de cenário com realocação segura (feliz e falha)
Dado uma sessão ativa com personagem A em (7,7) e personagem B em (1,2) e um cenário alvo 6x6 com spawnPoint em (2,2) e 1 elemento dinâmico oculto
Quando o Mestre emite master:change_scenario com o scenarioId do cenário 6x6
Então A é reposicionado em (2,2), B permanece em (1,2), dynamicOverrides é resetado com npcs=[] e elementVisibility inicial do novo cenário, campaigns.current_scenario_id é atualizado e o evento SCENARIO_CHANGED é gravado

Dado uma sessão ativa
Quando o Mestre emite master:change_scenario com um scenarioId inexistente ou de outra campanha
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Cenário 2D não encontrado nesta campanha." } } e não altera o cenário ativo

# Fluxo 2: Atualização de cena dinâmica (feliz e falha)
Dado uma sessão ativa com elementVisibility { "door-1": false }, atmosphere "default" e 1 NPC
Quando o Mestre emite master:update_dynamic_scene com { elementVisibility: { "clue-2": true }, atmosphere: "fog" }
Então elementVisibility passa a conter { "door-1": false, "clue-2": true }, atmosphere muda para "fog", a lista de npcs é preservada e o evento DYNAMIC_UPDATE é gravado

Dado um cliente conectado como PLAYER ou TABLETOP_VIEW
Quando ele emite master:update_dynamic_scene
Então o servidor responde ack { ok: false, error: { code: "FORBIDDEN" } } sem modificar dynamic_overrides_json

# Fluxo 3: Movimentação de tokens pelo Mestre (feliz e falha)
Dado uma sessão ativa em cenário 8x8 com obstáculo em (2,1) e personagem B em (1,2)
Quando o Mestre emite master:move_token para personagem A com { tokenType: "character", x: 2, y: 1 }
Então A é movido para (2,1) ignorando o obstáculo, o evento MOVE (HOST_MASTER) é gravado e o estado é broadcastado

Dado uma sessão ativa em cenário 8x8
Quando o Mestre emite master:move_token com { x: 8, y: 1 }
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Coordenada fora dos limites do cenário ativo." } }

# Fluxo 4: Movimentação autoritativa do jogador em 5 estágios (feliz e falhas)
Dado uma sessão ativa em PLAYER_TURN para participante P1 (personagem A em (1,1)) em mapa tilemap 8x8 com obstáculo em (2,1), tile sólido em (0,1), personagem B em (1,2) e célula livre em (1,0)
Quando P1 emite player:move com { direction: "up" }
Então A move-se para (1,0), o evento MOVE (PLAYER) é gravado, todas as salas recebem broadcast e P1 recebe ack { ok: true, state }

Dado a mesma cena do cenário anterior
Quando P1 emite player:move com { direction: "right" } (obstáculo), { direction: "left" } (tile sólido) ou { direction: "down" } (ocupado por B)
Então o servidor rejeita com TILE_BLOCKED ou TILE_OCCUPIED, não altera a posição de A e reenvia session:state ao socket de P1 para reconciliação

Dado uma sessão em LOCKED_NARRATION
Quando P1 emite player:move com { direction: "up" }
Então o servidor rejeita com ACTION_LOCKED e reenvia session:state ao socket de P1

# Fluxo 5: Rolagem de dados no servidor (feliz e falhas)
Dado uma sessão ativa com participante P2 tendo canRollDice=true e requestedDice="D20"
Quando P2 emite player:roll_dice com { diceType: "D20" }
Então o servidor sorteia inteiro entre 1 e 20 via crypto.randomInt, atualiza lastDiceRoll, grava DICE_ROLL em session_events, emite session:dice_rolled às salas :public e :master, faz broadcastState e responde ack { ok: true, roll, state }

Dado a mesma configuração (requestedDice="D20")
Quando P2 emite player:roll_dice com { diceType: "D6" }
Então o servidor rejeita com ack { ok: false, error: { code: "INVALID_DICE" } } e não emite session:dice_rolled

Dado um participante com canRollDice=false
Quando ele emite player:roll_dice com { diceType: "D20" }
Então o servidor rejeita com ack { ok: false, error: { code: "ACTION_LOCKED" } }
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Movimentação autoritativa do jogador em 5 estágios (`handlePlayerMove`) 🟢 | Must | Núcleo de integridade tática do servidor autoritativo (ADR-004); coberto em `session-engine.test.ts`. |
| Rolagem criptográfica de dados no servidor (`handlePlayerRollDice`) 🟢 | Must | Regra central anti-trapaça (`crypto.randomInt`, `requested_dice`); coberto em `session-engine.test.ts`. |
| Troca de cenário com realocação segura (`changeScenario`, EC-04) 🟢 | Must | Fluxo essencial de progressão da campanha; coberto em `session-engine.test.ts`. |
| Movimentação livre de tokens pelo Mestre (`moveTokenByMaster`, RN-07) 🟢 | Must | Precedência narrativa obrigatória do Mestre sobre personagens e NPCs; coberto em `session-engine.test.ts`. |
| Cena dinâmica (`updateDynamicScene`: atmosfera, visibilidade e NPCs) 🟢 | Should | Enriquece a narrativa ao vivo sobre o cenário base; sem cobertura dedicada em testes automatizados no legado. |
| Sanitização de elementos/NPCs ocultos em `getPublicState` (`ACH-02`/`ACH-15`) 🟢 | Should (evolução) | Ausente no legado; validado para evolução filtrando `dynamicElements` ocultos, `spawnPoints` e `dynamicOverrides.npcs` invisíveis no servidor em `getPublicState()` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]). |
| Limpeza automática de `requested_dice` pós-rolagem (`ACH-11`) 🟢 | Should (evolução) | Ausente no legado; validado para evolução limpando `requested_dice` após rolagem bem-sucedida e revogando `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e presença de testes.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/sessions/session-engine.ts` | `changeScenario`, `updateDynamicScene`, `moveTokenByMaster`, `handlePlayerMove`, `handlePlayerRollDice`, `parseOverrides`, `getPublicState` (`tokens`, `lastDiceRoll`) | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | Handlers `master:change_scenario`, `master:update_dynamic_scene`, `master:move_token`, `player:move`, `player:roll_dice`, `safeMasterAction`, `broadcastState` | 🟢 |
| `packages/shared/src/schemas.ts` | `AtmosphereSchema`, `DiceTypeSchema`, `MoveDirectionSchema`, `DICE_SIDES`, `NpcTokenSchema`, `DynamicOverridesSchema`, `MasterChangeScenarioSchema`, `MasterMoveTokenSchema`, `PlayerMoveSchema`, `PlayerRollDiceSchema`, `DiceRollEvent`, `SessionTokenView` | 🟢 |
| `packages/shared/src/tilesets.ts` | `TILESET_THEMES` (`tavern`, `forest`, `dungeon`, `custom` e propriedade `solid` por tile) | 🟢 |
| `apps/server/src/modules/characters/character.repository.ts` | `listByCampaign`, `findById`, `updatePosition` | 🟢 |
| `apps/server/tests/session-engine.test.ts` | Testes de colisão (obstáculo, ocupação), movimento válido, `requestedDice` (`INVALID_DICE`), sorteio `D20`, `moveTokenByMaster` e `changeScenario` (EC-04) | 🟢 |
