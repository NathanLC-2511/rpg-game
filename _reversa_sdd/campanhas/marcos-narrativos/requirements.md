# Marcos Narrativos

> Especificação de requisitos da sub-unit `campanhas/marcos-narrativos` (caso de uso do módulo `apps/server/src/modules/campaigns`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Gerencia a sequência ordenada de etapas narrativas obrigatórias (`StoryMilestone`) de uma campanha, permitindo ao Mestre criar, editar, concluir/reabrir, reordenar em transação e excluir marcos, alimentando tanto a preparação quanto a visão privada do Mestre ao vivo (`MasterSessionState.milestones`) e o contexto reservado à IA. 🟢

## Responsabilidades

- Manter lista ordenada de marcos narrativos por `order_index ASC` isolada por `campaign_id`. 🟢
- Inserir novos marcos no final da sequência atual (`MAX(order_index) + 1`, ou `0` quando vazia). 🟢
- Controlar a marcação de conclusão (`isCompleted`) registrando ou limpando `completed_at`. 🟢
- Reordenar marcos de forma atômica validando pertencimento à campanha e preservando eventuais marcos omitidos. 🟢
- Excluir marcos da campanha e propagar atualização de `campaigns.updated_at` em toda mutação. 🟢

## Regras de Negócio

- **Posse obrigatória da campanha:** todas as operações sobre marcos validam previamente `requireOwned(campaignId, req.master.id)`, retornando `404 NOT_FOUND` se a campanha não existir ou pertencer a outro Mestre (`campaign.routes.ts:156,167,178,189`). 🟢
- **Validação de campos do marco:** `title` obrigatório com 2–120 caracteres (trimmed); `description` opcional até 1000 caracteres (trimmed, padrão `''`) (`packages/shared/src/schemas.ts:47-56`). 🟢
- **Indexação na criação:** o primeiro marco recebe `order_index = 0`; os seguintes recebem `MAX(order_index) + 1`, iniciando com `is_completed = 0` e `completed_at = NULL` (`campaign.repository.ts:248-258`). 🟢
- **Semântica de `completed_at`:** em `PATCH`, se `isCompleted === true`, grava `completed_at = now` (ISO-8601); se `isCompleted === false`, grava `completed_at = NULL`; se `isCompleted` for omitido (`undefined`), preserva tanto `is_completed` quanto `completed_at` existentes (`campaign.repository.ts:278-284`). 🟢
- **Reordenação com anexação de omitidos:** `orderedIds` exige ao menos 1 ID (`min(1)`). Todos os IDs devem pertencer à campanha — caso contrário responde `400 VALIDATION_ERROR` antes de alterar o banco. Os IDs informados recebem índices `0..n-1`; marcos da campanha ausentes de `orderedIds` são anexados ao final na sua ordem anterior (`campaign.repository.ts:306-335`). 🟢
- **Exclusão sem reindexação:** `deleteMilestone` remove a linha sem compactar `order_index` dos marcos restantes; se `changes === 0`, responde `404 NOT_FOUND` (`Marco narrativo não encontrado.`) (`campaign.repository.ts:337-346`). 🟢
- **Ordem não imposta na conclusão:** nenhuma regra impede concluir um marco posterior antes de concluir marcos anteriores (a ordenação é guia visual/narrativo) (`campaign.repository.ts:265-304`). 🟢
- **Zero marcos permitido (RN-02 parcial):** a criação de campanha, o início de sessão e a exclusão do último marco não bloqueiam listas vazias (`campaign.repository.ts:117-139,337-346`, `session-engine.ts:188-221`). 🟢
- **Sigilo na sessão ao vivo (RN-06):** marcos nunca são expostos em `PublicSessionState`; aparecem apenas em `MasterSessionState` e `CampaignDetail` / `CampaignContextPayload` (`session-engine.ts:668-750`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Criar marco narrativo ao final da lista da campanha 🟢 | Must | `POST /api/campaigns/:campaignId/milestones` atribui `orderIndex = max + 1` (ou `0`), `isCompleted = false`, `completedAt = null` e responde `201`. |
| RF-02 | Atualizar título, descrição ou estado de conclusão de um marco 🟢 | Must | `PATCH /api/campaigns/:campaignId/milestones/:milestoneId` atualiza campos informados, ajusta `completedAt` somente quando `isCompleted` é enviado e atualiza `campaigns.updated_at`. |
| RF-03 | Reordenar marcos narrativos da campanha de forma atômica 🟢 | Must | `PUT /api/campaigns/:campaignId/milestones/reorder` valida pertencimento, aplica `order_index` em transação e retorna lista reordenada. |
| RF-04 | Excluir marco narrativo da campanha 🟢 | Should | `DELETE /api/campaigns/:campaignId/milestones/:milestoneId` remove o marco, atualiza `campaigns.updated_at` e retorna `{ deletedId }`. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Integridade | Reordenação de múltiplos marcos ocorre sob transação explícita `BEGIN / COMMIT / ROLLBACK`, impedindo estados parcialmente reindexados | `apps/server/src/modules/campaigns/campaign.repository.ts:315-332` | 🟢 |
| Segurança | Autorização de posse da campanha aplicada em todas as 4 rotas de marcos via `masterAuth` + `requireOwned` | `apps/server/src/modules/campaigns/campaign.routes.ts:154-195` | 🟢 |
| Integridade | Exclusão de campanha propaga remoção dos marcos via `ON DELETE CASCADE` e índice composto `(campaign_id, order_index)` acelera ordenação | `apps/server/src/db/migrations/001_initial_schema.sql:31,111` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Criação e conclusão de marco (feliz e falha)
Dado uma campanha existente pertencente ao Mestre sem marcos
Quando o Mestre envia POST /api/campaigns/:campaignId/milestones com title "Chegada à Taverna"
Então a API responde 201 com orderIndex 0, isCompleted false e completedAt null

Dado o marco criado
Quando o Mestre envia PATCH /api/campaigns/:campaignId/milestones/:milestoneId com { "isCompleted": true }
Então a API responde 200 com isCompleted true e completedAt preenchido com timestamp ISO-8601

Dado um milestoneId inexistente ou de outra campanha
Quando o Mestre envia PATCH /api/campaigns/:campaignId/milestones/:milestoneId com { "isCompleted": true }
Então a API responde 404 com código NOT_FOUND e mensagem "Marco narrativo não encontrado."

# Fluxo 2: Reordenação transacional (feliz e falha)
Dado uma campanha com marcos [M1, M2, M3] nas posições 0, 1 e 2
Quando o Mestre envia PUT /api/campaigns/:campaignId/milestones/reorder com { "orderedIds": ["M3", "M1"] }
Então a API responde 200 com [M3 (0), M1 (1), M2 (2)], preservando o marco omitido M2 ao final

Dado uma campanha com marcos [M1, M2]
Quando o Mestre envia PUT /api/campaigns/:campaignId/milestones/reorder com { "orderedIds": ["M1", "id-de-outra-campanha"] }
Então a API responde 400 com código VALIDATION_ERROR e nenhuma posição existente é alterada

# Fluxo 3: Exclusão de marco (feliz e falha)
Dado um marco M1 pertencente à campanha do Mestre
Quando o Mestre envia DELETE /api/campaigns/:campaignId/milestones/M1
Então a API responde 200 com { "deletedId": "M1" } e o marco deixa de constar em listMilestones

Dado um milestoneId inexistente na campanha
Quando o Mestre envia DELETE /api/campaigns/:campaignId/milestones/:milestoneId
Então a API responde 404 com código NOT_FOUND
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Criação, listagem ordenada e conclusão de marcos (`createMilestone`, `listMilestones`, `updateMilestone`) 🟢 | Must | Usados na preparação (`CampaignPrepPage`), ao vivo (`LiveSessionPage` via `MasterSessionState`) e no contexto da IA; cobertos em `master-api.test.ts`. |
| Reordenação transacional (`reorderMilestones`) 🟢 | Must | Garante ordem narrativa consistente sem corromper `order_index`; coberto em `master-api.test.ts`. |
| Exclusão de marcos (`deleteMilestone`) 🟢 | Should | Necessária na manutenção do roteiro durante preparação, com menor frequência de chamada. |
| Validação de ≥ 1 marco obrigatório por campanha 🟡 | Won't (no legado) | Não implementada no código atual apesar de citada em RN-02. |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências e presença de testes.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/campaigns/campaign.repository.ts` | `mapMilestone`, `listMilestones`, `createMilestone`, `updateMilestone`, `reorderMilestones`, `deleteMilestone` | 🟢 |
| `apps/server/src/modules/campaigns/campaign.routes.ts` | Rotas `POST/PUT/PATCH/DELETE /campaigns/:campaignId/milestones*` | 🟢 |
| `packages/shared/src/schemas.ts` | `CreateMilestoneSchema`, `UpdateMilestoneSchema`, `ReorderMilestonesSchema`, `StoryMilestone` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabela `story_milestones` e índice `idx_milestones_campaign_order` (`L29-L37,L111`) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Testes de criação, conclusão e reordenação de marcos | 🟢 |
