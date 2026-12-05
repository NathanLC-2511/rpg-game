# Marcos Narrativos, Design Técnico

> Especificação de design técnico da sub-unit `campanhas/marcos-narrativos` (caso de uso de `apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP (sob `/api`, protegidos por `masterAuth` + `requireOwned`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/campaigns/:campaignId/milestones` | `CreateMilestoneSchema` (`title`, `description?`) | `{ milestone: StoryMilestone }` | 201, 400, 401, 404 |
| PUT | `/api/campaigns/:campaignId/milestones/reorder` | `ReorderMilestonesSchema` (`orderedIds: string[]`) | `{ milestones: StoryMilestone[] }` | 200, 400, 401, 404 |
| PATCH | `/api/campaigns/:campaignId/milestones/:milestoneId` | `UpdateMilestoneSchema` (`title?`, `description?`, `isCompleted?`) | `{ milestone: StoryMilestone }` | 200, 400, 401, 404 |
| DELETE | `/api/campaigns/:campaignId/milestones/:milestoneId` | Path `campaignId`, `milestoneId` | `{ deletedId: string }` | 200, 401, 404 |

> A rota `PUT .../milestones/reorder` deve preceder as rotas parametrizadas `.../milestones/:milestoneId` (`campaign.routes.ts:165-195`). 🟢

### Funções e Métodos (`campaign.repository.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `mapMilestone` | `(row: MilestoneRow)` | `StoryMilestone` | Converte `snake_case` → `camelCase` e `is_completed === 1` → `boolean` (`campaign.repository.ts:57-67`). |
| `CampaignRepository.listMilestones` | `(campaignId: string)` | `StoryMilestone[]` | `SELECT * FROM story_milestones WHERE campaign_id = ? ORDER BY order_index ASC` (`campaign.repository.ts:239-244`). |
| `CampaignRepository.createMilestone` | `(campaignId: string, data: { title, description? })` | `StoryMilestone` | Gera UUID, calcula `nextIndex = MAX(order_index) + 1` (ou `0`), insere e toca `campaigns.updated_at` (`campaign.repository.ts:246-263`). |
| `CampaignRepository.updateMilestone` | `(campaignId, milestoneId, data)` | `StoryMilestone` | Atualiza campos informados; calcula `completed_at` conforme `data.isCompleted`; toca `campaigns.updated_at` (`campaign.repository.ts:265-304`). |
| `CampaignRepository.reorderMilestones` | `(campaignId: string, orderedIds: string[])` | `StoryMilestone[]` | Valida pertencimento, abre transação `BEGIN/COMMIT/ROLLBACK`, reatribui `order_index` e anexa omitidos (`campaign.repository.ts:306-335`). |
| `CampaignRepository.deleteMilestone` | `(campaignId: string, milestoneId: string)` | `{ deletedId: string }` | Deleta filtrado por `(id, campaign_id)`; lança 404 se `changes === 0`; toca `campaigns.updated_at` (`campaign.repository.ts:337-346`). |

## Fluxo Principal

### Reordenação transacional de marcos (`PUT .../milestones/reorder`) 🟢
1. Rota valida posse da campanha com `deps.campaigns.requireOwned(campaignId, req.master!.id)` (`campaign.routes.ts:167`).
2. Rota valida `req.body` com `ReorderMilestonesSchema` (`orderedIds: string[]`, mínimo 1 elemento) (`campaign.routes.ts:168`).
3. `reorderMilestones` carrega `existing = this.listMilestones(campaignId)` e monta `existingSet` (`campaign.repository.ts:307-308`).
4. Percorre `orderedIds`; se qualquer `id` não existir em `existingSet`, lança `HttpError(400, 'VALIDATION_ERROR', ...)` antes de abrir transação (`campaign.repository.ts:309-313`).
5. Executa `BEGIN`, atualiza `order_index = idx` (`0..orderedIds.length-1`) para cada ID informado, e em seguida atribui índices sequenciais aos marcos de `existing` ausentes de `orderedIds` (`campaign.repository.ts:315-326`).
6. Atualiza `campaigns.updated_at = now` e executa `COMMIT`, retornando `this.listMilestones(campaignId)` (`campaign.repository.ts:327-334`).

### Conclusão/Reabertura de marco (`PATCH .../milestones/:milestoneId`) 🟢
1. Rota valida posse da campanha e `UpdateMilestoneSchema` (`campaign.routes.ts:178-179`).
2. `updateMilestone` busca o marco por `(id, campaign_id)`; se ausente, lança `404 NOT_FOUND` (`campaign.repository.ts:270-276`).
3. Se `data.isCompleted !== undefined`, define `is_completed = 1|0` e `completed_at = ISO-8601 | null`; caso contrário preserva os valores atuais (`campaign.repository.ts:278-284`).
4. Persiste `UPDATE story_milestones`, atualiza `campaigns.updated_at` e retorna o registro relido (`campaign.repository.ts:286-303`).

## Fluxos Alternativos

- **Falha SQL durante reordenação:** o bloco `catch` executa `this.db.exec('ROLLBACK')` e relança o erro para o `errorHandler` (`campaign.repository.ts:329-332`). 🟢
- **IDs duplicados em `orderedIds`:** não há checagem de unicidade no array (`packages/shared/src/schemas.ts:58-60`); o último índice vence no `UPDATE` em loop, podendo deixar lacunas na numeração de `order_index` (`campaign.repository.ts:318`). 🟢
- **Exclusão de marco intermediário:** remove a linha sem compactar os `order_index` remanescentes; a ordenação continua válida por `ORDER BY order_index ASC`, mas a sequência fica com saltos até a próxima reordenação (`campaign.repository.ts:337-345`). 🟢
- **Acesso a marco de outra campanha:** `WHERE id = ? AND campaign_id = ?` garante que o marco não seja localizado e responde `404 NOT_FOUND` (`campaign.repository.ts:271,339`). 🟢

## Dependências

- **`CampaignRepository.requireOwned`** — garante isolamento de campanha antes de qualquer mutação de marco (`campaign.routes.ts:156,167,178,189`). 🟢
- **`node:sqlite` (`DatabaseSync`)** — prepared statements e controle transacional manual (`BEGIN/COMMIT/ROLLBACK`). 🟢
- **`@rpg-game/shared`** — `CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema`, `StoryMilestone`. 🟢
- **`HttpError` (`server-core`)** — sinalização de `400 VALIDATION_ERROR` e `404 NOT_FOUND`. 🟢
- **Consumidores indiretos:** `buildCampaignDetail`, `POST /snapshot`, `GET /context` e `SessionEngine.getMasterState` leem `listMilestones(campaignId)` (`campaign.routes.ts:75,110,214`, `session-engine.ts:742`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Armazenar `is_completed` como `INTEGER (0\|1)` no SQLite e converter para `boolean` no mapeador | `001_initial_schema.sql:35`, `campaign.repository.ts:64,278` | 🟢 |
| Reordenação tolerante a listas parciais (anexa marcos omitidos ao final em vez de rejeitar) | `apps/server/src/modules/campaigns/campaign.repository.ts:319-326` | 🟢 |
| Sem constraint `UNIQUE(campaign_id, order_index)` no SQLite, simplificando updates in-place durante `reorderMilestones` sem colisões intermediárias | `apps/server/src/db/migrations/001_initial_schema.sql:29-37` | 🟡 |
| Propagação de `campaigns.updated_at` em cada escrita de marco para manter ordenação recente das campanhas | `apps/server/src/modules/campaigns/campaign.repository.ts:260,301,327,344` | 🟢 |

## Estado Interno

Stateless em memória. Persistido na tabela `story_milestones` (`001_initial_schema.sql:29-37`): 🟢
- `id TEXT PRIMARY KEY` (UUID v4)
- `campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE`
- `order_index INTEGER NOT NULL`
- `title TEXT NOT NULL`
- `description TEXT NOT NULL DEFAULT ''`
- `is_completed INTEGER NOT NULL DEFAULT 0`
- `completed_at TEXT` (ISO-8601 ou `NULL`)
- Índice: `idx_milestones_campaign_order ON story_milestones(campaign_id, order_index)` (`001_initial_schema.sql:111`).

## Observabilidade

- As 4 rotas de marcos (`campaign.routes.ts:154-195`) **não** emitem chamadas `logger.info`. 🟢
- Erros de validação e não encontrado passam pelo `errorHandler` central (`apps/server/src/utils/errors.ts:17-69`), que **não** emite chamadas `logger.error` mesmo em erros `500 INTERNAL_ERROR` (`errors.ts:62-68`). 🟢

## Riscos e Lacunas

- 🟢 **IDs duplicados em `orderedIds`:** `ReorderMilestonesSchema` (`packages/shared/src/schemas.ts:58-60`) não valida unicidade dos elementos, permitindo sobrescritas repetidas e saltos nos índices durante `reorderMilestones` (`campaign.repository.ts:318`).
- 🟢 **Ausência de `UPDATE` em tempo real à sessão ativa:** diferentemente de `characters` (que aciona `onCharacterChanged` em `app.ts:72`), alterar/concluir um marco via REST não dispara broadcast automático de `session:master_state` para uma sessão ao vivo aberta (`app.ts:64`, `campaign.routes.ts:20-25,154-195`); a UI do painel ao vivo (`LiveSessionPage.tsx:356-373`) só reflete mudanças após novo evento ou reconexão.
- 🟡 **Requisito RN-02 (mínimo de 1 marco):** não há validação impedindo campanha sem marcos (`campaign.repository.ts:117-139,337-346`, `session-engine.ts:188-221`); decisão de produto pendente em `campanhas/questions.md` (`Q-CAMP-03`).
