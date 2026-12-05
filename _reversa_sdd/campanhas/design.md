# Campanhas, Design Técnico

> Especificação de design técnico da unit `campanhas` (módulo legado `apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP (montados sob `/api` com middleware `masterAuth`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/campaigns` | Query `status?: 'active' \| 'archived'` (fallback `'active'`) | `{ campaigns: Campaign[] }` (cada item inclui `counts`) | 200, 401 |
| POST | `/api/campaigns` | `CreateCampaignSchema` (`title`, `theme`, `summary?`, `basicRules?`) | `{ campaign: CampaignDetail }` | 201, 400, 401 |
| GET | `/api/campaigns/:campaignId` | Path `campaignId: string` | `{ campaign: CampaignDetail }` | 200, 401, 404 |
| PATCH | `/api/campaigns/:campaignId` | Path `campaignId`, Body `UpdateCampaignSchema` | `{ campaign: Campaign }` | 200, 400, 401, 404 |
| POST | `/api/campaigns/:campaignId/snapshot` | Path `campaignId`, Body `SaveSnapshotSchema` (`currentScenarioId?`, `sessionNotes?`) | `{ savedAt: string, campaignId: string }` | 200, 400, 401, 404 |
| PUT | `/api/campaigns/:campaignId/memory` | Path `campaignId`, Body `UpdateMemorySchema` (`loreSummary`, `privateNotes`) | `{ memory: CampaignMemory }` | 200, 400, 401, 404 |
| GET | `/api/campaigns/:campaignId/context` | Path `campaignId` | `CampaignContextPayload` | 200, 401, 404 |
| POST | `/api/campaigns/:campaignId/milestones` | Path `campaignId`, Body `CreateMilestoneSchema` (`title`, `description?`) | `{ milestone: StoryMilestone }` | 201, 400, 401, 404 |
| PUT | `/api/campaigns/:campaignId/milestones/reorder` | Path `campaignId`, Body `ReorderMilestonesSchema` (`orderedIds: string[]`) | `{ milestones: StoryMilestone[] }` | 200, 400, 401, 404 |
| PATCH | `/api/campaigns/:campaignId/milestones/:milestoneId` | Path `campaignId`, `milestoneId`, Body `UpdateMilestoneSchema` | `{ milestone: StoryMilestone }` | 200, 400, 401, 404 |
| DELETE | `/api/campaigns/:campaignId/milestones/:milestoneId` | Path `campaignId`, `milestoneId` | `{ deletedId: string }` | 200, 401, 404 |

> **Observação de roteamento:** `PUT /campaigns/:campaignId/milestones/reorder` é registrada antes de `PATCH/DELETE /campaigns/:campaignId/milestones/:milestoneId` para evitar captura de `"reorder"` como `:milestoneId` (`campaign.routes.ts:165-195`). 🟢

### Classes e Funções (`campaign.repository.ts` e `campaign.routes.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `createCampaignRoutes` | `(deps: { campaigns, scenarios, characters, sessions })` | `Router` | Registra as 11 rotas HTTP com validação Zod e tratamento via `next(err)` (`campaign.routes.ts:20`). |
| `buildCampaignDetail` | `(campaignId: string, ownerId: string, deps)` | `CampaignDetail` | Agrega campanha + `milestones` + `memory` + `scenarios` + `characters` + `activeSession` (`campaign.routes.ts:200`). |
| `CampaignRepository.listByOwner` | `(ownerId: string, status?: CampaignStatus)` | `Campaign[]` | Ordena por `updated_at DESC`; executa 3 queries de contagem por campanha (N+1) (`campaign.repository.ts:72`). |
| `CampaignRepository.findById` | `(campaignId: string, ownerId?: string)` | `Campaign \| null` | Busca com ou sem filtro de `owner_id` (`campaign.repository.ts:99`). |
| `CampaignRepository.requireOwned` | `(campaignId: string, ownerId: string)` | `Campaign` | Lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')` se ausente (`campaign.repository.ts:109`). |
| `CampaignRepository.create` | `(ownerId: string, data)` | `Campaign` | Gera UUID, insere em `campaigns` (`status='active'`) e cria linha vazia em `campaign_memory` (`campaign.repository.ts:117`). |
| `CampaignRepository.update` | `(campaignId: string, ownerId: string, data)` | `Campaign` | Mescla campos parciais sobre o registro atual e atualiza `updated_at` (`campaign.repository.ts:141`). |
| `CampaignRepository.saveSnapshot` | `(campaignId, ownerId, snapshotPayload, currentScenarioId?)` | `{ savedAt, campaignId }` | Serializa `{ ...snapshotPayload, savedAt }` em `campaigns.snapshot_json` (`campaign.repository.ts:179`). |
| `CampaignRepository.getMemory` | `(campaignId: string)` | `CampaignMemory` | Auto-cria linha vazia com `INSERT OR IGNORE` se inexistente (`campaign.repository.ts:201`). |
| `CampaignRepository.updateMemory` | `(campaignId: string, data)` | `CampaignMemory` | `INSERT ... ON CONFLICT(campaign_id) DO UPDATE` + atualiza `campaigns.updated_at` (`campaign.repository.ts:222`). |
| `CampaignRepository.listMilestones` | `(campaignId: string)` | `StoryMilestone[]` | Ordena por `order_index ASC` (`campaign.repository.ts:239`). |
| `CampaignRepository.createMilestone` | `(campaignId: string, data)` | `StoryMilestone` | Calcula `order_index = MAX(order_index) + 1` (ou `0`) e atualiza `campaigns.updated_at` (`campaign.repository.ts:246`). |
| `CampaignRepository.updateMilestone` | `(campaignId, milestoneId, data)` | `StoryMilestone` | Controla `completed_at` conforme transição de `isCompleted` (`campaign.repository.ts:265`). |
| `CampaignRepository.reorderMilestones` | `(campaignId, orderedIds: string[])` | `StoryMilestone[]` | Valida pertencimento e reindexa em transação `BEGIN/COMMIT/ROLLBACK`, anexando omitidos ao final (`campaign.repository.ts:306`). |
| `CampaignRepository.deleteMilestone` | `(campaignId, milestoneId)` | `{ deletedId: string }` | Remove sem reindexar `order_index` dos restantes; lança 404 se `changes === 0` (`campaign.repository.ts:337`). |

## Fluxo Principal

### Criação e preparação de campanha 🟢
1. Middleware `masterAuth` resolve `req.master` (`local-master-1` em `AUTH_MODE=local`) (`apps/server/src/app.ts:63-64`, `apps/server/src/middleware/master-identity.ts:18-28`).
2. `POST /api/campaigns` valida `req.body` com `CreateCampaignSchema` (`campaign.routes.ts:40`).
3. `CampaignRepository.create` gera UUID (`crypto.randomUUID()`), insere a campanha com `status = 'active'` e insere o registro inicial vazio em `campaign_memory` (`campaign.repository.ts:121-136`).
4. `buildCampaignDetail` carrega `requireOwned`, `listMilestones`, `getMemory`, `scenarios.listByCampaign`, `characters.listByCampaign` e `sessions.findActiveByCampaign`, montando o agregado `CampaignDetail` (`campaign.routes.ts:200-228`).
5. Rota emite log `campaign.created` e devolve HTTP `201` com `{ campaign: detail }` (`campaign.routes.ts:43-44`).

### Salvamento de snapshot 🟢
1. `POST /api/campaigns/:campaignId/snapshot` valida `req.body || {}` com `SaveSnapshotSchema` (`campaign.routes.ts:72`).
2. `requireOwned` confirma propriedade da campanha (`campaign.routes.ts:73`).
3. Rota coleta `milestones`, `memory`, `characters`, `currentScenarioId` (do body ou atual da campanha) e `sessionNotes` (`campaign.routes.ts:74-80`).
4. `CampaignRepository.saveSnapshot` grava `JSON.stringify({ ...snapshotPayload, savedAt: now })` em `campaigns.snapshot_json` e atualiza `current_scenario_id` e `updated_at` (`campaign.repository.ts:190-198`).
5. Rota emite log `campaign.snapshot_saved` e devolve `{ savedAt, campaignId }` (`campaign.routes.ts:87-88`).

## Fluxos Alternativos

- **Validação Zod inválida:** qualquer schema falhando lança `ZodError`, encaminhado via `next(err)` ao `errorHandler`, que responde `400 VALIDATION_ERROR` com `details` por campo (`campaign.routes.ts:45-47`, `utils/errors.ts:29-41`). 🟢
- **Campanha inexistente ou de outro Mestre:** `requireOwned` lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')` (`campaign.repository.ts:111-113`). 🟢
- **Query `status` inválida em `GET /campaigns`:** `CampaignStatusSchema.catch('active')` converte silenciosamente qualquer valor diferente de `'active'|'archived'` para `'active'` em vez de retornar 400 (`campaign.routes.ts:30`). 🟢
- **Linha ausente em `campaign_memory`:** `getMemory` faz recuperação defensiva via `INSERT OR IGNORE` retornando strings vazias em vez de falhar (`campaign.repository.ts:206-212`). 🟢
- **Marco não pertencente na reordenação:** `reorderMilestones` valida todos os IDs antes de abrir transação e lança `HttpError(400, 'VALIDATION_ERROR')` ao encontrar ID externo; se ocorrer erro SQL na escrita, executa `ROLLBACK` (`campaign.repository.ts:309-332`). 🟢
- **Marcos omitidos no `orderedIds`:** são preservados e anexados sequencialmente após os IDs fornecidos, evitando perda de ordem ou registros (`campaign.repository.ts:320-326`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`)** — persistência síncrona direta via prepared statements em `campaigns`, `story_milestones`, `campaign_memory`, além de contagens em `scenarios_2d` e `characters` (`campaign.repository.ts:2,77-82`). 🟢
- **`@rpg-game/shared`** — schemas Zod (`CreateCampaignSchema`, `UpdateCampaignSchema`, etc.) e tipos de domínio (`Campaign`, `CampaignDetail`, `CampaignContextPayload`, `StoryMilestone`, `CampaignMemory`) (`campaign.routes.ts:2-13`). 🟢
- **`ScenarioRepository` (`scenarios`)** — consultado por `buildCampaignDetail` e `GET /context` para listar cenários da campanha (`campaign.routes.ts:15,112,216`). 🟢
- **`CharacterRepository` (`characters`)** — consultado por `buildCampaignDetail`, `POST /snapshot` e `GET /context` para listar personagens da campanha (`campaign.routes.ts:16,77,111,217`). 🟢
- **`SessionEngine` (`sessions`)** — consultado por `buildCampaignDetail` via `findActiveByCampaign(campaignId)` para expor resumo da sessão ativa (`campaign.routes.ts:17,211`). 🟢
- **`HttpError` e `logger` (`server-core`)** — tratamento padronizado de erros HTTP e logging estruturado JSON (`campaign.repository.ts:9`, `campaign.routes.ts:18`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Injeção manual de dependências por factory (`createCampaignRoutes(deps)`) sem container DI | `apps/server/src/modules/campaigns/campaign.routes.ts:20-25`, `apps/server/src/app.ts:33-38,63-64` | 🟢 |
| Repositório SQLite síncrono direto sem ORM, mapeando `snake_case` → `camelCase` via `mapCampaign`/`mapMilestone` | `apps/server/src/modules/campaigns/campaign.repository.ts:42-67` | 🟢 |
| Agregação de leitura (`buildCampaignDetail` e `GET /context`) mantida na camada de rota em vez de um service dedicado | `apps/server/src/modules/campaigns/campaign.routes.ts:106-152,200-228` | 🟢 |
| `create()` insere `campaigns` e `campaign_memory` em dois statements separados sem `BEGIN/COMMIT` (diferente de `reorderMilestones`) | `apps/server/src/modules/campaigns/campaign.repository.ts:124-136,315-332` | 🟢 |
| `campaigns.current_scenario_id` modelado como `TEXT` sem `REFERENCES scenarios_2d(id)` para evitar ciclo de FK com `scenarios_2d.campaign_id` | `apps/server/src/db/migrations/001_initial_schema.sql:23,48` | 🟡 |
| `snapshot_json` armazenado como texto JSON na própria tabela `campaigns` (sobrescreve snapshot anterior, mantendo apenas o último) | `apps/server/src/modules/campaigns/campaign.repository.ts:190-196` | 🟢 |

## Estado Interno

O módulo `campaigns` é **stateless em memória** (`CampaignRepository` guarda apenas a referência `this.db`). Todo estado persistido reside em três tabelas SQLite (`001_initial_schema.sql:15-44`): 🟢

- **`campaigns`**: `id (PK)`, `owner_id (FK users.id)`, `title`, `theme`, `summary`, `basic_rules`, `status ('active'|'archived')`, `current_scenario_id (nullable, sem FK)`, `snapshot_json (nullable TEXT)`, `created_at`, `updated_at`. Índice `idx_campaigns_owner_status(owner_id, status)` (`001_initial_schema.sql:110`).
- **`story_milestones`**: `id (PK)`, `campaign_id (FK campaigns.id ON DELETE CASCADE)`, `order_index (INTEGER)`, `title`, `description`, `is_completed (0|1)`, `completed_at (nullable TEXT)`. Índice `idx_milestones_campaign_order(campaign_id, order_index)` (`001_initial_schema.sql:111`).
- **`campaign_memory`**: `campaign_id (PK, FK campaigns.id ON DELETE CASCADE)`, `lore_summary`, `private_notes`, `updated_at`.

Qualquer alteração em memória ou marcos atualiza também `campaigns.updated_at`, mantendo a ordenação da listagem (`ORDER BY updated_at DESC`) coerente com a atividade recente (`campaign.repository.ts:235,260,301,327,344`). 🟢

## Observabilidade

- **Logs emitidos via `logger.info` (`campaign.routes.ts`):** 🟢
  - `campaign.created` (`{ campaignId, ownerId }`) — linha 43
  - `campaign.updated` (`{ campaignId, status }`) — linha 63
  - `campaign.snapshot_saved` (`{ campaignId, savedAt }`) — linha 87
  - `campaign.memory_updated` (`{ campaignId }`) — linha 99
- **Lacuna de observabilidade:** mutações de marcos narrativos (`POST/PUT/PATCH/DELETE /milestones*`) não emitem eventos de log dedicados (`campaign.routes.ts:154-195`). 🟢
- **Métricas e traces:** inexistentes no módulo. 🟢

## Riscos e Lacunas

- 🟢 **Restauração de snapshot validada para evolução (ACH-05):** no código legado atual, `campaigns.snapshot_json` é gravado mas nunca exposto em API nem restaurado em nenhum fluxo (`campaign.repository.ts:179-199`, `campaign.routes.ts:70-92`). Decisão validada para evolução/reimplementação: implementar restauração efetiva do snapshot acionada explicitamente pelo Mestre (nunca automaticamente), validando versão e estrutura antes de restaurar, executando a operação em transação e preservando o estado anterior para recuperação ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-11]).
- 🟢 **Política de `privateNotes` e evolução do contexto da IA validada (Feature 002):** no código legado atual, `GET /campaigns/:campaignId/context` inclui `memory.privateNotes` incondicionalmente no `CampaignContextPayload` (`campaign.routes.ts:124`). Decisão validada para evolução/reimplementação: exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão) e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- 🟢 **Ausência de validação de `currentScenarioId` (ACH-07):** `PATCH /campaigns/:campaignId` e `POST /snapshot` permitem gravar ID de cenário inexistente ou de outra campanha (`campaign.repository.ts:155-174,187-196`, `001_initial_schema.sql:23`).
- 🟢 **Criação sem transação:** `create()` insere `campaigns` e `campaign_memory` em dois statements separados sem `BEGIN/COMMIT`; se a segunda inserção falhar, a campanha fica sem linha de memória até o primeiro `getMemory()` (mitigado pelo `INSERT OR IGNORE` em `getMemory`) (`campaign.repository.ts:124-136,206-212`).
- 🟢 **Contagem N+1 em `listByOwner`:** executa 3 queries adicionais por campanha retornada, sem paginação nem agregação em query única (`campaign.repository.ts:72-97`).
- 🟢 **Dependência circular lógica em `campaign.routes.ts`:** `campaign.routes.ts` depende de `SessionEngine` (`campaign.routes.ts:17,24,211`), enquanto `SessionEngine` depende de `CampaignRepository` (`session-engine.ts:20,88`) — funciona porque a injeção ocorre em níveis distintos (rotas vs. repositório) em `app.ts:33,37,64`.
