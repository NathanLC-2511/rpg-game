# Contratos Compartilhados (`@rpg-game/shared`), Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `contratos-compartilhados` a partir do legado (`packages/shared/src/{index,schemas,tilesets}.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Workspace monorepo configurado com resolução do pacote `@rpg-game/shared` (`packages/shared/package.json:1-21`)
- [ ] Dependência `zod` (`^3.24.2`) e TypeScript (`tsconfig.base.json`) disponíveis (`packages/shared/package.json:18-20`, `packages/shared/tsconfig.json:1-11`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Configurar pacote ESM `@rpg-game/shared` com build TypeScript gerando `dist/index.js`, `dist/index.d.ts` e barrel `src/index.ts`
  - Origem no legado: `packages/shared/package.json:1-21`, `packages/shared/tsconfig.json:1-11`, `packages/shared/src/index.ts:1-2`
  - Critério de pronto: `npm run build` e `npm run typecheck` passam sem erros e `dist/index.{js,d.ts}` reexportam `./schemas.js` e `./tilesets.js`.
  - Confiança: 🟢

- [ ] T-02, Implementar os 8 enums Zod de domínio, seus tipos inferidos e o mapa `DICE_SIDES`
  - Origem no legado: `packages/shared/src/schemas.ts:1-19,182-189`
  - Critério de pronto: `CampaignStatusSchema`, `ScenarioModeSchema`, `TilesetThemeSchema`, `AtmosphereSchema`, `ControlModeSchema`, `DiceTypeSchema`, `MoveDirectionSchema`, `ConnectionStatusSchema`, respectivos tipos TS e `DICE_SIDES` (`D4=4..D20=20`) exportados com valores idênticos ao legado.
  - Confiança: 🟢

- [ ] T-03, Implementar schemas Zod de campanhas, snapshot, memória e marcos narrativos
  - Origem no legado: `packages/shared/src/schemas.ts:21-60`
  - Critério de pronto: `CreateCampaignSchema`, `UpdateCampaignSchema` (sem defaults), `SaveSnapshotSchema`, `UpdateMemorySchema`, `CreateMilestoneSchema`, `UpdateMilestoneSchema` (sem defaults) e `ReorderMilestonesSchema` replicam todos os limites de string, `.trim()` e mensagens em português.
  - Confiança: 🟢

- [ ] T-04, Implementar schemas Zod de cenários 2D e personagens
  - Origem no legado: `packages/shared/src/schemas.ts:62-134,190-192`
  - Critério de pronto: `GridObstacleSchema`, `DynamicElementSchema`, `SpawnPointSchema`, `ScenarioLayersSchema`, `CreateScenarioSchema`, `UpdateScenarioSchema`, `CharacterAttributesSchema`, `CreateCharacterSchema` e `UpdateCharacterSchema` exportados com todos os limites (`6..40 × 6..30`, `hp 0..999`, atributos `1..30`) e tipos `ScenarioLayers`, `SpawnPoint`, `CharacterAttributes`. Registrar decisão de correção de ACH-06 em T-08.
  - Confiança: 🟢

- [ ] T-05, Implementar schemas Zod de sessão ao vivo e comandos WebSocket (`master:*` e `player:*`)
  - Origem no legado: `packages/shared/src/schemas.ts:136-180,193-194`
  - Critério de pronto: `NpcTokenSchema`, `DynamicOverridesSchema`, `MasterSetControlModeSchema`, `MasterSetPermissionsSchema`, `MasterChangeScenarioSchema`, `MasterMoveTokenSchema`, `PlayerMoveSchema`, `PlayerRollDiceSchema` e tipos `NpcToken`, `DynamicOverrides` exportados e compatíveis com `SessionGateway`.
  - Confiança: 🟢

- [ ] T-06, Implementar todas as interfaces de domínio e DTOs (`Campaign` até `CampaignContextPayload`, incluindo `PublicSessionState` / `MasterSessionState`)
  - Origem no legado: `packages/shared/src/schemas.ts:196-376`
  - Critério de pronto: exportadas as 13 interfaces (`Campaign`, `StoryMilestone`, `CampaignMemory`, `Scenario2D`, `Character`, `PublicParticipant`, `DiceRollEvent`, `SessionTokenView`, `PublicSessionState`, `SessionEventRecord`, `MasterSessionState extends PublicSessionState`, `CampaignDetail extends Campaign`, `CampaignContextPayload`) com compatibilidade total de compilação em `apps/server` e `apps/web`.
  - Confiança: 🟢

- [ ] T-07, Implementar catálogos `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e função pura `createEmptyGroundGrid`
  - Origem no legado: `packages/shared/src/tilesets.ts:1-99`
  - Critério de pronto: os 4 temas (`tavern`, `forest`, `dungeon`, `custom`) preservam IDs, keys, cores e flags `solid` exatos; `SPRITE_CATALOG` contém os 5 heróis e 3 NPCs; `DYNAMIC_ELEMENT_ICONS` contém os 5 ícones `as const`; `createEmptyGroundGrid(w, h, fill = 0)` retorna matriz `h × w` com linhas independentes.
  - Confiança: 🟢

- [ ] T-08, Evoluir `UpdateScenarioSchema` e `UpdateCharacterSchema` (ACH-06 / DT-08) para `PATCH` parcial profundo em objetos aninhados (`layers` e `attributes`), preservando subcampos omitidos e removendo defaults sobrescritores (evolução sobre o legado)
  - Origem no legado: `packages/shared/src/schemas.ts:83-134`, `apps/server/src/modules/scenarios/scenario.repository.ts:169`, `apps/server/src/modules/characters/character.repository.ts:119-121`
  - Critério de pronto: `UpdateScenarioSchema.parse({ layers: { atmosphere: 'fog' } })` e `UpdateCharacterSchema.parse({ attributes: { hp: 10 } })` preservam subcampos omitidos sem injetar defaults que causem sobrescrita, e o objeto final completo é validado antes de persistir ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]).
  - Confiança: 🟢

- [ ] T-09, Evoluir contratos de sessão e contexto IA (evolução sobre o legado): remover `'paused'` dos contratos de status (`ACH-12`/`DT-16`), estreitar `PublicSessionState` (`ACH-01`/`ACH-02`/`ACH-15`) e atualizar `CampaignContextPayload` para Feature 002 (opt-in de `privateNotes`, orçamento/sumarização e `recentEvents`)
  - Origem no legado: `packages/shared/src/schemas.ts:292-311,340,344-376`, `_reversa_sdd/code-analysis.md:65,128,176-190`
  - Critério de pronto: `'paused'` removido enquanto não existir máquina de estados formal (`questions.md#pergunta-9`); `sessionId` removido de `PublicSessionState` caso desnecessário ao cliente público (`questions.md#pergunta-1`); projeção pública sem `dynamicElements` ocultos, `spawnPoints` e `dynamicOverrides.npcs` invisíveis (`questions.md#pergunta-2`); `CampaignContextPayload` evoluído com opt-in de `privateNotes`, orçamento de tokens/sumarização e `recentEvents` (`questions.md#pergunta-12`) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1], `#pergunta-2`, `#pergunta-9`, `#pergunta-12`).
  - Confiança: 🟢

## Tarefas de Teste

> **Observação:** no legado `packages/shared` possui **zero testes unitários** (DT-11). **Stack e meta validadas pelo stakeholder para evolução:** adotar **Vitest** para `packages/shared` (schemas, validações e tilesets) com cobertura mínima de **70%**, executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]). 🟢

- [ ] TT-01, Testes unitários (Vitest) de happy path e falha para enums, `DICE_SIDES` e schemas de campanha/memória/marcos (`CreateCampaignSchema`, `UpdateCampaignSchema`, `UpdateMemorySchema`, `CreateMilestoneSchema`, `ReorderMilestonesSchema`)
- [ ] TT-02, Testes unitários (Vitest) para schemas de cenário e personagem (`CreateScenarioSchema`, `CreateCharacterSchema`), cobrindo limites de grid (`6..40 × 6..30`), atributos (`hp 0..999`, `maxHp 1..999`, demais `1..30`) e regressão do comportamento de `PATCH` parcial profundo em `UpdateScenarioSchema` / `UpdateCharacterSchema` (ACH-06)
- [ ] TT-03, Testes unitários (Vitest) para todos os schemas de comandos Socket.IO (`MasterSetControlModeSchema`, `MasterSetPermissionsSchema`, `MasterChangeScenarioSchema`, `MasterMoveTokenSchema`, `DynamicOverridesSchema`, `PlayerMoveSchema`, `PlayerRollDiceSchema`), validando rejeição de enums/coordenadas inválidos
- [ ] TT-04, Testes unitários (Vitest) para `TILESET_THEMES` (4 temas, integridade de IDs e flags `solid`), `SPRITE_CATALOG` (5 `character` + 3 `npc`), `DYNAMIC_ELEMENT_ICONS` (5 ícones) e `createEmptyGroundGrid` (dimensões `h × w`, `fillTileId` padrão e customizado, independência de referência entre linhas), garantindo cobertura mínima ≥ 70% em `packages/shared`

## Ordem Sugerida

1. **T-01** (estrutura ESM/TS do pacote) — pré-requisito de compilação.
2. **T-02** (enums e `DICE_SIDES`) e **T-07** (`tilesets.ts`) — podem ser feitas em paralelo; não dependem dos schemas de objeto.
3. **T-03**, **T-04** e **T-05** (schemas Zod de entidades e eventos WS) — dependem dos enums de **T-02**.
4. **T-06** (interfaces de domínio/DTO) — depende dos tipos inferidos de **T-02..T-05**.
5. **TT-01..TT-04** — cria a rede de segurança unitária em Vitest (≥ 70% de cobertura) ausente no legado (DT-11; `questions.md#pergunta-19`).
6. **T-08** e **T-09** — desbloqueadas após validação humana das decisões em `_reversa_sdd/questions.md` (implementação de evolução sobre a paridade do legado).

## Lacunas Pendentes — Validadas pelo Stakeholder

> Nenhuma lacuna pendente de decisão humana nesta unit — todas as lacunas anteriores foram validadas pelo stakeholder em 2026-12-04 (os comportamentos abaixo descrevem **decisões de evolução** ainda não implementadas no código legado):

- 🟢 **Reaplicação de defaults em objetos aninhados de `UpdateScenarioSchema` e `UpdateCharacterSchema` (ACH-06 / DT-08):** implementar `PATCH` parcial profundo em `attributes` e `layers`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]).
- 🟢 **Status `'paused'` morto (ACH-12 / DT-16):** remover `'paused'` dos contratos enquanto não existir funcionalidade definida com máquina de estados explícita ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
- 🟢 **Privacidade e escopo de `CampaignContextPayload` na Feature 002:** exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão), e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- 🟢 **Escopo de `PublicSessionState` (ACH-01, ACH-02, ACH-15):** remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]) e filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- 🟢 **Stack de testes unitários e meta de cobertura (DT-11):** adotar Vitest em `packages/shared` com cobertura mínima de 70%, executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]).
