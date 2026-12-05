# Cenários, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `cenarios` a partir do legado (`apps/server/src/modules/scenarios` + `packages/shared/src/{schemas,tilesets}.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> As tarefas específicas de upload e armazenamento de imagens estão detalhadas em `cenarios/upload-imagens/tasks.md`.

## Pré-requisitos

- [ ] Contratos Zod e tipos de cenário disponíveis em `@rpg-game/shared` (`ScenarioModeSchema`, `TilesetThemeSchema`, `AtmosphereSchema`, `GridObstacleSchema`, `DynamicElementSchema`, `SpawnPointSchema`, `ScenarioLayersSchema`, `CreateScenarioSchema`, `UpdateScenarioSchema`, `Scenario2D`) (`packages/shared/src/schemas.ts:4-6,62-106,183-191,232-245`)
- [ ] Catálogo de tilesets e utilitário de grade disponíveis em `@rpg-game/shared` (`TILESET_THEMES`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid`) (`packages/shared/src/tilesets.ts:1-99`)
- [ ] Schema SQLite aplicado com `PRAGMA foreign_keys = ON`, tabela `scenarios_2d`, índice `idx_scenarios_campaign` e coluna `campaigns.current_scenario_id` (`apps/server/src/db/migrations/001_initial_schema.sql:15-27,46-59,112`)
- [ ] `CampaignRepository.requireOwned`, `AssetStorage` (`cenarios/upload-imagens/`), `HttpError`, `errorHandler`, `logger` e middleware `masterAuth` disponíveis

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar catálogo compartilhado de tilesets, ícones dinâmicos e função `createEmptyGroundGrid`
  - Origem no legado: `packages/shared/src/tilesets.ts:1-99`
  - Critério de pronto: `TILESET_THEMES` contém os 4 temas (`tavern`, `forest`, `dungeon`, `custom`) com flags `solid`, `DYNAMIC_ELEMENT_ICONS` expõe os 5 ícones e `createEmptyGroundGrid(w, h, fill)` gera matriz `h × w` preenchida com `fill` (padrão `0`).
  - Confiança: 🟢

- [ ] T-02, Implementar schemas Zod e tipo `Scenario2D` (`CreateScenarioSchema`, `UpdateScenarioSchema` e sub-schemas de camadas/spawns)
  - Origem no legado: `packages/shared/src/schemas.ts:4-6,62-106,183-191,232-245`
  - Critério de pronto: `CreateScenarioSchema` valida nome `2..100`, modos `tilemap|image_grid`, grid `6..40 × 6..30` (defaults `16 × 12`), tema `'tavern'`, `layers` e `spawnPoints` padrão; registrar decisão sobre tornar `layers` parcial sem defaults em `UpdateScenarioSchema` (ver T-08 / ACH-06).
  - Confiança: 🟢

- [ ] T-03, Implementar mapeador `mapScenario` e consultas `listByCampaign` / `findById` em `ScenarioRepository`
  - Origem no legado: `apps/server/src/modules/scenarios/scenario.repository.ts:13-64`
  - Critério de pronto: `mapScenario` converte `snake_case` → `camelCase` e faz `JSON.parse` de `layers_json` e `spawn_points_json`; `listByCampaign` ordena por `created_at ASC`; `findById` suporta filtro opcional por `campaignId`.
  - Confiança: 🟢

- [ ] T-04, Implementar criação de cenário `ScenarioRepository.create` com validação de `image_grid`, normalização de `ground`/`spawnPoints` e promoção automática
  - Origem no legado: `apps/server/src/modules/scenarios/scenario.repository.ts:66-128`
  - Critério de pronto: rejeita `mode === 'image_grid'` sem `backgroundImageUrl` com `400 VALIDATION_ERROR`; gera `ground` vazio quando `layers.ground.length !== gridHeight`; aplica `spawnPoints` padrão `[{ x: 1, y: 1, label: 'Entrada' }]` quando vazio; promove 1º cenário em `campaigns.current_scenario_id` via `COALESCE(current_scenario_id, ?)` e atualiza `campaigns.updated_at`.
  - Confiança: 🟢

- [ ] T-05, Implementar atualização `ScenarioRepository.update` e exclusão `ScenarioRepository.delete`
  - Origem no legado: `apps/server/src/modules/scenarios/scenario.repository.ts:130-191`
  - Critério de pronto: `update` lança `404 NOT_FOUND` se inexistente, valida `nextMode === 'image_grid' && !nextBg` (`400 VALIDATION_ERROR`), atualiza `scenarios_2d` e `campaigns.updated_at`; `delete` lança `404 NOT_FOUND` se `changes === 0` e zera `campaigns.current_scenario_id` via `CASE WHEN` quando apontava para o cenário removido.
  - Confiança: 🟢

- [ ] T-06, Implementar factory de rotas HTTP `createScenarioRoutes` integrando CRUD de cenários e rota de upload
  - Origem no legado: `apps/server/src/modules/scenarios/scenario.routes.ts:13-71`
  - Critério de pronto: rotas `POST /campaigns/:campaignId/scenarios` (201), `PATCH /campaigns/:campaignId/scenarios/:scenarioId` (200) e `DELETE /campaigns/:campaignId/scenarios/:scenarioId` (200) validam posse via `campaigns.requireOwned`, validam body via Zod, emitem `scenario.created` na criação e delegam erros via `next(err)`; rota `POST /uploads/scenario-image` delega ao `AssetStorage` (ver `cenarios/upload-imagens/tasks.md`).
  - Confiança: 🟢

- [ ] T-07, Montar `createScenarioRoutes` sob `/api` com middleware `masterAuth` na composição do servidor
  - Origem no legado: `apps/server/src/app.ts:34,36,63,65`
  - Critério de pronto: `ScenarioRepository` e `LocalAssetStorage` são instanciados em `createServerApp` e injetados em `createScenarioRoutes` atrás de `masterAuth` e antes de `errorHandler`.
  - Confiança: 🟢

- [ ] T-08, Corrigir defeitos identificados no legado: `PATCH` parcial profundo em `UpdateScenarioSchema.layers` (ACH-06), bloqueio de exclusão em sessão aberta e edição controlada com `onScenarioChanged`/revalidação de grid (ACH-09 — evoluções validadas)
  - Origem no legado: `packages/shared/src/schemas.ts:83-106`, `apps/server/src/modules/scenarios/scenario.repository.ts:85-88,156-191`, `apps/server/src/app.ts:65` (no legado atual, `layers` parcial sobrescreve subcampos omitidos, `DELETE` deixa `live_sessions.active_scenario_id` órfão e `PATCH` não dispara WebSocket)
  - Critério de pronto: (a) implementar `PATCH` parcial profundo em `layers`, preservando subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar (incluindo consistência de `ground` com `gridWidth × gridHeight`); (b) bloquear a exclusão de cenários utilizados por sessões abertas; (c) permitir edições controladas notificando clientes via WebSocket (`onScenarioChanged`) e revalidando/reposicionando posições caso o grid seja alterado ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13, questions.md#pergunta-15]).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de criação de cenários `tilemap` e `image_grid`, verificando geração de `ground`, `spawnPoints` padrão e promoção automática do 1º cenário em `campaigns.current_scenario_id` (`apps/server/tests/master-api.test.ts:145-178`)
- [ ] TT-02, Teste dos casos de erro de validação: `mode: 'image_grid'` sem `backgroundImageUrl` (`400 VALIDATION_ERROR`), grid fora de `6..40 × 6..30` (`400 VALIDATION_ERROR`) e campanha inexistente ou de outro Mestre (`404 NOT_FOUND`)
- [ ] TT-03, Teste de `PATCH /campaigns/:campaignId/scenarios/:scenarioId` cobrindo atualização completa, `PATCH` top-level parcial (ex.: apenas `{ name }` preservando `backgroundImageUrl` e camadas), mudança para `image_grid` sem imagem (`400`), cenário inexistente (`404`) e regressão do comportamento de `PATCH` com `layers` parcial (ACH-06)
- [ ] TT-04, Teste de `DELETE /campaigns/:campaignId/scenarios/:scenarioId` verificando remoção da linha, limpeza de `campaigns.current_scenario_id` quando era o atual, preservação quando outro cenário era o atual, `404` para ID inexistente e efeito sobre `live_sessions.active_scenario_id` (ACH-09)
- [ ] TT-05, Teste de normalização de `ground`: matriz com altura incorreta regenerada via `createEmptyGroundGrid` e verificação de comportamento com linhas de largura divergente

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Criar tabela `scenarios_2d` com FK `campaign_id REFERENCES campaigns(id) ON DELETE CASCADE` e índice `idx_scenarios_campaign(campaign_id)` (`apps/server/src/db/migrations/001_initial_schema.sql:46-59,112`)
- [ ] TM-02, Garantir colunas de referência `campaigns.current_scenario_id` e `live_sessions.active_scenario_id` compatíveis com UUIDs de `scenarios_2d` (`apps/server/src/db/migrations/001_initial_schema.sql:23,80`)

## Ordem Sugerida

1. **TM-01** e **TM-02** (schema SQLite) + **T-01** e **T-02** (tilesets e schemas em `@rpg-game/shared`) — contratos base sem dependências internas.
2. **T-03**, **T-04** e **T-05** (`ScenarioRepository`) — implementam toda a persistência e regras de negócio; dependem apenas do banco e de `@rpg-game/shared`.
3. Tarefas de `cenarios/upload-imagens/tasks.md` (`AssetStorage` / `LocalAssetStorage`) — necessárias para injetar `storage` em `createScenarioRoutes`.
4. **T-06** e **T-07** (`createScenarioRoutes` e montagem em `app.ts`) — conectam o módulo ao HTTP e a `CampaignRepository`.
5. **TT-01..TT-05** — cobertura automatizada de criação, edição, exclusão e casos de borda.
6. **T-08** — evoluções validadas pelo stakeholder para corrigir ACH-06 e ACH-09 (Perguntas 13 e 15), além da filtragem de `dynamicElements` ocultos em `getPublicState()` (Pergunta 2).

## Decisões Validadas pelo Stakeholder (🟢)

> Nenhuma lacuna pendente nesta unit após validação humana em 2026-12-04.

- **Exclusão/edição de cenário ativo em sessão (ACH-09) 🟢:** no código legado atual, `DELETE` remove o cenário deixando `live_sessions.active_scenario_id` órfão e `PATCH` não notifica clientes (`scenario.repository.ts:130-191`, `app.ts:65`); para evolução/reimplementação, bloquear a exclusão de cenários utilizados por sessões abertas e permitir edições controladas notificando clientes via WebSocket (`onScenarioChanged`) e revalidando/reposicionando posições caso o grid seja alterado ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-15]).
- **Visibilidade de `dynamicElements` ocultos (ACH-02) 🟢:** no código legado atual, `PublicSessionState.activeScenario` inclui todos os `layers.dynamicElements` e `spawnPoints` (`session-engine.ts:671-673,730`); para evolução/reimplementação, filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `SessionEngine.getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).
- **`PATCH` parcial profundo em `UpdateScenarioSchema.layers` (ACH-06 / IR-18) 🟢:** no código legado atual, enviar `layers` parcial sobrescreve subcampos omitidos com defaults vazios (`schemas.ts:83-106`, `scenario.repository.ts:169`); para evolução/reimplementação, implementar `PATCH` parcial profundo em `layers`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]).
