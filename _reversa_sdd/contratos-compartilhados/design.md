# Contratos Compartilhados (`@rpg-game/shared`), Design Técnico

> Especificação de design técnico da unit de módulo `contratos-compartilhados` (`packages/shared/src/{index,schemas,tilesets}.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Ponto de Entrada (`packages/shared/src/index.ts:1-2` e `package.json:5-13`) 🟢

- Exporta `export * from './schemas.js'` e `export * from './tilesets.js'`.
- Package ESM (`"type": "module"`) com `exports["."]` apontando para `./dist/index.js` e tipos em `./dist/index.d.ts`.

### Enums Zod e Constantes de Domínio (`packages/shared/src/schemas.ts:3-19`) 🟢

| Símbolo | Tipo / Valores | Tipo TS exportado | Linha |
|---------|----------------|-------------------|-------|
| `CampaignStatusSchema` | `'active' \| 'archived'` | `CampaignStatus` | `schemas.ts:3,182` |
| `ScenarioModeSchema` | `'tilemap' \| 'image_grid'` | `ScenarioMode` | `schemas.ts:4,183` |
| `TilesetThemeSchema` | `'tavern' \| 'forest' \| 'dungeon' \| 'custom'` | `TilesetTheme` | `schemas.ts:5,184` |
| `AtmosphereSchema` | `'default' \| 'night' \| 'fog' \| 'tension'` | `Atmosphere` | `schemas.ts:6,185` |
| `ControlModeSchema` | `'LOCKED_NARRATION' \| 'PLAYER_TURN' \| 'FREE_EXPLORATION'` | `ControlMode` | `schemas.ts:7,186` |
| `DiceTypeSchema` | `'D4' \| 'D6' \| 'D8' \| 'D10' \| 'D12' \| 'D20'` | `DiceType` | `schemas.ts:8,187` |
| `MoveDirectionSchema` | `'up' \| 'down' \| 'left' \| 'right'` | `MoveDirection` | `schemas.ts:9,188` |
| `ConnectionStatusSchema` | `'online' \| 'disconnected'` | `ConnectionStatus` | `schemas.ts:10,189` |
| `DICE_SIDES` | `{ D4: 4, D6: 6, D8: 8, D10: 10, D12: 12, D20: 20 }` | `Record<DiceType, number>` | `schemas.ts:12-19` |
| *(SessionStatus — inline)* | `'active' \| 'paused' \| 'closed'` (sem schema nem `export type`) | inline em `PublicSessionState.status` e `CampaignDetail.activeSession.status` | `schemas.ts:298,340` |

### Schemas Zod de Validação (`packages/shared/src/schemas.ts:21-180`) 🟢

| Schema | Campos principais / Regras | Consumidor principal | Linha |
|--------|---------------------------|----------------------|-------|
| `CreateCampaignSchema` | `title` (trim 3..100), `theme` (trim 2..60), `summary` (trim ≤2000, def `''`), `basicRules` (trim ≤4000, def `''`) | `POST /api/campaigns` | `schemas.ts:21-26` |
| `UpdateCampaignSchema` | `title?`, `theme?`, `summary?`, `basicRules?`, `status?`, `currentScenarioId?` (nullable) — **sem defaults** | `PATCH /api/campaigns/:id` | `schemas.ts:28-35` |
| `SaveSnapshotSchema` | `currentScenarioId?: string \| null`, `sessionNotes?: string` (≤4000) | `POST /api/campaigns/:id/snapshot` | `schemas.ts:37-40` |
| `UpdateMemorySchema` | `loreSummary` (≤20000), `privateNotes` (≤20000) | `PUT /api/campaigns/:id/memory` | `schemas.ts:42-45` |
| `CreateMilestoneSchema` | `title` (trim 2..120), `description` (trim ≤1000, def `''`) | `POST /api/campaigns/:id/milestones` | `schemas.ts:47-50` |
| `UpdateMilestoneSchema` | `title?`, `description?`, `isCompleted?: boolean` — **sem defaults** | `PATCH /api/campaigns/:id/milestones/:mid` | `schemas.ts:52-56` |
| `ReorderMilestonesSchema` | `orderedIds: string[]` (`min(1)` por item e no array) | `PUT /api/campaigns/:id/milestones/reorder` | `schemas.ts:58-60` |
| `GridObstacleSchema` | `x` (int ≥0), `y` (int ≥0), `type` (min 1, def `'wall'`) | `ScenarioLayersSchema` | `schemas.ts:62-66` |
| `DynamicElementSchema` | `id` (min 1), `label` (trim 1..80), `x` (int ≥0), `y` (int ≥0), `visible` (def `false`), `icon` (def `'clue'`) | `ScenarioLayersSchema` | `schemas.ts:68-75` |
| `SpawnPointSchema` | `x` (int ≥0), `y` (int ≥0), `label` (trim ≤60, def `'Entrada'`) | `CreateScenarioSchema` | `schemas.ts:77-81` |
| `ScenarioLayersSchema` | `ground: number[][]` (int ≥0, def `[]`), `obstacles` (def `[]`), `dynamicElements` (def `[]`), `atmosphere` (def `'default'`) | `CreateScenarioSchema` | `schemas.ts:83-88` |
| `CreateScenarioSchema` | `name` (trim 2..100), `mode`, `gridWidth` (6..40, def 16), `gridHeight` (6..30, def 12), `tilesetTheme` (def `'tavern'`), `backgroundImageUrl` (nullable, def `null`), `layers` (def vazio), `spawnPoints` (def `[Entrada(1,1)]`) | `POST /api/campaigns/:id/scenarios` | `schemas.ts:90-104` |
| `UpdateScenarioSchema` | `CreateScenarioSchema.partial()` — `.partial()` raso: campos de topo omitidos permanecem `undefined`, mas `layers` parcial aplica defaults internos (`ACH-06`) | `PATCH /api/campaigns/:id/scenarios/:sid` | `schemas.ts:106` |
| `CharacterAttributesSchema` | `hp` (0..999, def 20), `maxHp` (1..999, def 20), `strength`/`agility`/`intelligence`/`charisma` (1..30, def 10) | `CreateCharacterSchema` | `schemas.ts:108-115` |
| `CreateCharacterSchema` | `name` (trim 2..50), `archetype` (trim 2..50, def `'Aventureiro'`), `spriteId` (min 1, def `'hero-knight'`), `attributes` (def 20/20/10×4), `notes` (≤1000, def `''`), `posX` (int ≥0, def 1), `posY` (int ≥0, def 1) | `POST /api/campaigns/:id/characters` | `schemas.ts:117-132` |
| `UpdateCharacterSchema` | `CreateCharacterSchema.partial()` — `.partial()` raso: campos de topo omitidos permanecem `undefined`, mas `attributes` parcial aplica defaults internos (`ACH-06`) | `PATCH /api/campaigns/:id/characters/:cid` | `schemas.ts:134` |
| `NpcTokenSchema` | `id` (min 1), `name` (trim 1..60), `spriteId` (min 1, def `'npc-guard'`), `x` (int ≥0), `y` (int ≥0), `visible` (def `true`) | `DynamicOverridesSchema` | `schemas.ts:136-143` |
| `DynamicOverridesSchema` | `elementVisibility?: Record<string, boolean>`, `atmosphere?: Atmosphere`, `npcs?: NpcToken[]` | `master:update_dynamic_scene` | `schemas.ts:145-149` |
| `MasterSetControlModeSchema` | `mode: ControlMode`, `activePlayerId?: string \| null` (def `null`) | `master:set_control_mode` | `schemas.ts:151-154` |
| `MasterSetPermissionsSchema` | `participantId` (min 1), `canMove: boolean`, `canRollDice: boolean`, `requestedDice?: DiceType \| null` (def `null`) | `master:set_player_permissions` | `schemas.ts:156-161` |
| `MasterChangeScenarioSchema` | `scenarioId` (min 1) | `master:change_scenario` | `schemas.ts:163-165` |
| `MasterMoveTokenSchema` | `tokenId` (min 1), `tokenType: 'character' \| 'npc'`, `x` (int ≥0), `y` (int ≥0) | `master:move_token` | `schemas.ts:167-172` |
| `PlayerMoveSchema` | `direction: MoveDirection` | `player:move` | `schemas.ts:174-176` |
| `PlayerRollDiceSchema` | `diceType: DiceType` | `player:roll_dice` | `schemas.ts:178-180` |

### Interfaces de Domínio e DTOs (`packages/shared/src/schemas.ts:190-376`) 🟢

- **Tipos inferidos adicionais:** `ScenarioLayers`, `SpawnPoint`, `CharacterAttributes`, `NpcToken`, `DynamicOverrides` (`schemas.ts:190-194`). (`GridObstacle` e `DynamicElement` não possuem `export type` dedicados.)
- **Entidades base:** `Campaign` (com `counts?: { milestones, completedMilestones, scenarios, characters }`, `schemas.ts:196-213`), `StoryMilestone` (`215-223`), `CampaignMemory` (`225-230`), `Scenario2D` (`232-245`), `Character` (`247-258`).
- **Visão de sessão ao vivo e herança de interfaces:**
  - `PublicParticipant` (`260-270`), `DiceRollEvent` (`272-279`), `SessionTokenView` (`281-290`), `SessionEventRecord` (`313-321`).
  - `PublicSessionState` (`292-311`): `sessionId`, `campaignId`, `campaignTitle`, `roomCode`, `inviteUrl`, `status: 'active' | 'paused' | 'closed'`, `controlMode`, `activePlayerId`, `activeScenario: Scenario2D | null`, `dynamicOverrides: { elementVisibility, atmosphere, npcs }`, `tokens`, `participants`, `masterConnected`, `lastDiceRoll`.
  - `MasterSessionState extends PublicSessionState` (`323-328`): estende a interface pública adicionando `privateNotes: string`, `loreSummary: string`, `milestones: StoryMilestone[]`, `recentEvents: SessionEventRecord[]`.
- **Agregados compostos:**
  - `CampaignDetail extends Campaign` (`330-342`): adiciona `milestones`, `memory`, `scenarios`, `characters`, `activeSession: { id, roomCode, inviteUrl, controlMode, status } | null`.
  - `CampaignContextPayload` (`344-376`): projeção enxuta para a Feature 002 (IA), contendo `campaign` (`id, title, theme, summary, basicRules`), `memory` (`loreSummary, privateNotes`), `milestones[]` (sem `completedAt`/`campaignId`), `characters[]` (sem `spriteId`/`posX`/`posY`) e `scenarios[]` (`id, name, mode, tilesetTheme`).

### Catálogo Visual e Utilitários (`packages/shared/src/tilesets.ts:1-99`) 🟢

| Símbolo | Assinatura / Estrutura | Observação |
|---------|------------------------|------------|
| `TileDefinition` | `{ id: number; key: string; label: string; color: string; accent: string; solid: boolean }` | `tilesets.ts:1-8` |
| `TilesetThemeDefinition` | `{ id: 'tavern' \| 'forest' \| 'dungeon' \| 'custom'; label: string; description: string; tiles: TileDefinition[] }` | `tilesets.ts:10-15` |
| `SpriteDefinition` | `{ id: string; label: string; role: 'character' \| 'npc'; primaryColor: string; secondaryColor: string; accentColor: string; icon: string }` | `tilesets.ts:17-25` |
| `TILESET_THEMES` | `Record<TilesetThemeDefinition['id'], TilesetThemeDefinition>` | Ver matriz completa de colisão abaixo (`tilesets.ts:27-76`). |
| `SPRITE_CATALOG` | `SpriteDefinition[]` (8 itens: 5 `character`, 3 `npc`) | Renderização procedural por paleta + ícone Unicode (`tilesets.ts:78-87`). |
| `DYNAMIC_ELEMENT_ICONS` | `readonly [{ id, label, color }, ...]` (5 itens: `trapdoor`, `chest`, `portal`, `clue`, `fire`) | `tilesets.ts:89-95` |
| `createEmptyGroundGrid` | `(width: number, height: number, fillTileId = 0) => number[][]` | Cria nova array por linha via `Array.from` evitando alias de referência (`tilesets.ts:97-99`). |

#### Matriz `TILESET_THEMES` — Tiles Caminháveis vs Sólidos (`tilesets.ts:27-76`) 🟢

| Tema | Caminháveis (`solid: false`) | Sólidos (`solid: true`) |
|------|------------------------------|-------------------------|
| `tavern` (6 tiles) | `0` `wood_floor`, `2` `carpet`, `5` `door` | `1` `stone_wall`, `3` `table`, `4` `hearth` |
| `forest` (6 tiles) | `0` `grass`, `2` `dirt_path`, `5` `bridge` | `1` `tree`, `3` `water`, `4` `rock` |
| `dungeon` (6 tiles) | `0` `cobble`, `4` `moss`, `5` `gate` | `1` `wall`, `2` `abyss`, `3` `pillar` |
| `custom` (2 tiles) | `0` `walkable` | `1` `blocked` |

#### Catálogo `SPRITE_CATALOG` (`tilesets.ts:78-87`) 🟢

- **Personagens (`role: 'character'`):** `hero-knight` (Guerreiro `⚔`), `hero-mage` (Mago `✦`), `hero-rogue` (Ladino `🗡`), `hero-cleric` (Clérigo `✚`), `hero-ranger` (Arqueiro `🏹`).
- **NPCs (`role: 'npc'`):** `npc-innkeeper` (Taverneiro `🍺`), `npc-guard` (Guarda `🛡`), `npc-monster` (Criatura `☠`).

## Fluxo Principal

### Fluxo de consumo dos contratos em tempo de compilação e execução (`flowcharts/shared.md`) 🟢
1. `packages/shared` é compilado com `tsc -p tsconfig.json`, emitindo `dist/index.js` e `dist/index.d.ts` (`packages/shared/package.json:15`).
2. **No servidor (`apps/server`):**
   - Rotas Express chamam `<Schema>.parse(req.body)` na borda; `ZodError` é interceptado pelo `errorHandler` e traduzido em `400 VALIDATION_ERROR` com `details[]` (`utils/errors.ts:29-41`).
   - `SessionGateway` valida payloads de eventos `master:*` e `player:*` com schemas Zod antes de invocar `SessionEngine` (`adrs/008-zod-na-borda.md`).
   - `SessionEngine` usa `DICE_SIDES` na rolagem server-side e `TILESET_THEMES[scenario.tilesetTheme].tiles` para verificar `tileDef.solid` em `handlePlayerMove`.
   - `ScenarioRepository.create` usa `createEmptyGroundGrid(gridWidth, gridHeight, 0)` quando `layers.ground` não tem altura compatível.
3. **No cliente web (`apps/web`):**
   - Importa interfaces (`Campaign`, `CampaignDetail`, `CampaignContextPayload`, `Scenario2D`, `Character`, `MasterSessionState`, etc.) apenas como tipos (não executa `.parse()` Zod nos formulários, que fazem validação local manual).
   - Consome `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e `createEmptyGroundGrid` em `PixelMapCanvas`, `ScenarioEditorCanvas`, `CampaignPrepPage` e `LiveSessionPage`.

## Fluxos Alternativos

- **Reaplicação de defaults em objetos aninhados em `UpdateScenarioSchema` e `UpdateCharacterSchema` (ACH-06 / DT-08):** no Zod `^3.24.2`, `.partial()` envolve cada chave de **nível superior** em `ZodOptional` externo, que faz short-circuit em `undefined` — portanto campos de topo omitidos (como `gridWidth`, `backgroundImageUrl`, `posX`) **não** recebem defaults (`UpdateScenarioSchema.parse({ name: 'Novo' })` retorna `{"name":"Novo"}`). Entretanto, como `.partial()` é **raso**, enviar um objeto aninhado parcialmente dispara os `.default(...)` dos subcampos omitidos: 🟢
  - Em `UpdateScenarioSchema` (`schemas.ts:83-106`): `{ layers: { atmosphere: 'fog' } }` materializa `ground: []`, `obstacles: []` e `dynamicElements: []`, sobrescrevendo o mapa salvo em `ScenarioRepository.update` (`scenario.repository.ts:169`).
  - Em `UpdateCharacterSchema` (`schemas.ts:108-134`): `{ attributes: { hp: 10 } }` materializa `maxHp: 20`, `strength: 10`, `agility: 10`, `intelligence: 10`, `charisma: 10`, anulando o merge `{ ...existing.attributes, ...data.attributes }` em `CharacterRepository.update` (`character.repository.ts:119-121`).
  - Nota adicional: em eventual migração para Zod 4, a semântica de `.partial()` com `.default()` difere, reforçando a necessidade de schemas de atualização explícitos sem defaults.
- **Erro de validação Zod em HTTP vs Socket.IO:** no HTTP, `errorHandler` formata `400 VALIDATION_ERROR` com `details: [{ field, message }]` (`errors.ts:29-41`); no Socket.IO (`session.gateway.ts`), `ZodError` cai no bloco `catch` genérico de `safeMasterAction` / handlers de jogador e vira `COMMAND_FAILED` ou `VALIDATION_ERROR` com mensagem crua (`adrs/008-zod-na-borda.md`). 🟢
- **Query string inválida em `GET /api/campaigns?status=`:** a rota aplica `CampaignStatusSchema.catch('active')`, convertendo valores desconhecidos silenciosamente em `'active'` em vez de lançar erro (`code-analysis.md:127`). 🟢

## Dependências

- **`zod` (`^3.24.2`)** — única dependência runtime do pacote (`packages/shared/package.json:18-20`). 🟢
- **TypeScript (`tsconfig.base.json`)** — compilação e geração de `.d.ts` (`packages/shared/tsconfig.json:2`). 🟢
- **Zero dependências internas do monorepo:** é o módulo folha base consumido por `apps/server` e `apps/web`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Pacote único `@rpg-game/shared` concentrando validação Zod, DTOs TS e catálogos de mapa/sprite | `packages/shared/src/{index,schemas,tilesets}.ts`, `adrs/008-zod-na-borda.md` | 🟢 |
| Herança de interface `MasterSessionState extends PublicSessionState` e `CampaignDetail extends Campaign` | `packages/shared/src/schemas.ts:323-342` | 🟢 |
| Reaproveitamento de `.partial()` em `UpdateScenarioSchema` e `UpdateCharacterSchema` (ao contrário de `UpdateCampaignSchema` e `UpdateMilestoneSchema` escritos manualmente) | `packages/shared/src/schemas.ts:28-35,52-56,106,134` | 🟢 |
| Sprites e tilesets modelados como dados procedurais (cores hex/rgba + ícone Unicode + flag `solid`) em vez de referências a arquivos estáticos | `packages/shared/src/tilesets.ts:1-95` | 🟢 |
| Contrato `CampaignContextPayload` desenhado antecipadamente como DTO dedicado para a futura Feature 002 (IA) | `packages/shared/src/schemas.ts:344-376`, `code-analysis.md:64,128` | 🟢 |
| Status de sessão (`'active' \| 'paused' \| 'closed'`) mantido como union literal inline sem `SessionStatusSchema` | `packages/shared/src/schemas.ts:298,340` | 🟢 |
| `apps/web` consome apenas os tipos e catálogos de `@rpg-game/shared`, sem rodar schemas Zod nos formulários (duplicando regras simples como tamanho mínimo de título) | `apps/web/src/api/client.ts:1-9`, `flowcharts/shared.md:13-21` | 🟢 |

## Estado Interno

O módulo é **100% stateless e imutável em intenção** (exporta apenas schemas, tipos, constantes de leitura e uma função pura `createEmptyGroundGrid`). 🟢 Ressalva: `TILESET_THEMES` e `SPRITE_CATALOG` não usam `Object.freeze` nem `as const` (diferente de `DYNAMIC_ELEMENT_ICONS`), portanto são tecnicamente mutáveis em runtime caso um consumidor os modifique in-place (`tilesets.ts:27-95`). 🟢

## Observabilidade

O pacote não emite logs, métricas nem traces por design (biblioteca pura de contratos e catálogos). 🟢

## Riscos e Lacunas

- 🟢 **Correção de `ACH-06` / `DT-08` (`UpdateScenarioSchema` e `UpdateCharacterSchema`):** no código legado, `.partial()` raso reaplica `.default(...)` em subcampos omitidos de `layers` e `attributes`. **Decisão validada para evolução:** implementar `PATCH` parcial profundo em `attributes` e `layers`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]).
- 🟢 **Destino do valor morto `'paused'` em status de sessão (ACH-12 / DT-16):** no código legado, `'paused'` existe inline em `PublicSessionState.status` e `CampaignDetail.activeSession.status` sem uso em runtime. **Decisão validada para evolução:** remover `'paused'` dos contratos enquanto não existir funcionalidade definida para esse estado (criando máquina de estados explícita apenas se necessário futuramente), além de bloquear mutações/WS em sessões `'closed'` e `startSession` em campanhas `'archived'` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).
- 🟢 **Política de `privateNotes` e evolução de `CampaignContextPayload` (Feature 002):** no código legado, `CampaignContextPayload` inclui `memory.privateNotes` por padrão sem opt-in nem orçamento de tokens (`schemas.ts:352-355`, `code-analysis.md:128`). **Decisão validada para evolução:** exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão), e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- 🟢 **Refatoração de `PublicSessionState` para fechar vazamentos de segurança (ACH-01, ACH-02, ACH-15):** no código legado, o contrato público inclui `sessionId`, `activeScenario: Scenario2D | null` completo (com `dynamicElements` ocultos e `spawnPoints`) e `dynamicOverrides.npcs` completo (com NPCs `visible: false`). **Decisões validadas para evolução:** remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público (alinhado à proteção do handshake `HOST_MASTER`, [Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]) e filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- 🟢 **Zero testes unitários no pacote (DT-11):** no código legado, nenhuma regra de validação Zod, limite numérico, mapeamento `DICE_SIDES`, catálogo `TILESET_THEMES` ou `createEmptyGroundGrid` possui teste unitário dedicado (`packages/shared/package.json:14-17`, ausência de arquivos de teste em `packages/shared/`). **Decisão validada para evolução:** adotar **Vitest** para `packages/shared` (schemas, validações e tilesets) com meta mínima de **70% de cobertura**, executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]).
- 🟢 **Validações semânticas ausentes nos schemas:** no código legado, `CharacterAttributesSchema` permite `hp > maxHp`; `spriteId` e `DynamicElementSchema.icon` aceitam strings fora de `SPRITE_CATALOG`/`DYNAMIC_ELEMENT_ICONS`; `CreateScenarioSchema` não valida dimensões internas de `layers.ground` nem se `obstacles`/`dynamicElements`/`spawnPoints` estão dentro de `gridWidth × gridHeight` (`packages/shared/src/schemas.ts:62-143`). **Decisão validada para evolução (personagens):** bloquear `hp > maxHp` no HP normal (mantendo HP temporário em campo separado, se aplicável) e validar `posX`/`posY` contra os limites do grid atual ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-14]).
