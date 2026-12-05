# Memória da Campanha e Contexto para IA

> Especificação de requisitos da sub-unit `campanhas/memoria-e-contexto-ia` (módulo legado `apps/server/src/modules/campaigns`, com projeções em `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Sub-unit responsável por persistir e consultar a "Bíblia da Campanha" (`CampaignMemory`, composta por resumo de lore e notas secretas do Mestre), garantir sua disponibilidade defensiva e sigilo na visão pública de sessão ao vivo, além de montar o contrato estruturado `CampaignContextPayload` reservado para alimentar o futuro Assistente de IA (Feature 002). 🟢

## Responsabilidades

- Persistir e atualizar `loreSummary` (resumo narrativo do mundo) e `privateNotes` (segredos exclusivos do Mestre) vinculados 1:1 a cada campanha em `campaign_memory`, mantendo `campaigns.updated_at` sincronizado. 🟢
- Garantir leitura resiliente da memória via auto-criação defensiva (`INSERT OR IGNORE`) caso uma campanha exista sem linha correspondente em `campaign_memory`. 🟢
- Montar e expor o payload estruturado `CampaignContextPayload` via `GET /api/campaigns/:campaignId/context` reunindo campanha, memória, marcos narrativos, personagens e cenários 2D para consumo da futura Feature 002 (IA). 🟢
- Fornecer `CampaignMemory` para a visão agregada `CampaignDetail`, para gravação de snapshots (`campaigns.snapshot_json`) e para o estado exclusivo do Mestre em sessão ao vivo (`MasterSessionState`), mantendo `privateNotes` e `loreSummary` fora da projeção pública (`PublicSessionState`). 🟢

## Regras de Negócio

- **Isolamento por Mestre (RN-01):** `PUT /api/campaigns/:campaignId/memory` e `GET /api/campaigns/:campaignId/context` exigem autenticação via `masterAuth` e verificação de posse por `CampaignRepository.requireOwned(campaignId, req.master.id)`; campanha inexistente ou pertencente a outro Mestre retorna `404 NOT_FOUND` (`Campanha não encontrada.`) (`apps/server/src/app.ts:63-64`, `apps/server/src/modules/campaigns/campaign.routes.ts:96,108`, `apps/server/src/modules/campaigns/campaign.repository.ts:109-115`). 🟢
- **Relação 1:1 com ciclo de vida acoplado à campanha:** `campaign_memory.campaign_id` é chave primária e estrangeira referenciando `campaigns(id) ON DELETE CASCADE`; toda nova campanha nasce com linha vazia (`lore_summary = ''`, `private_notes = ''`) (`apps/server/src/db/migrations/001_initial_schema.sql:39-44`, `apps/server/src/modules/campaigns/campaign.repository.ts:131-136`). 🟢
- **Auto-criação defensiva em leitura (`getMemory`):** se nenhuma linha for encontrada em `campaign_memory` para o `campaignId` informado, `getMemory` executa `INSERT OR IGNORE INTO campaign_memory (...) VALUES (?, '', '', ?)` e devolve um objeto `CampaignMemory` vazio com o timestamp atual em vez de lançar erro (`apps/server/src/modules/campaigns/campaign.repository.ts:201-220`). 🟢
- **Substituição integral via UPSERT e propagação de `updated_at`:** `PUT /api/campaigns/:campaignId/memory` exige simultaneamente `loreSummary` e `privateNotes` (strings de 0 a 20.000 caracteres, sem `.trim()`), executa `INSERT ... ON CONFLICT(campaign_id) DO UPDATE` e atualiza `campaigns.updated_at` com o mesmo timestamp ISO (`packages/shared/src/schemas.ts:42-45`, `apps/server/src/modules/campaigns/campaign.repository.ts:222-237`). 🟢
- **Contrato estruturado reservado para Feature 002 (RN-03):** `GET /api/campaigns/:campaignId/context` retorna diretamente `CampaignContextPayload` (sem envelope wrapper) contendo projeções enxutas de `campaign`, `memory`, `milestones` (ordenados por `order_index ASC`), `characters` (com `attributes` e `notes`) e `scenarios` (`id`, `name`, `mode`, `tilesetTheme`). O endpoint ainda não possui consumidor ativo na UI nem integração de IA implementada; `AI_PROVIDER` e `AI_API_KEY` estão apenas reservados em `.env.example` (`apps/server/src/modules/campaigns/campaign.routes.ts:106-152`, `packages/shared/src/schemas.ts:344-376`, `apps/web/src/api/client.ts:94-95`, `.env.example:20-22`). 🟢
- **Sigilo na projeção pública vs. visibilidade para o Mestre (RN-06):** `SessionEngine.getPublicState` (`PublicSessionState`) nunca inclui `privateNotes` nem `loreSummary`, enquanto `SessionEngine.getMasterState` (`MasterSessionState`) anexa ambos a partir de `campaigns.getMemory(campaignId)` para emissão exclusiva na sala `session:<id>:master` (`apps/server/src/modules/sessions/session-engine.ts:664-752`, `apps/server/src/modules/sessions/session.gateway.ts:38-44`, `packages/shared/src/schemas.ts:292-328`). 🟢
- **Quebra prática do sigilo no handshake WebSocket (ACH-01 / RN-06 violável — decisão validada para evolução):** no código legado atual, apesar de `PublicSessionState` omitir `privateNotes` e `loreSummary`, `SessionGateway` aceita qualquer conexão declarando `auth.role = 'HOST_MASTER'` com `sessionId` ou `roomCode` público sem verificar credencial do Mestre, expondo `session:master_state` (e portanto `privateNotes`) a clientes não autorizados (`apps/server/src/modules/sessions/session.gateway.ts:101-136`). Decisão validada para evolução/reimplementação: proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e autenticação por cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]). 🟢
- **Política de envio de `privateNotes` para provedor de IA em nuvem (Feature 002 — decisão validada para evolução):** no código legado atual, `GET /api/campaigns/:campaignId/context` inclui `memory.privateNotes` incondicionalmente no `CampaignContextPayload` (`apps/server/src/modules/campaigns/campaign.routes.ts:122-125`). Decisão validada para evolução/reimplementação: exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão), além de implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]). 🟢
- **Atualização de memória sem broadcast em tempo real para sessão ativa:** `PUT /api/campaigns/:campaignId/memory` não notifica `SessionGateway.broadcastCampaignUpdate(campaignId)` (diferente de mutações de personagem em `apps/server/src/app.ts:72`), fazendo com que o `MasterSessionState` de uma sessão aberta só reflita a nova memória após outro evento de estado ou reconexão (`apps/server/src/app.ts:64`, `apps/server/src/modules/campaigns/campaign.routes.ts:20-25,94-104`). 🟢
- **Prevalência de rascunho local em falha de salvamento na UI (IR-16):** na preparação web (`CampaignPrepPage`), falhas ao chamar `PUT /memory` gravam `{ loreSummary, privateNotes }` em `localStorage` sob a chave `rpg_draft:memory:<campaignId>`; na abertura seguinte, esse rascunho sobrescreve incondicionalmente os dados retornados pelo servidor até novo salvamento bem-sucedido (`apps/web/src/pages/CampaignPrepPage.tsx:83-85,187-202`, `apps/web/src/utils/draftStorage.ts:1-25`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Atualizar (UPSERT) `loreSummary` e `privateNotes` da campanha e sincronizar `campaigns.updated_at` 🟢 | Must | `PUT /api/campaigns/:campaignId/memory` valida `UpdateMemorySchema` (≤ 20.000 chars cada), persiste via `ON CONFLICT(campaign_id) DO UPDATE`, atualiza `campaigns.updated_at`, registra log `campaign.memory_updated` e responde `200` com `{ memory }`. |
| RF-02 | Recuperar memória da campanha de forma resiliente com auto-criação defensiva 🟢 | Must | `CampaignRepository.getMemory(campaignId)` retorna a linha existente em `campaign_memory` ou, se ausente, executa `INSERT OR IGNORE` com strings vazias e retorna `CampaignMemory` válido sem erro. |
| RF-03 | Expor payload estruturado de contexto da campanha para a futura IA (Feature 002) 🟢 | Must | `GET /api/campaigns/:campaignId/context` valida posse da campanha e responde `200` com `CampaignContextPayload` contendo `campaign`, `memory`, `milestones`, `characters` e `scenarios`. |
| RF-04 | Isolar `privateNotes` e `loreSummary` da visão pública de sessão ao vivo e expô-los apenas em `MasterSessionState` 🟢 | Must | `getPublicState` retorna `PublicSessionState` sem `privateNotes` nem `loreSummary`; `getMasterState` retorna `MasterSessionState` contendo ambos para o painel do Mestre (`session:master_state`). |
| RF-05 | Incluir `CampaignMemory` em `CampaignDetail` e nos snapshots da campanha 🟢 | Should | `GET /api/campaigns/:campaignId`, `POST /api/campaigns`, `POST /api/campaigns/:campaignId/snapshot` e `SessionEngine.closeSession` consomem `getMemory(campaignId)` e incorporam a memória no retorno/snapshot. |
| RF-06 | Preservar rascunho local da Bíblia da Campanha no cliente em caso de erro de rede/servidor 🟢 | Could | Em erro na chamada `PUT /memory`, a interface salva `{ loreSummary, privateNotes }` em `localStorage` (`rpg_draft:memory:<campaignId>`) e limpa o rascunho após persistência confirmada (`CampaignPrepPage.tsx:83-85,193,197`, `draftStorage.ts:1-25`). |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Rotas `/memory` e `/context` exigem middleware `masterAuth` e checagem de propriedade (`requireOwned`) antes de ler ou gravar dados da campanha | `apps/server/src/app.ts:63-64`, `apps/server/src/modules/campaigns/campaign.routes.ts:96,108`, `apps/server/src/modules/campaigns/campaign.repository.ts:109-115` | 🟢 |
| Segurança | Limite explícito de 20.000 caracteres para `loreSummary` e 20.000 caracteres para `privateNotes` validado por Zod na borda HTTP, além de limite global de body JSON de 2 MB | `packages/shared/src/schemas.ts:42-45`, `apps/server/src/app.ts:41` | 🟢 |
| Segurança | Sigilo de `privateNotes` em projeção pública (`PublicSessionState`) e omissão do conteúdo da memória nos logs estruturados (`campaign.memory_updated` registra apenas `campaignId`) | `apps/server/src/modules/sessions/session-engine.ts:664-737`, `apps/server/src/modules/campaigns/campaign.routes.ts:99`, `apps/server/tests/realtime-session.test.ts:67-69` | 🟢 |
| Integridade | Restrição `PRIMARY KEY` + `FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE` com `PRAGMA foreign_keys = ON` ativo na conexão SQLite | `apps/server/src/db/migrations/001_initial_schema.sql:39-44`, `apps/server/src/db/database.ts:13` | 🟢 |
| Performance | Tempo de resposta de `GET /api/campaigns/:campaignId/context` validado em teste de integração local abaixo de 300 ms (5 consultas SQLite síncronas sem paginação) | `apps/server/tests/master-api.test.ts:115-119`, `apps/server/src/modules/campaigns/campaign.routes.ts:108-112` | 🟢 |
| Observabilidade | Atualização de memória emite evento estruturado JSON `campaign.memory_updated` (`level: info`, `service: rpg-game-server`, `campaignId`) | `apps/server/src/modules/campaigns/campaign.routes.ts:99`, `apps/server/src/utils/logger.ts:5-26` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Atualização de memória da campanha (PUT /memory) — feliz e falhas
Dado uma campanha existente pertencente ao Mestre autenticado
Quando envia PUT /api/campaigns/:campaignId/memory com loreSummary "O reino está sob névoa eterna." e privateNotes "O taverneiro é o espião secreto."
Então a API responde 200 com { memory } contendo ambos os textos e updatedAt atualizado
E a tabela campaigns tem seu campo updated_at atualizado com o mesmo timestamp
E o servidor emite o log estruturado campaign.memory_updated contendo apenas campaignId

Dado uma campanha existente pertencente ao Mestre autenticado
Quando envia PUT /api/campaigns/:campaignId/memory com privateNotes contendo 20001 caracteres ou omitindo o campo loreSummary
Então a API responde 400 com código VALIDATION_ERROR e detalhes por campo sem alterar campaign_memory nem campaigns.updated_at

Dado um campaignId inexistente ou pertencente a outro Mestre
Quando o Mestre envia PUT /api/campaigns/:campaignId/memory com payload válido
Então a API responde 404 com código NOT_FOUND e mensagem "Campanha não encontrada."

# Fluxo 2: Auto-criação defensiva em getMemory — feliz (ausência recuperada) e falha (posse/existência)
Dado uma campanha existente em campaigns cuja linha correspondente em campaign_memory foi removida ou não criada
Quando CampaignRepository.getMemory(campaignId) é executado (via GET /campaigns/:campaignId, GET /context ou getMasterState)
Então o repositório executa INSERT OR IGNORE criando uma linha vazia em campaign_memory e retorna { campaignId, loreSummary: "", privateNotes: "", updatedAt } sem lançar exceção

Dado uma chamada HTTP GET /api/campaigns/:campaignId/context para um campaignId inexistente
Quando a rota executa requireOwned antes de getMemory
Então a API responde 404 com código NOT_FOUND e nenhuma linha órfã é criada em campaign_memory

# Fluxo 3: Montagem de contexto para IA (GET /context) — feliz e falha
Dado uma campanha pertencente ao Mestre com memória, 2 marcos narrativos, 1 personagem e 2 cenários cadastrados
Quando o Mestre envia GET /api/campaigns/:campaignId/context
Então a API responde 200 diretamente com CampaignContextPayload contendo campaign (id, title, theme, summary, basicRules), memory (loreSummary, privateNotes), milestones ordenados por order_index ASC, characters (id, name, archetype, attributes, notes) e scenarios (id, name, mode, tilesetTheme)

Dado um campaignId inexistente ou pertencente a outro Mestre
Quando o Mestre envia GET /api/campaigns/:campaignId/context
Então a API responde 404 com código NOT_FOUND e mensagem "Campanha não encontrada."

# Fluxo 4: Sigilo em PublicSessionState vs. presença em MasterSessionState — feliz e risco conhecido
Dado uma sessão ao vivo ativa de uma campanha com privateNotes "SEGREDO_DO_MESTRE_XYZ" e loreSummary "Lore pública"
Quando um cliente TABLETOP_VIEW ou PLAYER recebe o evento session:state (PublicSessionState)
Então o payload JSON recebido não contém os campos privateNotes nem loreSummary nem a string "SEGREDO_DO_MESTRE_XYZ"
E o cliente HOST_MASTER recebe no evento session:master_state (MasterSessionState) privateNotes igual a "SEGREDO_DO_MESTRE_XYZ" e loreSummary igual a "Lore pública"

Dado uma sessão ao vivo ativa cujo roomCode é conhecido por terceiros (lacuna de segurança atual ACH-01)
Quando um cliente não autorizado abre WebSocket declarando auth { role: "HOST_MASTER", roomCode }
Então o comportamento legado atual entrega session:master_state com privateNotes (violação de RN-06 pendente de autenticação no handshake)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Persistência UPSERT da memória (`PUT /memory` + `campaigns.updated_at`) e leitura defensiva (`getMemory`) 🟢 | Must | Consumido em `buildCampaignDetail`, `POST /snapshot`, `SessionEngine.closeSession`, `SessionEngine.getMasterState` e `GET /context`; coberto em `master-api.test.ts` e `realtime-session.test.ts`. |
| Contrato de contexto para IA (`GET /context` → `CampaignContextPayload`) 🟢 | Must | Requisito central de domínio (RN-03) reservado para a Feature 002 (Assistente de IA); coberto por teste de contrato e latência (< 300 ms) em `master-api.test.ts:115-122`. |
| Segregação de `privateNotes` e `loreSummary` entre `PublicSessionState` e `MasterSessionState` 🟢 | Must | Requisito explícito de sigilo (RN-06), validado em `realtime-session.test.ts:67-69` e exibido na tela ao vivo do Mestre (`LiveSessionPage.tsx:346-354`). |
| Governança de privacidade para envio de `privateNotes` à IA em nuvem (opt-in explícito) e orçamento/sumarização/`recentEvents` no `CampaignContextPayload` 🟢 | Should | Ainda não implementado no legado (que inclui `privateNotes` por padrão sem limite de tokens); obrigatório antes de ativar a Feature 002 (`AI_PROVIDER`/`AI_API_KEY`) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]). |
| Broadcast em tempo real de `PUT /memory` para sessão ativa e reconciliação de rascunho local (`IR-16`) 🟡 | Could | Melhorias de consistência operacional; o fluxo atual tolera recarga manual ou próximo evento de estado. |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências, regras de negócio declaradas (RN-03, RN-06) e cobertura de testes (`master-api.test.ts`, `realtime-session.test.ts`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/campaigns/campaign.repository.ts` | `CampaignRepository` (`create`, `getMemory`, `updateMemory`, `requireOwned`, `listMilestones`), interface `MemoryRow` | 🟢 |
| `apps/server/src/modules/campaigns/campaign.routes.ts` | `createCampaignRoutes` (`PUT /campaigns/:campaignId/memory`, `GET /campaigns/:campaignId/context`, `POST /campaigns/:campaignId/snapshot`), `buildCampaignDetail` | 🟢 |
| `packages/shared/src/schemas.ts` | `UpdateMemorySchema`, `CampaignMemory`, `CampaignContextPayload`, `PublicSessionState`, `MasterSessionState`, `CampaignDetail` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabela `campaign_memory` (linhas 39–44) e tabela `campaigns` (linhas 15–27) | 🟢 |
| `apps/server/src/modules/sessions/session-engine.ts` | `SessionEngine` (`getPublicState`, `getMasterState`, `closeSession`) | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | `SessionGateway` (`broadcastState`, `setupHandlers`, salas `public` e `master`) | 🟢 |
| `apps/web/src/api/client.ts` | `masterApi.updateMemory`, `masterApi.getContext` | 🟢 |
| `apps/web/src/pages/CampaignPrepPage.tsx` | Aba `memory`, `loadCampaign` (draft `memory:<id>`), `handleSaveMemory` | 🟢 |
| `apps/web/src/pages/LiveSessionPage.tsx` | Renderização da área privada `state.privateNotes` (linhas 344–354) | 🟢 |
| `apps/server/tests/master-api.test.ts` | Teste de `PUT /memory` e `GET /context` com verificação de latência `< 300ms` (linhas 104–123) | 🟢 |
| `apps/server/tests/realtime-session.test.ts` | Teste de isolamento de `privateNotes` entre `session:master_state` e `session:state` (linhas 46–70) | 🟢 |
| `.env.example` | Variáveis reservadas `AI_PROVIDER` e `AI_API_KEY` (linhas 20–22) | 🟢 |
