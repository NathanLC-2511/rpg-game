# Marcos Narrativos, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a sub-unit `campanhas/marcos-narrativos` a partir do legado (`apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Unit pai `campanhas/` com `CampaignRepository.requireOwned` e tabela `campaigns` disponíveis
- [ ] Tabela `story_milestones` e índice `idx_milestones_campaign_order(campaign_id, order_index)` criados (`001_initial_schema.sql:29-37,111`)
- [ ] Schemas `CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema` e interface `StoryMilestone` disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:47-60,215-223`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar mapeador `mapMilestone(row)` e listagem ordenada `listMilestones(campaignId)`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:57-67,239-244`
  - Critério de pronto: retorna `StoryMilestone[]` ordenado por `order_index ASC` com `isCompleted` como booleano (`is_completed === 1`).
  - Confiança: 🟢

- [ ] T-02, Implementar criação de marco `createMilestone(campaignId, data)` com cálculo incremental de `order_index`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:246-263`
  - Critério de pronto: primeiro marco recebe `order_index = 0`, subsequentes recebem `MAX(order_index) + 1`, `is_completed = 0`, `completed_at = NULL`, e `campaigns.updated_at` é atualizado.
  - Confiança: 🟢

- [ ] T-03, Implementar atualização parcial e controle de conclusão `updateMilestone(campaignId, milestoneId, data)`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:265-304`
  - Critério de pronto: lança `404 NOT_FOUND` se `(milestoneId, campaignId)` não existir; seta `completed_at = ISO-8601` ao concluir, `null` ao reabrir, e preserva `completed_at` se `isCompleted` for omitido; atualiza `campaigns.updated_at`.
  - Confiança: 🟢

- [ ] T-04, Implementar reordenação transacional `reorderMilestones(campaignId, orderedIds)`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:306-335`
  - Critério de pronto: rejeita com `400 VALIDATION_ERROR` antes da transação se qualquer ID não pertencer à campanha; atualiza `order_index` em `BEGIN/COMMIT/ROLLBACK` atribuindo `0..n-1` aos fornecidos e anexando omitidos ao final; atualiza `campaigns.updated_at`.
  - Confiança: 🟢

- [ ] T-05, Implementar exclusão `deleteMilestone(campaignId, milestoneId)`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:337-346`
  - Critério de pronto: remove apenas quando `id` e `campaign_id` correspondem, lança `404 NOT_FOUND` se `changes === 0`, atualiza `campaigns.updated_at` e retorna `{ deletedId }`.
  - Confiança: 🟢

- [ ] T-06, Registrar as 4 rotas HTTP de marcos em `createCampaignRoutes` respeitando precedência de `/reorder` antes de `/:milestoneId`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.routes.ts:154-195`
  - Critério de pronto: rotas `POST /milestones` (201), `PUT /milestones/reorder` (200), `PATCH /milestones/:milestoneId` (200) e `DELETE /milestones/:milestoneId` (200) exigem `requireOwned` e validam body com Zod.
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de criação sequencial (`orderIndex` 0, 1, 2), conclusão (`completedAt != null`) e reabertura (`completedAt == null`)
- [ ] TT-02, Teste de erro ao editar/excluir marco inexistente ou de outra campanha (`404 NOT_FOUND`) e ao enviar `orderedIds` com ID externo (`400 VALIDATION_ERROR`)
- [ ] TT-03, Teste de reordenação parcial verificando anexação determinística de marcos omitidos ao final da lista
- [ ] TT-04, Teste garantindo que `PUT /campaigns/:id/milestones/reorder` não é interceptado pela rota parametrizada `/:milestoneId`

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Aplicar DDL da tabela `story_milestones` com `FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE` e índice `idx_milestones_campaign_order` (`001_initial_schema.sql:29-37,111`)

## Ordem Sugerida

1. **TM-01** + **T-01** — tabela e leitura ordenada.
2. **T-02**, **T-03**, **T-04**, **T-05** — mutações do repositório.
3. **T-06** — exposição das rotas HTTP na ordem correta.
4. **TT-01..TT-04** — bateria de testes de integração.

## Lacunas Pendentes (🔴)

Nenhuma lacuna 🔴 exclusiva desta sub-unit; pontos inferidos (🟡) sobre obrigatoriedade de ≥ 1 marco (RN-02) e validação de IDs duplicados em `orderedIds` estão documentados em `campanhas/questions.md` (`Q-CAMP-03`) e `campanhas/marcos-narrativos/design.md`.
