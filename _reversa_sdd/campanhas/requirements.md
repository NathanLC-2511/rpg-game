# Campanhas

> Especificação de requisitos da unit de módulo `campanhas` (módulo legado `apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-units de casos de uso: `campanhas/marcos-narrativos/` e `campanhas/memoria-e-contexto-ia/`.

## Visão Geral

Agregado raiz do domínio do RPG Game responsável pelo ciclo de vida de campanhas isoladas por Mestre (`owner_id`), agregação de detalhes de preparação (`CampaignDetail`), gravação de snapshots de progresso, marcos narrativos ordenados, memória da campanha (Bíblia/notas privadas) e montagem do payload de contexto reservado à futura IA. 🟢

## Responsabilidades

- Criar, listar (por status `active` ou `archived`), consultar em detalhe e atualizar metadados de campanhas pertencentes ao Mestre autenticado. 🟢
- Garantir isolamento lógico por dono (`owner_id`) em todas as operações de leitura e escrita via `requireOwned`. 🟢
- Montar a visão agregada `CampaignDetail` reunindo campanha, marcos narrativos, memória, cenários 2D, personagens e resumo da sessão ativa. 🟢
- Persistir snapshots do estado da campanha (`snapshot_json`) com atualização opcional de `current_scenario_id`. 🟢
- Orquestrar os subdomínios de marcos narrativos (`story_milestones`) e memória/contexto para IA (`campaign_memory` e `GET /campaigns/:campaignId/context`). 🟢

## Regras de Negócio

- **Isolamento por Mestre (RN-01):** toda operação sobre campanha exige correspondência entre `campaigns.id` e `campaigns.owner_id = req.master.id`; inexistência ou pertencimento a outro Mestre responde `404 NOT_FOUND` (`Campanha não encontrada.`), sem distinguir os dois casos (`campaign.repository.ts:109-115`). 🟢
- **Inicialização atômica lógica de memória:** ao criar uma campanha, o status inicial é sempre `'active'`, `current_scenario_id` e `snapshot_json` iniciam `NULL` e um registro vazio correspondente é inserido em `campaign_memory` (`campaign.repository.ts:124-136`). 🟢
- **Listagem filtrada com fallback:** `GET /campaigns` aceita `?status=active|archived`; valores ausentes ou inválidos caem silenciosamente em `'active'` via `.catch('active')`, ordenados por `updated_at DESC`, acompanhados de contagens agregadas (`milestones`, `completedMilestones`, `scenarios`, `characters`) (`campaign.routes.ts:30`, `campaign.repository.ts:72-97`). 🟢
- **Arquivamento reversível (IR-08):** arquivar uma campanha altera apenas `status` para `'archived'` via `PATCH /campaigns/:campaignId`; nenhum registro filho é excluído e o retorno para `'active'` é permitido (`campaign.repository.ts:141-177`). 🟢
- **Validação de campos da campanha:** `title` exige 3–100 caracteres (trimmed), `theme` exige 2–60 caracteres (trimmed), `summary` até 2000 caracteres (padrão `''`), `basicRules` até 4000 caracteres (padrão `''`) (`packages/shared/src/schemas.ts:21-35`). 🟢
- **Snapshot apenas de escrita (ACH-05):** `POST /campaigns/:campaignId/snapshot` grava em `campaigns.snapshot_json` um JSON contendo `milestones`, `memory`, `characters`, `currentScenarioId`, `sessionNotes` (≤ 4000 chars) e `savedAt`, podendo atualizar `current_scenario_id`; entretanto, nenhum fluxo no código lê ou restaura `snapshot_json` (`campaign.routes.ts:70-92`, `campaign.repository.ts:179-199`). 🟢
- **Referência de cenário sem validação de pertencimento (ACH-07):** `PATCH /campaigns/:campaignId` e `POST /campaigns/:campaignId/snapshot` aceitam qualquer `currentScenarioId: string | null` sem verificar se o cenário existe ou pertence à campanha, pois não há chave estrangeira no SQLite (`campaign.repository.ts:155-174,187-196`, `001_initial_schema.sql:23`, `packages/shared/src/schemas.ts:34,38`). 🟢
- **Ausência de exclusão física de campanha:** não existe endpoint `DELETE /campaigns/:campaignId`; a desativação ocorre exclusivamente por arquivamento (`campaign.routes.ts:20-198`). 🟢
- **Ausência de exigência mínima de marcos (RN-02 parcial):** embora o domínio conceitue campanhas com marcos ordenados, nenhuma regra bloqueia criar campanha ou iniciar sessão com zero marcos (`campaign.repository.ts:117-139`, `session-engine.ts:188-221`). 🟢
- **Restauração por snapshot (decisão validada para evolução — ACH-05):** no código legado atual, `campaigns.snapshot_json` é apenas gravado e não possui endpoint nem fluxo de restauração (`campaign.repository.ts:179-199`, `campaign.routes.ts:70-92`); para evolução/reimplementação, implementar restauração efetiva do snapshot acionada explicitamente pelo Mestre (nunca automaticamente), validando versão e estrutura antes de restaurar, executando a operação em transação e preservando o estado anterior para recuperação ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-11]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listar campanhas do Mestre por status (`active` ou `archived`) com contadores de marcos, cenários e personagens 🟢 | Must | `GET /api/campaigns` retorna apenas campanhas do `owner_id` autenticado no status solicitado, ordenadas por `updated_at DESC`, com `counts`. |
| RF-02 | Criar nova campanha com título, tema, resumo e regras básicas, inicializando sua memória vazia 🟢 | Must | `POST /api/campaigns` valida payload via Zod, persiste campanha `active` + registro em `campaign_memory` e retorna HTTP `201` com `CampaignDetail`. |
| RF-03 | Consultar detalhe completo de uma campanha (`CampaignDetail`) 🟢 | Must | `GET /api/campaigns/:campaignId` retorna campanha, `milestones`, `memory`, `scenarios`, `characters` e `activeSession` (ou `null`) apenas para o dono. |
| RF-04 | Atualizar metadados, cenário atual ou status (`active`/`archived`) de uma campanha 🟢 | Must | `PATCH /api/campaigns/:campaignId` aplica atualização parcial preservando campos omitidos e atualiza `updated_at`. |
| RF-05 | Salvar snapshot de progresso da campanha 🟢 | Should | `POST /api/campaigns/:campaignId/snapshot` serializa `milestones`, `memory`, `characters`, `currentScenarioId`, `sessionNotes` e `savedAt` em `snapshot_json` e retorna `{ savedAt, campaignId }`. |
| RF-06 | Gerenciar marcos narrativos ordenados da campanha (criar, editar/concluir, reordenar e excluir) 🟢 | Must | Rotas `/milestones*` validam posse da campanha e mantêm `order_index` consistente (detalhado em `campanhas/marcos-narrativos/`). |
| RF-07 | Manter memória da campanha (`loreSummary` e `privateNotes`) e expor contexto estruturado para IA 🟢 | Must | `PUT /memory` faz upsert e `GET /context` retorna `CampaignContextPayload` (detalhado em `campanhas/memoria-e-contexto-ia/`). |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Todas as rotas de campanha exigem middleware `masterAuth` e checagem de propriedade por `owner_id` (`requireOwned`) antes de ler ou mutar qualquer recurso | `apps/server/src/app.ts:63-64`, `apps/server/src/modules/campaigns/campaign.repository.ts:109-115` | 🟢 |
| Segurança | Entrada validada na borda com schemas Zod e limites explícitos de tamanho (até 20.000 chars em memória e 4.000 em regras/notas de sessão) | `packages/shared/src/schemas.ts:21-60`, `apps/server/src/modules/campaigns/campaign.routes.ts:40,61,72,97,157,168,179` | 🟢 |
| Integridade | Operação de reordenação de marcos executada em transação explícita `BEGIN / COMMIT / ROLLBACK`; deleções em cascata habilitadas por `PRAGMA foreign_keys = ON` | `apps/server/src/modules/campaigns/campaign.repository.ts:315-332`, `apps/server/src/db/database.ts:13` | 🟢 |
| Observabilidade | Mutações principais emitem logs estruturados JSON (`campaign.created`, `campaign.updated`, `campaign.snapshot_saved`, `campaign.memory_updated`) | `apps/server/src/modules/campaigns/campaign.routes.ts:43,63,87,99` | 🟢 |
| Performance | Listagem de campanhas executa 3 queries de contagem por campanha retornada (padrão N+1 síncrono em SQLite local, sem paginação) | `apps/server/src/modules/campaigns/campaign.repository.ts:72-97` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Criação de campanha (feliz e falha)
Dado um Mestre autenticado via masterAuth
Quando envia POST /api/campaigns com title "Crônicas de Valória" e theme "Fantasia Medieval"
Então a API responde 201 com CampaignDetail contendo status "active", memory vazia, milestones vazios e activeSession nulo

Dado um Mestre autenticado
Quando envia POST /api/campaigns com title "Ab" (menor que 3 caracteres)
Então a API responde 400 com código VALIDATION_ERROR e nenhum registro é criado em campaigns ou campaign_memory

# Fluxo 2: Consulta e isolamento por dono (feliz e falha)
Dado uma campanha existente pertencente ao Mestre A
Quando o Mestre A envia GET /api/campaigns/:campaignId
Então a API responde 200 com CampaignDetail contendo milestones, memory, scenarios, characters e activeSession

Dado uma campanha existente pertencente ao Mestre A (ou um campaignId inexistente)
Quando o Mestre B envia GET /api/campaigns/:campaignId
Então a API responde 404 com código NOT_FOUND e mensagem "Campanha não encontrada."

# Fluxo 3: Arquivamento e listagem por status (feliz e falha/fallback)
Dado uma campanha ativa pertencente ao Mestre
Quando o Mestre envia PATCH /api/campaigns/:campaignId com { "status": "archived" }
Então a campanha passa para status "archived", deixa de aparecer em GET /api/campaigns e passa a aparecer em GET /api/campaigns?status=archived

Dado um parâmetro de query inválido GET /api/campaigns?status=deletada
Quando o servidor processa a listagem
Então o schema aplica fallback para "active" e retorna apenas campanhas ativas do Mestre

# Fluxo 4: Salvamento de snapshot (feliz e falha)
Dado uma campanha pertencente ao Mestre com marcos, memória e personagens
Quando envia POST /api/campaigns/:campaignId/snapshot com sessionNotes "Fim do ato 1"
Então a API grava snapshot_json com milestones, memory, characters, currentScenarioId, sessionNotes e savedAt, e responde 200 com { savedAt, campaignId }

Dado uma campanha pertencente ao Mestre
Quando envia POST /api/campaigns/:campaignId/snapshot com sessionNotes excedendo 4000 caracteres
Então a API responde 400 com código VALIDATION_ERROR sem alterar snapshot_json
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| CRUD e isolamento de campanhas (`requireOwned`, `listByOwner`, `create`, `update`, `buildCampaignDetail`) 🟢 | Must | Agregado raiz consumido pelos módulos `characters`, `scenarios`, `sessions` e pelas páginas `CampaignsPage` e `CampaignPrepPage`; coberto por `master-api.test.ts`. |
| Marcos narrativos ordenados (`milestones`) 🟢 | Must | Parte central da preparação e do painel ao vivo (`MasterSessionState.milestones`); coberto por `master-api.test.ts`. |
| Memória da campanha e `GET /context` 🟢 | Must | Necessário para notas do Mestre ao vivo (`MasterSessionState`) e contrato de integração da feature 002 (IA); coberto por `master-api.test.ts`. |
| Salvamento de snapshot (`POST /snapshot`) 🟢 | Should | Chamado no encerramento de sessão e botão "Salvar progresso", mas ainda sem rotina de restauração (`ACH-05`). |
| Arquivamento reversível (`status: archived`) 🟢 | Should | Importante para organização de múltiplas campanhas, sem impacto em fluxos críticos da sessão ao vivo. |
| Validação de pertencimento de `currentScenarioId` em `PATCH`/`snapshot` 🟡 | Could | Ausente no legado (`ACH-07`); atualmente mitigada apenas pelo comportamento da UI. |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e presença de testes (`apps/server/tests/master-api.test.ts`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/campaigns/campaign.repository.ts` | `CampaignRepository` (`listByOwner`, `findById`, `requireOwned`, `create`, `update`, `saveSnapshot`, `getMemory`, `updateMemory`, `listMilestones`, `createMilestone`, `updateMilestone`, `reorderMilestones`, `deleteMilestone`) | 🟢 |
| `apps/server/src/modules/campaigns/campaign.routes.ts` | `createCampaignRoutes`, `buildCampaignDetail` | 🟢 |
| `packages/shared/src/schemas.ts` | `CampaignStatusSchema`, `CreateCampaignSchema`, `UpdateCampaignSchema`, `SaveSnapshotSchema`, `UpdateMemorySchema`, `CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema`, `Campaign`, `CampaignDetail`, `CampaignContextPayload` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabelas `campaigns`, `story_milestones`, `campaign_memory` e índices `idx_campaigns_owner_status`, `idx_milestones_campaign_order` (`L15-L44,L110-L111`) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Testes de integração de criação, listagem, detalhamento, snapshot, memória, contexto e marcos | 🟢 |
