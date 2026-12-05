# Cenários, Design Técnico

> Especificação de design técnico da unit `cenarios` (módulo legado `apps/server/src/modules/scenarios` + contratos em `packages/shared/src/{schemas,tilesets}.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Para detalhes de upload/armazenamento de imagens, ver `cenarios/upload-imagens/design.md`.

## Interface

### Endpoints HTTP (montados sob `/api` com middleware `masterAuth`, `apps/server/src/app.ts:65`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/uploads/scenario-image` | `multipart/form-data`, campo `image` (PNG/JPEG/WEBP ≤ 5 MB) | `StoredAsset` (`{ url, mimeType, sizeBytes }`) | 201, 400, 401, 413, 415 |
| POST | `/api/campaigns/:campaignId/scenarios` | Path `campaignId`, Body `CreateScenarioSchema` | `{ scenario: Scenario2D }` | 201, 400, 401, 404 |
| PATCH | `/api/campaigns/:campaignId/scenarios/:scenarioId` | Path `campaignId`, `scenarioId`, Body `UpdateScenarioSchema` | `{ scenario: Scenario2D }` | 200, 400, 401, 404 |
| DELETE | `/api/campaigns/:campaignId/scenarios/:scenarioId` | Path `campaignId`, `scenarioId` | `{ deletedId: string }` | 200, 401, 404 |

> **Observação:** não há endpoint `GET /api/campaigns/:campaignId/scenarios` nem `GET /api/campaigns/:campaignId/scenarios/:scenarioId` no roteador; os cenários são entregues embutidos em `GET /api/campaigns/:campaignId` (`CampaignDetail.scenarios`), em `GET /api/campaigns/:campaignId/context` (`CampaignContextPayload.scenarios`) e via estado da sessão ao vivo (`PublicSessionState.activeScenario`) (`scenario.routes.ts:13-71`, `campaign.routes.ts:112,216`). 🟢

### Classes e Funções (`scenario.repository.ts`, `scenario.routes.ts`, `tilesets.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `createScenarioRoutes` | `(deps: { campaigns, scenarios, storage })` | `Router` | Configura Multer em memória e registra as 4 rotas HTTP com tratamento via `next(err)` (`scenario.routes.ts:13-71`). |
| `mapScenario` | `(row: ScenarioRow)` | `Scenario2D` | Converte colunas `snake_case` → `camelCase` e faz `JSON.parse` de `layers_json` e `spawn_points_json` (`scenario.repository.ts:28-45`). |
| `ScenarioRepository.listByCampaign` | `(campaignId: string)` | `Scenario2D[]` | Seleciona todos os cenários da campanha ordenados por `created_at ASC` (`scenario.repository.ts:50-55`). |
| `ScenarioRepository.findById` | `(scenarioId: string, campaignId?: string)` | `Scenario2D \| null` | Busca por `id` com filtro opcional de `campaign_id` (`scenario.repository.ts:57-64`). |
| `ScenarioRepository.create` | `(campaignId: string, data)` | `Scenario2D` | Valida regra de `image_grid`, normaliza `ground` e `spawnPoints`, insere em `scenarios_2d` e promove 1º cenário em `campaigns.current_scenario_id` (`scenario.repository.ts:66-128`). |
| `ScenarioRepository.update` | `(campaignId: string, scenarioId: string, data)` | `Scenario2D` | Verifica existência, valida regra de `image_grid` com próximo estado, atualiza `scenarios_2d` e `campaigns.updated_at` (`scenario.repository.ts:130-178`). |
| `ScenarioRepository.delete` | `(campaignId: string, scenarioId: string)` | `{ deletedId: string }` | Remove linha em `scenarios_2d` (404 se `changes === 0`) e limpa `campaigns.current_scenario_id` se coincidir (`scenario.repository.ts:180-191`). |
| `createEmptyGroundGrid` | `(width: number, height: number, fillTileId?: number)` | `number[][]` | Gera matriz `height × width` preenchida com `fillTileId` (padrão `0`) (`packages/shared/src/tilesets.ts:97-99`). |

## Fluxo Principal

### Criação de cenário (`POST /api/campaigns/:campaignId/scenarios`) 🟢
1. Middleware `masterAuth` popula `req.master` (`apps/server/src/app.ts:65`).
2. A rota valida posse da campanha com `deps.campaigns.requireOwned(req.params.campaignId, req.master!.id)` (`scenario.routes.ts:39`).
3. `CreateScenarioSchema.parse(req.body)` valida dimensões (`6..40 × 6..30`), modo, tema, camadas e spawns, preenchendo defaults do Zod (`scenario.routes.ts:40`, `schemas.ts:90-104`).
4. `ScenarioRepository.create` verifica se `mode === 'image_grid' && !backgroundImageUrl` e lança `HttpError(400, 'VALIDATION_ERROR', ...)` em caso positivo (`scenario.repository.ts:79-81`).
5. Gera `id = crypto.randomUUID()` e timestamp ISO `now` (`scenario.repository.ts:83-84`).
6. Normaliza `ground`: aceita `data.layers.ground` se `ground.length === gridHeight` (sem verificar largura de linha); caso contrário, cria matriz vazia com `createEmptyGroundGrid(gridWidth, gridHeight, 0)` (`scenario.repository.ts:85-88`).
7. Monta `layers` (`ground`, `obstacles || []`, `dynamicElements || []`, `atmosphere || 'default'`) e `spawnPoints` (fallback `[{ x: 1, y: 1, label: 'Entrada' }]` se vazio) (`scenario.repository.ts:90-100`).
8. Executa `INSERT INTO scenarios_2d` serializando `layers_json` e `spawn_points_json` (`scenario.repository.ts:102-120`).
9. Atualiza `campaigns` com `SET current_scenario_id = COALESCE(current_scenario_id, ?), updated_at = ?` para promover automaticamente o primeiro cenário da campanha (`scenario.repository.ts:123-125`).
10. Emite log `scenario.created` (`{ campaignId, scenarioId, mode }`) e responde HTTP `201` com `{ scenario }` (`scenario.routes.ts:42-43`).

### Atualização de cenário (`PATCH /api/campaigns/:campaignId/scenarios/:scenarioId`) 🟢
1. `requireOwned` confirma posse da campanha (`scenario.routes.ts:51`).
2. `UpdateScenarioSchema.parse(req.body)` valida o corpo da requisição (`scenario.routes.ts:52`). **Efeito colateral (ACH-06):** campos omitidos que possuem `.default(...)` em `CreateScenarioSchema` são materializados com seus valores padrão no objeto `parsed` (`schemas.ts:90-106`).
3. `ScenarioRepository.update` carrega o cenário existente com `findById(scenarioId, campaignId)`, lançando `404 NOT_FOUND` se ausente (`scenario.repository.ts:144-147`).
4. Calcula `nextMode = data.mode ?? existing.mode` e `nextBg = data.backgroundImageUrl !== undefined ? data.backgroundImageUrl : existing.backgroundImageUrl` e valida `nextMode === 'image_grid' && !nextBg` (`scenario.repository.ts:149-153`).
5. Persiste o `UPDATE scenarios_2d`, atualiza `campaigns.updated_at` e retorna `findById(scenarioId, campaignId)!` com HTTP `200` (`scenario.repository.ts:155-177`, `scenario.routes.ts:54`).

### Exclusão de cenário (`DELETE /api/campaigns/:campaignId/scenarios/:scenarioId`) 🟢
1. `requireOwned` confirma posse da campanha (`scenario.routes.ts:62`).
2. `ScenarioRepository.delete` executa `DELETE FROM scenarios_2d WHERE id = ? AND campaign_id = ?`; se `result.changes === 0`, lança `404 NOT_FOUND` (`scenario.repository.ts:181-186`).
3. Executa `UPDATE campaigns SET current_scenario_id = CASE WHEN current_scenario_id = ? THEN NULL ELSE current_scenario_id END, updated_at = ? WHERE id = ?` (`scenario.repository.ts:187-189`).
4. Responde HTTP `200` com `{ deletedId: scenarioId }` (`scenario.routes.ts:64`).

## Fluxos Alternativos

- **Campanha inexistente ou de outro Mestre:** `campaigns.requireOwned` lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')` antes de qualquer consulta ou mutação em `scenarios_2d` (`scenario.routes.ts:39,51,62`). 🟢
- **Erro de validação Zod:** `CreateScenarioSchema.parse` / `UpdateScenarioSchema.parse` lança `ZodError`, convertido pelo `errorHandler` em `400 VALIDATION_ERROR` com lista `details` por campo (`utils/errors.ts:29-41`). 🟢
- **Modo `image_grid` sem imagem:** tanto em `create` quanto em `update`, `backgroundImageUrl` falsy (`null`, `""`, `undefined`) resulta em `400 VALIDATION_ERROR` (`scenario.repository.ts:79-81,151-153`). 🟢
- **PATCH parcial em cenário `image_grid` (ACH-06):** como `UpdateScenarioSchema = CreateScenarioSchema.partial()` possui `backgroundImageUrl: z.string().nullable().optional().default(null)`, um `PATCH` que altere apenas `name` recebe `parsed.backgroundImageUrl === null`, fazendo `nextBg = null` e disparando `400 VALIDATION_ERROR` (ou, em modo `tilemap`, resetando `gridWidth`, `gridHeight`, `tilesetTheme`, `layers` e `spawnPoints` para os defaults) (`packages/shared/src/schemas.ts:93-106`, `scenario.repository.ts:150-170`). 🟢
- **Exclusão de cenário ativo em `live_sessions` (ACH-09):** `scenarios_2d` é removido sem atualizar `live_sessions.active_scenario_id`; `SessionEngine.getPublicState` e `handlePlayerMove` recebem `findById(...) === null`, deixando a sessão com `activeScenario: null` e sem limite superior de grid na movimentação (`session-engine.ts:531-565,671-673`). Ao encerrar a sessão, `closeSession` regrava `row.active_scenario_id` (órfão) em `campaigns.current_scenario_id` (`session-engine.ts:642-645`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`)** — persistência síncrona direta em `scenarios_2d` e atualização de `campaigns` (`scenario.repository.ts:2`). 🟢
- **`node:crypto`** — geração de UUID v4 (`crypto.randomUUID()`) para novos cenários (`scenario.repository.ts:1,83`). 🟢
- **`@rpg-game/shared`** — schemas Zod (`CreateScenarioSchema`, `UpdateScenarioSchema`), tipos (`Scenario2D`, `ScenarioLayers`, `ScenarioMode`, `SpawnPoint`, `TilesetTheme`) e helper `createEmptyGroundGrid` (`scenario.repository.ts:3-10`, `scenario.routes.ts:3`). 🟢
- **`CampaignRepository` (`campanhas`)** — validação de posse da campanha via `requireOwned(campaignId, masterId)` (`scenario.routes.ts:4,39,51,62`). 🟢
- **`AssetStorage` (`cenarios/upload-imagens`)** — abstração injetada para persistir imagens enviadas em `POST /api/uploads/scenario-image` (`scenario.routes.ts:6-9,16,29`). 🟢
- **`multer`** — parsing de `multipart/form-data` em memória para o endpoint de upload (`scenario.routes.ts:2,19-22`). 🟢
- **`HttpError`, `errorHandler` e `logger` (`nucleo-servidor`)** — erros padronizados e logs JSON (`scenario.repository.ts:11`, `scenario.routes.ts:10-11`). 🟢
- **Consumidores externos do módulo:** `campaign.routes.ts` (`listByCampaign` em `buildCampaignDetail` e `GET /context`) e `SessionEngine` (`findById` em `createOrResumeSession`, `changeScenario`, `handlePlayerMove` e `getPublicState`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Modelo híbrido `tilemap` / `image_grid` unificado em uma única tabela `scenarios_2d` com grade lógica compartilhada | `apps/server/src/db/migrations/001_initial_schema.sql:46-59`, `adrs/009-cenarios-hibridos-e-upload.md` | 🟢 |
| Camadas (`ground`, `obstacles`, `dynamicElements`, `atmosphere`) e `spawnPoints` armazenados como blobs JSON (`layers_json`, `spawn_points_json`) no SQLite | `apps/server/src/db/migrations/001_initial_schema.sql:55-56`, `scenario.repository.ts:28-30,116-117` | 🟢 |
| Repositório de cenários muta diretamente a tabela `campaigns` (`current_scenario_id`, `updated_at`) em vez de chamar `CampaignRepository` | `apps/server/src/modules/scenarios/scenario.repository.ts:123-125,176,187-189` | 🟢 |
| Operações compostas (`INSERT scenarios_2d` + `UPDATE campaigns`, `UPDATE scenarios_2d` + `UPDATE campaigns`, `DELETE` + `UPDATE`) executadas sem transação explícita `BEGIN/COMMIT` | `apps/server/src/modules/scenarios/scenario.repository.ts:102-125,156-176,181-189` | 🟢 |
| Rota de upload `POST /uploads/scenario-image` co-localizada em `createScenarioRoutes` em vez de um roteador separado | `apps/server/src/modules/scenarios/scenario.routes.ts:19-35` | 🟢 |
| Reaproveitamento de `CreateScenarioSchema.partial()` para `UpdateScenarioSchema` sem remover defaults dos campos | `packages/shared/src/schemas.ts:90-106` | 🟢 |
| Ausência de callback `onScenarioChanged` para o `SessionGateway` (ao contrário de `createCharacterRoutes`) | `apps/server/src/app.ts:65-74` | 🟢 |

## Estado Interno

`ScenarioRepository` é **stateless em memória** (mantém apenas a referência `this.db`). Todo o estado reside na tabela SQLite `scenarios_2d` (`apps/server/src/db/migrations/001_initial_schema.sql:46-59,112`): 🟢

- **`scenarios_2d`**:
  - `id TEXT PRIMARY KEY` (UUID v4)
  - `campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE`
  - `name TEXT NOT NULL`
  - `mode TEXT NOT NULL` (`'tilemap' | 'image_grid'`)
  - `grid_width INTEGER NOT NULL DEFAULT 16`
  - `grid_height INTEGER NOT NULL DEFAULT 12`
  - `tileset_theme TEXT NOT NULL DEFAULT 'tavern'` (`'tavern' | 'forest' | 'dungeon' | 'custom'`)
  - `background_image_url TEXT` (nullable; ex: `/uploads/<uuid>.<ext>`)
  - `layers_json TEXT NOT NULL` (`{ ground: number[][], obstacles: GridObstacle[], dynamicElements: DynamicElement[], atmosphere: Atmosphere }`)
  - `spawn_points_json TEXT NOT NULL DEFAULT '[]'` (`SpawnPoint[]`)
  - `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`
  - Índice: `idx_scenarios_campaign ON scenarios_2d(campaign_id)`
- **Estado colateral em `campaigns`**: `current_scenario_id` (promovido via `COALESCE` na criação; zerado via `CASE WHEN` na exclusão) e `updated_at` (atualizado em criação, edição e exclusão). 🟢

## Observabilidade

- **Logs emitidos via `logger.info` (`scenario.routes.ts`):** 🟢
  - `scenario.image_uploaded` (`{ url, sizeBytes }`) — linha 30
  - `scenario.created` (`{ campaignId, scenarioId, mode }`) — linha 42
- **Lacuna de observabilidade:** `PATCH /campaigns/:campaignId/scenarios/:scenarioId` e `DELETE /campaigns/:campaignId/scenarios/:scenarioId` não emitem logs estruturados (`scenario.routes.ts:49-68`). 🟢
- **Métricas e traces:** inexistentes no módulo. 🟢

## Riscos e Lacunas

- 🔴 **Comportamento ao excluir ou editar cenário em uso por sessão ativa (ACH-09):** `live_sessions.active_scenario_id` fica órfão após `DELETE` (e pode até ser copiado de volta para `campaigns.current_scenario_id` em `closeSession`); além disso, não há broadcast WebSocket ao editar um cenário durante sessão. Requer decisão humana: bloquear exclusão se ativo em sessão, limpar `active_scenario_id` + notificar clientes, ou manter desacoplado.
- 🔴 **Política de `dynamicElements` ocultos na projeção pública (ACH-02):** `PublicSessionState.activeScenario.layers.dynamicElements` envia elementos com `visible: false` ao cliente público; decidir se `scenarios` ou `sessions` deve filtrar elementos ocultos antes de serializar para jogadores/mesa.
- 🟡 **Bug de reaplicação de defaults em `UpdateScenarioSchema` (ACH-06 / IR-18):** qualquer chamada `PATCH` parcial fora do editor web completo sobrescreverá `gridWidth`, `gridHeight`, `tilesetTheme`, `backgroundImageUrl`, `layers` e `spawnPoints` com os defaults de `CreateScenarioSchema` (e falhará com `400` em cenários `image_grid` se `backgroundImageUrl` não for reenviado).
- 🟡 **Inconsistência de dimensões em `ground`, `obstacles`, `dynamicElements` e `spawnPoints` (ACH-09):** `create` valida apenas `ground.length === gridHeight` (sem checar `row.length === gridWidth`), e `update` não valida nem ajusta `ground` ou coordenadas ao alterar `gridWidth`/`gridHeight`.
- 🟡 **Validação de `backgroundImageUrl`:** o schema aceita qualquer string não-vazia (`z.string().nullable()`), sem verificar se é URL relativa `/uploads/...` válida ou existente em disco (`packages/shared/src/schemas.ts:96`).
- 🟡 **Ausência de limpeza de arquivos órfãos:** excluir cenário ou trocar `backgroundImageUrl` deixa arquivos antigos permanentemente em `UPLOAD_DIR`.
- 🟡 **Cobertura parcial de testes automatizados:** `apps/server/tests/master-api.test.ts` testa upload (415 e 201) e `POST /scenarios` (`tilemap` e `image_grid`), mas não possui testes para `PATCH`, `DELETE`, promoção automática (`COALESCE`) nem regra de erro de `image_grid` sem imagem.
