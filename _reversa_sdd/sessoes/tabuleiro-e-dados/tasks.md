# Tabuleiro em Tempo Real, Cena Dinâmica e Dados, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a sub-unit `sessoes/tabuleiro-e-dados` a partir do legado (`apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos Zod e constantes (`AtmosphereSchema`, `DiceTypeSchema`, `MoveDirectionSchema`, `DICE_SIDES`, `NpcTokenSchema`, `DynamicOverridesSchema`, `MasterChangeScenarioSchema`, `MasterMoveTokenSchema`, `PlayerMoveSchema`, `PlayerRollDiceSchema`, `DiceRollEvent`, `SessionTokenView`, `TILESET_THEMES`) disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:6-19,136-180,272-311`, `packages/shared/src/tilesets.ts:27-76`)
- [ ] Tabelas SQLite `campaigns`, `scenarios_2d`, `characters`, `live_sessions`, `session_participants` e `session_events` criadas (`apps/server/src/db/migrations/001_initial_schema.sql:1-114`)
- [ ] `ScenarioRepository` (`findById`), `CharacterRepository` (`listByCampaign`, `findById`, `updatePosition`) e base do `SessionEngine`/`SessionGateway` (`requireSessionRow`, `recordEvent`, `getPublicState`, `safeMasterAction`, `broadcastState`) disponíveis

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar normalização de overrides (`parseOverrides`) e troca de cenário (`SessionEngine.changeScenario`) com realocação round-robin e clamp (EC-04)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:76-80,132-139,404-448`
  - Critério de pronto: valida pertencimento do cenário à campanha (`404 NOT_FOUND`); realoca apenas personagens fora de `[0, gridWidth - 1] × [0, gridHeight - 1]` usando `spawns[idx % spawns.length]` (fallback `(0,0)`) com clamp; reinicia `dynamic_overrides_json` (`elementVisibility` dos `dynamicElements`, `atmosphere` do cenário, `npcs: []`); atualiza `live_sessions` e `campaigns.current_scenario_id`; grava `SCENARIO_CHANGED`.
  - Confiança: 🟢

- [ ] T-02, Implementar atualização de cena dinâmica (`SessionEngine.updateDynamicScene`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:450-472`
  - Critério de pronto: faz merge raso em `elementVisibility`, substitui `atmosphere` e `npcs` apenas quando informados no delta, persiste `live_sessions.dynamic_overrides_json`, grava `DYNAMIC_UPDATE` (`{ atmosphere, npcCount }`) e retorna `PublicSessionState`.
  - Confiança: 🟢

- [ ] T-03, Implementar movimentação soberana de tokens pelo Mestre (`SessionEngine.moveTokenByMaster`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:474-507`
  - Critério de pronto: valida apenas limites do cenário ativo (`400 OUT_OF_BOUNDS`), ignora obstáculos/tiles sólidos/ocupação, move `character` via `characters.updatePosition` ou `npc` dentro de `dynamic_overrides_json` (`404 NOT_FOUND` se inexistente) e grava evento `MOVE` (`HOST_MASTER`).
  - Confiança: 🟢

- [ ] T-04, Implementar movimentação autoritativa de jogador em 5 estágios (`SessionEngine.handlePlayerMove`)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:509-581`
  - Critério de pronto: valida participante/personagem (`NOT_FOUND`), modo e permissão (`control_mode === 'LOCKED_NARRATION' || can_move !== 1` → `ACTION_LOCKED`), limites do grid (`OUT_OF_BOUNDS`), obstáculos explícitos e tiles sólidos em `mode === 'tilemap'` via `TILESET_THEMES` (`TILE_BLOCKED`), ocupação por outro personagem sem bloquear por NPC (`TILE_OCCUPIED`), persiste posição e grava `MOVE` (`PLAYER`).
  - Confiança: 🟢

- [ ] T-05, Implementar rolagem criptográfica de dados no servidor (`SessionEngine.handlePlayerRollDice`) e mapa volátil `lastRollMap`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:84,583-628,735`
  - Critério de pronto: valida participante (`NOT_FOUND`), `can_roll_dice === 1` (`ACTION_LOCKED`) e `requested_dice` (`INVALID_DICE`), sorteia com `crypto.randomInt(1, DICE_SIDES[diceType] + 1)`, atualiza `lastRollMap`, grava evento `DICE_ROLL` em `session_events` e retorna `{ ok: true, roll, state }`.
  - Confiança: 🟢

- [ ] T-06, Implementar projeção de `tokens` e `lastDiceRoll` em `SessionEngine.getPublicState`
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:696-736`
  - Critério de pronto: `tokens` reúne todos os `characters` da campanha (com `visible: true`) e os `overrides.npcs` filtrados por `npc.visible`, e `lastDiceRoll` devolve `lastRollMap.get(sessionId) ?? null`.
  - Confiança: 🟢

- [ ] T-07, Implementar handlers Socket.IO `master:change_scenario`, `master:update_dynamic_scene`, `master:move_token`, `player:move` (com reconciliação) e `player:roll_dice` (com broadcast `session:dice_rolled`) no `SessionGateway`
  - Origem no legado: `apps/server/src/modules/sessions/session.gateway.ts:203-222,229-268`
  - Critério de pronto: comandos `master:*` validados via `safeMasterAction` + Zod com `broadcastState`; `player:move` exige `PLAYER` autenticado (`FORBIDDEN`), reenvia `session:state` ao próprio socket quando `!result.ok` e faz `broadcastState` em sucesso; `player:roll_dice` emite `session:dice_rolled` às salas `:public` e `:master`, dispara `broadcastState` e devolve `{ ok: true, roll, state }` no ack.
  - Confiança: 🟢

- [ ] T-08, Evoluir segurança, integridade e regras conforme decisões validadas pelo stakeholder (não presentes no legado): sanitização de `dynamicElements` ocultos, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `getPublicState` (`ACH-02`/`ACH-15`), limpeza automática de `requested_dice` + revogação de `can_roll_dice` em `LOCKED_NARRATION` pós-rolagem (`ACH-11`), bloqueio uniforme de comandos em sessão `closed` com zeramento de permissões em `closeSession` (`ACH-12`), além de transação SQL em `changeScenario` (observação: rate limiting em `player:*`, `ACH-04`, permanece recomendação inferida)
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:404-628,649,707-731`, `apps/server/src/modules/sessions/session.gateway.ts:229-268`
  - Critério de pronto: comportamento de evolução implementado com testes de regressão cobrindo as decisões validadas em `questions.md#pergunta-2`, `#pergunta-8` e `#pergunta-9` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2], `#pergunta-8`, `#pergunta-9`).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste unitário de `handlePlayerMove`: rejeição por `ACTION_LOCKED` (em `LOCKED_NARRATION` e fora do turno), `OUT_OF_BOUNDS` (com e sem cenário), `TILE_BLOCKED` (obstáculo explícito e tile sólido em `tilemap`, além de não bloqueio de `ground` em `image_grid`), `TILE_OCCUPIED` (outro personagem bloqueia; NPC na mesma célula não bloqueia) e movimento válido com evento `MOVE` (`apps/server/tests/session-engine.test.ts:73-101`)
- [ ] TT-02, Teste unitário de `handlePlayerRollDice`: `ACTION_LOCKED` sem permissão, `INVALID_DICE` divergindo de `requested_dice`, sorteio dentro de `[1, DICE_SIDES[diceType]]` para `D4..D20`, permissão de rolagem em `LOCKED_NARRATION` com `canRollDice: true`, persistência de `DICE_ROLL` e atualização de `lastDiceRoll` (`apps/server/tests/session-engine.test.ts:78-80,102-110`)
- [ ] TT-03, Teste unitário de `changeScenario`: realocação round-robin com clamp apenas de personagens fora do grid (EC-04), fallback `(0,0)` sem `spawnPoints`, reset de `dynamic_overrides_json`, atualização de `campaigns.current_scenario_id`, auditoria `SCENARIO_CHANGED` e `404 NOT_FOUND` para cenário de outra campanha (`apps/server/tests/session-engine.test.ts:112-118`)
- [ ] TT-04, Teste unitário de `updateDynamicScene` e `moveTokenByMaster`: merge raso de `elementVisibility`, substituição de `atmosphere`/`npcs`, precedência do Mestre sobre obstáculos e ocupação para `character` e `npc`, `400 OUT_OF_BOUNDS` e `404 NOT_FOUND`
- [ ] TT-05, Teste E2E Socket.IO de `player:move` e `player:roll_dice`: `FORBIDDEN` para espectador sem `playerToken`, reconciliação enviando `session:state` ao socket em movimento rejeitado, broadcast `session:dice_rolled` em `:public` e `:master` e `VALIDATION_ERROR` para payloads inválidos
- [ ] TT-06, Teste E2E Socket.IO de `master:change_scenario`, `master:update_dynamic_scene` e `master:move_token`: autorização `HOST_MASTER` (`FORBIDDEN` para demais papéis), conversão de erro para `COMMAND_FAILED` e propagação simultânea de `session:state` e `session:master_state`

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Garantir colunas `active_scenario_id` e `dynamic_overrides_json` em `live_sessions`, `current_scenario_id` em `campaigns`, `pos_x`/`pos_y` em `characters` e tabela `session_events` com índice `idx_events_session_created` (`apps/server/src/db/migrations/001_initial_schema.sql:23,69-70,80-81,100-108,114`)

## Ordem Sugerida

1. **TM-01** (schema SQLite) + **T-01** (`parseOverrides` e `changeScenario`) e **T-02** (`updateDynamicScene`).
2. **T-03** (`moveTokenByMaster`), **T-04** (`handlePlayerMove`) e **T-05** (`handlePlayerRollDice`) — podem ser implementadas em paralelo sobre T-01/T-02.
3. **T-06** (projeção `tokens`/`lastDiceRoll` em `getPublicState`) + **T-07** (handlers no `SessionGateway`).
4. **TT-01..TT-06** — validação unitária e E2E de todos os fluxos felizes e de falha.
5. **T-08** — desbloqueada após validação humana das decisões em `_reversa_sdd/questions.md` (implementação de evolução sobre a paridade do legado).

## Lacunas Pendentes — Validadas pelo Stakeholder

> Nenhuma lacuna bloqueante pendente de decisão humana nesta unit — todas as lacunas anteriores foram validadas pelo stakeholder em 2026-12-04 (os comportamentos abaixo descrevem **decisões de evolução** ainda não implementadas no código legado):

- 🟢 **Sanitização de elementos ocultos e NPCs invisíveis (`ACH-02` / `ACH-15` / `Q-SESS-02`):** filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, omitir `spawnPoints` e filtrar `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- 🟢 **Limpeza automática de `requested_dice` pós-rolagem (`ACH-11` / `Q-SESS-06`):** após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente e revogar `can_roll_dice` quando em `LOCKED_NARRATION` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).
- 🟢 **Bloqueio de comandos de tabuleiro/dados em sessão `closed` (`ACH-12` / `Q-SESS-07`):** bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` e zerar permissões em `closeSession` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
- 🟡 **Rate limiting em `player:move` e `player:roll_dice` (`ACH-04` / `Q-SESS-09`):** recomendação inferida de evolução (não submetida como bloqueante na validação); definir política de throttling caso ocorra flood de `broadcastState` completo.
