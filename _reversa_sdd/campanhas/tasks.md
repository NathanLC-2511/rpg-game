# Campanhas, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `campanhas` a partir do legado (`apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos Zod e tipos (`CampaignStatusSchema`, `CreateCampaignSchema`, `UpdateCampaignSchema`, `SaveSnapshotSchema`, `UpdateMemorySchema`, `CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema`, `Campaign`, `CampaignDetail`, `CampaignContextPayload`) disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:3-60`)
- [ ] Banco SQLite com `PRAGMA foreign_keys = ON` e schema das tabelas `users`, `campaigns`, `story_milestones`, `campaign_memory`, `scenarios_2d` e `characters` aplicado (`apps/server/src/db/migrations/001_initial_schema.sql:6-72`)
- [ ] Utilitários `HttpError`, `errorHandler`, `logger` e middleware `masterAuth` (`req.master`) disponíveis no `nucleo-servidor`
- [ ] Repositórios dependentes (`ScenarioRepository`, `CharacterRepository`) e `SessionEngine.findActiveByCampaign` disponíveis para compor `buildCampaignDetail` e `GET /context`

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar mapeadores de linha SQLite → domínio (`mapCampaign` e `mapMilestone`) e construtor `CampaignRepository(db)`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:11-70`
  - Critério de pronto: colunas `snake_case` convertidas para `camelCase` e `is_completed` (`0|1`) convertido para booleano em `StoryMilestone`.
  - Confiança: 🟢

- [ ] T-02, Implementar consultas de posse e listagem com contadores (`findById`, `requireOwned`, `listByOwner`)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:72-115`
  - Critério de pronto: `requireOwned` lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')` para ID inexistente ou de outro `owner_id`; `listByOwner` ordena por `updated_at DESC` e devolve `counts.{milestones,completedMilestones,scenarios,characters}`.
  - Confiança: 🟢

- [ ] T-03, Implementar criação e atualização parcial de campanhas (`create`, `update`)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:117-177`
  - Critério de pronto: `create` gera UUID, insere campanha com `status='active'` e linha vazia em `campaign_memory`; `update` aplica patch parcial preservando valores existentes (inclusive distinguindo `currentScenarioId: null` explícito de `undefined`) e atualiza `updated_at`.
  - Confiança: 🟢

- [ ] T-04, Implementar persistência de snapshot (`saveSnapshot`)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:179-199`
  - Critério de pronto: grava `{ ...snapshotPayload, savedAt }` serializado em `campaigns.snapshot_json`, atualiza `current_scenario_id` (quando fornecido) e `updated_at`, retornando `{ savedAt, campaignId }`.
  - Confiança: 🟢

- [ ] T-05, Implementar operações de memória da campanha (`getMemory` com auto-recuperação e `updateMemory` com UPSERT)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:201-237`
  - Critério de pronto: `getMemory` cria linha vazia via `INSERT OR IGNORE` se ausente; `updateMemory` usa `ON CONFLICT(campaign_id) DO UPDATE` e atualiza `campaigns.updated_at`.
  - Confiança: 🟢

- [ ] T-06, Implementar CRUD e reordenação transacional de marcos narrativos (`listMilestones`, `createMilestone`, `updateMilestone`, `reorderMilestones`, `deleteMilestone`)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:239-346`
  - Critério de pronto: criação usa `MAX(order_index)+1` (ou `0`); conclusão seta/limpa `completed_at`; reordenação valida pertencimento (400), executa `BEGIN/COMMIT/ROLLBACK` e anexa marcos omitidos ao final; exclusão responde 404 se `changes === 0`.
  - Confiança: 🟢

- [ ] T-07, Implementar agregador `buildCampaignDetail` e factory de rotas HTTP `createCampaignRoutes(deps)` com as 11 rotas
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.routes.ts:20-228`
  - Critério de pronto: todas as 11 rotas validam entrada via Zod, exigem `requireOwned` (exceto listagem/criação filtradas por `req.master.id`), registram `PUT /milestones/reorder` antes de `/:milestoneId`, emitem logs estruturados em criação/edição/snapshot/memória e propagam erros via `next(err)`.
  - Confiança: 🟢

- [ ] T-08, Avaliar e decidir correção de validação de `currentScenarioId` em `PATCH /campaigns/:campaignId` e `POST /snapshot` (ACH-07)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:155-174,187-196`
  - Critério de pronto: manter comportamento legado ou validar que `currentScenarioId` não-nulo pertence à campanha, conforme decisão de produto/migração.
  - Confiança: 🟡

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de criação, listagem com `counts`, detalhe `CampaignDetail`, edição e arquivamento/reativação de campanha (`master-api.test.ts`)
- [ ] TT-02, Teste de erro de validação (`400 VALIDATION_ERROR` para título < 3 chars ou `sessionNotes` > 4000 chars) e isolamento por dono (`404 NOT_FOUND` para campanha inexistente ou de outro Mestre)
- [ ] TT-03, Teste de fallback de `GET /api/campaigns?status=invalido` retornando campanhas `active`
- [ ] TT-04, Teste de salvamento de snapshot verificando persistência de `milestones`, `memory`, `characters`, `currentScenarioId`, `sessionNotes` e `savedAt` em `campaigns.snapshot_json`
- [ ] TT-05, Teste do ciclo de marcos narrativos (criar, concluir/reabrir `completedAt`, reordenar com e sem omissão de IDs, rejeitar ID de outra campanha com 400 e excluir)
- [ ] TT-06, Teste de `PUT /memory` e `GET /context` validando estrutura completa de `CampaignContextPayload`

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Criar tabelas `campaigns`, `story_milestones` e `campaign_memory` com índices `idx_campaigns_owner_status` e `idx_milestones_campaign_order` (`apps/server/src/db/migrations/001_initial_schema.sql:15-44,110-111`)
- [ ] TM-02, Garantir integridade de `campaign_memory` para eventuais campanhas importadas sem linha correspondente (coberto defensivamente por `INSERT OR IGNORE` em `getMemory`)

## Ordem Sugerida

1. **TM-01** (schema SQLite) + **T-01** (mapeadores e classe base) — sem eles nenhuma query executa.
2. **T-02** e **T-03** (CRUD e `requireOwned`) — `requireOwned` é pré-requisito para todas as sub-rotas e para os módulos `characters`, `scenarios` e `sessions`.
3. **T-04**, **T-05** e **T-06** (snapshot, memória e marcos) — independentes entre si após T-02/T-03.
4. **T-07** (rotas HTTP e `buildCampaignDetail`) — depende de T-01..T-06 e dos repositórios/engine injetados.
5. **TT-01..TT-06** — validação de regressão sobre todas as rotas e regras de negócio.
6. **T-08** — apenas após definição de escopo (preservar legado vs. endurecer integridade).

## Decisões Validadas pelo Stakeholder (🟢)

> Nenhuma lacuna pendente nesta unit após validação humana em 2026-12-04.

- **Restauração de snapshot (ACH-05) 🟢:** no código legado atual, `campaigns.snapshot_json` é apenas gravado (`campaign.repository.ts:179-199`); para evolução/reimplementação, implementar restauração efetiva do snapshot acionada explicitamente pelo Mestre (nunca automaticamente), validando versão e estrutura antes de restaurar, executando a operação em transação e preservando o estado anterior para recuperação ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-11]).
- **Privacidade e evolução de `GET /context` (Feature 002) 🟢:** no código legado atual, `GET /campaigns/:campaignId/context` inclui `memory.privateNotes` incondicionalmente (`campaign.routes.ts:124`); para evolução/reimplementação, exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão) e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
