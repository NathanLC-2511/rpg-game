# Memória da Campanha e Contexto para IA, Design Técnico

> Especificação de design técnico da sub-unit `campanhas/memoria-e-contexto-ia` (extraída de `apps/server/src/modules/campaigns`, `packages/shared/src/schemas.ts` e `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP (montados sob `/api` com middleware `masterAuth`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| PUT | `/api/campaigns/:campaignId/memory` | Path `campaignId: string`, Body `UpdateMemorySchema` (`{ loreSummary: string, privateNotes: string }`, cada campo ≤ 20.000 chars) | `{ memory: CampaignMemory }` | 200, 400, 401, 404 |
| GET | `/api/campaigns/:campaignId/context` | Path `campaignId: string` | `CampaignContextPayload` (objeto raiz sem envelope) | 200, 401, 404 |

> **Nota sobre contrato de saída:** `PUT /memory` retorna `{ memory }` (envelopado), enquanto `GET /context` retorna `CampaignContextPayload` diretamente na raiz do JSON (`apps/server/src/modules/campaigns/campaign.routes.ts:100,148`). 🟢

### Contratos de Dados (`packages/shared/src/schemas.ts`) 🟢

- **`UpdateMemorySchema` (`schemas.ts:42-45`):**
  ```ts
  z.object({
    loreSummary: z.string().max(20000),
    privateNotes: z.string().max(20000)
  })
  ```
- **`CampaignMemory` (`schemas.ts:225-230`):** `{ campaignId: string; loreSummary: string; privateNotes: string; updatedAt: string }`.
- **`CampaignContextPayload` (`schemas.ts:344-376`):**
  - `campaign`: `{ id, title, theme, summary, basicRules }` (omite `ownerId`, `status`, `currentScenarioId`, timestamps e `counts`).
  - `memory`: `{ loreSummary, privateNotes }` (omite `campaignId` e `updatedAt`).
  - `milestones`: `Array<{ id, orderIndex, title, description, isCompleted }>` (omite `campaignId` e `completedAt`).
  - `characters`: `Array<{ id, name, archetype, attributes, notes }>` (omite `campaignId`, `spriteId`, `posX`, `posY`, `updatedAt`).
  - `scenarios`: `Array<{ id, name, mode, tilesetTheme }>` (omite `campaignId`, dimensões, `backgroundImageUrl`, `layers`, `spawnPoints`, timestamps).
- **Segregação de estado em sessão ao vivo (`schemas.ts:292-328`):**
  - `PublicSessionState`: contém `sessionId`, `campaignId`, `campaignTitle`, `roomCode`, `inviteUrl`, `status`, `controlMode`, `activePlayerId`, `activeScenario`, `dynamicOverrides`, `tokens`, `participants`, `masterConnected`, `lastDiceRoll` — **exclui** `privateNotes` e `loreSummary`.
  - `MasterSessionState extends PublicSessionState`: acrescenta `privateNotes: string`, `loreSummary: string`, `milestones: StoryMilestone[]` e `recentEvents: SessionEventRecord[]`.

### Classes e Funções 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `CampaignRepository.getMemory` | `(campaignId: string)` | `CampaignMemory` | Lê `campaign_memory`; se ausente, auto-cria com `INSERT OR IGNORE` e retorna objeto vazio (`campaign.repository.ts:201-220`). |
| `CampaignRepository.updateMemory` | `(campaignId: string, data: { loreSummary: string; privateNotes: string })` | `CampaignMemory` | Executa `INSERT ... ON CONFLICT(campaign_id) DO UPDATE`, atualiza `campaigns.updated_at` e devolve `getMemory(campaignId)` (`campaign.repository.ts:222-237`). |
| `CampaignRepository.create` (efeito colateral) | `(ownerId: string, data)` | `Campaign` | Insere linha inicial vazia em `campaign_memory` logo após criar a campanha (`campaign.repository.ts:131-136`). |
| `SessionEngine.getPublicState` | `(sessionId: string)` | `PublicSessionState` | Projeção pública sem `privateNotes` nem `loreSummary` (`session-engine.ts:668-737`). |
| `SessionEngine.getMasterState` | `(sessionId: string)` | `MasterSessionState` | Estende `getPublicState` com `memory.privateNotes`, `memory.loreSummary`, `milestones` e `recentEvents` (`session-engine.ts:739-752`). |
| `masterApi.updateMemory` | `(campaignId: string, payload: { loreSummary: string; privateNotes: string })` | `Promise<{ memory: CampaignMemory }>` | Cliente HTTP com timeout de 5 s (`apps/web/src/api/client.ts:88-92`). |
| `masterApi.getContext` | `(campaignId: string)` | `Promise<CampaignContextPayload>` | Cliente HTTP reservado para Feature 002, ainda sem chamador na UI (`apps/web/src/api/client.ts:94-95`). |

## Fluxo Principal

### 1. Atualização da Memória (`PUT /api/campaigns/:campaignId/memory`) 🟢

1. Middleware `masterAuth` injeta `req.master` (`apps/server/src/app.ts:63-64`).
2. A rota executa `deps.campaigns.requireOwned(req.params.campaignId, req.master!.id)` para validar existência e posse (`campaign.routes.ts:96`).
3. `UpdateMemorySchema.parse(req.body)` valida presença e limite máximo de 20.000 caracteres para `loreSummary` e `privateNotes` (`campaign.routes.ts:97`, `schemas.ts:42-45`).
4. `CampaignRepository.updateMemory` gera `now = new Date().toISOString()` e executa `INSERT INTO campaign_memory ... ON CONFLICT(campaign_id) DO UPDATE SET lore_summary = excluded.lore_summary, private_notes = excluded.private_notes, updated_at = excluded.updated_at` (`campaign.repository.ts:223-233`).
5. Na sequência, executa `UPDATE campaigns SET updated_at = ? WHERE id = ?` com o mesmo `now`, garantindo que a campanha suba ao topo da listagem ordenada por `updated_at DESC` (`campaign.repository.ts:235,74`).
6. Recarrega e retorna o registro via `this.getMemory(campaignId)` (`campaign.repository.ts:236`).
7. A rota emite `logger.info('campaign.memory_updated', { campaignId })` e responde HTTP `200` com `{ memory }` (`campaign.routes.ts:99-100`).

### 2. Montagem do Contexto para IA (`GET /api/campaigns/:campaignId/context`) 🟢

1. Middleware `masterAuth` resolve `req.master` (`apps/server/src/app.ts:63-64`).
2. A rota valida posse com `const campaign = deps.campaigns.requireOwned(req.params.campaignId, req.master!.id)` (`campaign.routes.ts:108`).
3. Executa 4 consultas síncronas em SQLite (`campaign.routes.ts:109-112`):
   - `deps.campaigns.getMemory(campaign.id)` (com fallback defensivo `INSERT OR IGNORE`);
   - `deps.campaigns.listMilestones(campaign.id)` (ordenados por `order_index ASC`);
   - `deps.characters.listByCampaign(campaign.id)`;
   - `deps.scenarios.listByCampaign(campaign.id)`.
4. Projeta os dados no formato `CampaignContextPayload`, descartando metadados internos de banco/UI (como `layers`, `spawnPoints`, `posX`/`posY`, `ownerId`, `completedAt`) e preservando `memory.loreSummary` e `memory.privateNotes` (`campaign.routes.ts:114-146`).
5. Responde HTTP `200` diretamente com `payload` (`campaign.routes.ts:148`).

### 3. Distribuição Sigilosa na Sessão Ao Vivo 🟢

1. Em `SessionGateway.broadcastState(sessionId)` (`session.gateway.ts:38-47`), o servidor monta duas projeções independentes: `engine.getPublicState(sessionId)` e `engine.getMasterState(sessionId)`.
2. `session:state` (`PublicSessionState`, sem `privateNotes` nem `loreSummary`) é emitido apenas para a sala `session:<sessionId>:public` (`TABLETOP_VIEW` e `PLAYER`) (`session.gateway.ts:42,137-150`).
3. `session:master_state` (`MasterSessionState`, com `privateNotes` e `loreSummary` lidos via `campaigns.getMemory`) é emitido apenas para a sala `session:<sessionId>:master` (`HOST_MASTER`) (`session.gateway.ts:43,126-133`, `session-engine.ts:739-752`).
4. Na interface ao vivo (`LiveSessionPage.tsx:346-354`), o Mestre visualiza `state.privateNotes` no painel "Notas Secretas (Apenas Mestre)".

## Fluxos Alternativos

- **Linha ausente em `campaign_memory` durante leitura:** `getMemory` detecta `!row`, executa `INSERT OR IGNORE INTO campaign_memory (campaign_id, lore_summary, private_notes, updated_at) VALUES (?, '', '', ?)` e devolve `{ campaignId, loreSummary: '', privateNotes: '', updatedAt: now }` (`campaign.repository.ts:206-212`). 🟢
- **Campanha inexistente ou de outro Mestre:** `requireOwned` lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')`, tratado por `errorHandler` antes de qualquer leitura/escrita em `campaign_memory` (`campaign.repository.ts:109-115`, `utils/errors.ts:18-27`). 🟢
- **Payload inválido em `PUT /memory`:** ausência de `loreSummary` ou `privateNotes`, tipo não-string ou texto acima de 20.000 caracteres dispara `ZodError`, convertido em `400 VALIDATION_ERROR` com lista `details: [{ field, message }]` (`utils/errors.ts:29-41`). 🟢
- **Falha de rede ou timeout (5 s) no cliente web:** `CampaignPrepPage.handleSaveMemory` persiste `{ loreSummary, privateNotes }` em `localStorage` sob chave `memory:<campaignId>` via `saveDraft`; ao recarregar a página, `loadCampaign` carrega o rascunho local no lugar dos valores vindos da API até que um novo salvamento chame `clearDraft` (`apps/web/src/pages/CampaignPrepPage.tsx:83-85,187-202`, `apps/web/src/api/client.ts:11,51-54`). 🟢
- **Ausência de `loreSummary` na tela ao vivo:** embora `MasterSessionState` inclua `loreSummary`, `LiveSessionPage.tsx` renderiza apenas `state.privateNotes` e `state.milestones` (`apps/web/src/pages/LiveSessionPage.tsx:345-373`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`)** — leitura/escrita síncrona em `campaign_memory` e atualização de `campaigns.updated_at` (`campaign.repository.ts:2,201-237`). 🟢
- **`@rpg-game/shared`** — `UpdateMemorySchema`, `CampaignMemory`, `CampaignContextPayload`, `PublicSessionState`, `MasterSessionState` (`campaign.routes.ts:9,11`, `session-engine.ts:12,16`). 🟢
- **`ScenarioRepository` e `CharacterRepository`** — fornecem `listByCampaign(campaignId)` para compor `scenarios` e `characters` em `GET /campaigns/:campaignId/context` (`campaign.routes.ts:111-112`). 🟢
- **`SessionEngine` e `SessionGateway`** — consumidores da memória para `MasterSessionState`, snapshot de encerramento (`closeSession`) e segregação de broadcast (`session-engine.ts:640,741`, `session.gateway.ts:38-44`). 🟢
- **`masterAuth`, `HttpError`, `errorHandler` e `logger`** — autenticação da borda HTTP, respostas padronizadas de erro e log estruturado (`app.ts:63-64,85`, `campaign.routes.ts:18,99`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Tabela dedicada `campaign_memory` 1:1 com `campaign_id` como PK + FK `ON DELETE CASCADE` (separada de `campaigns` para isolar payloads longos de até 40 KB) | `apps/server/src/db/migrations/001_initial_schema.sql:39-44` | 🟢 |
| Auto-criação defensiva via `INSERT OR IGNORE` em `getMemory` para blindar leitores contra campanhas sem linha de memória | `apps/server/src/modules/campaigns/campaign.repository.ts:206-212` | 🟢 |
| UPSERT idempotente (`ON CONFLICT(campaign_id) DO UPDATE`) em `updateMemory` sem exigir checagem prévia de existência da linha em `campaign_memory` | `apps/server/src/modules/campaigns/campaign.repository.ts:224-233` | 🟢 |
| Agregação do `CampaignContextPayload` construída diretamente no handler HTTP de `GET /context` sem camada de serviço dedicada | `apps/server/src/modules/campaigns/campaign.routes.ts:106-152` | 🟢 |
| Projeção reduzida de `scenarios` e `characters` em `CampaignContextPayload` omitindo grades/pixels (`layers`, `spawnPoints`, `posX`/`posY`) para focar em contexto narrativo da IA | `apps/server/src/modules/campaigns/campaign.routes.ts:133-145` | 🟡 |
| `MasterSessionState extends PublicSessionState` (herança de interface em vez de tipos disjuntos): protege por convenção de método (`getPublicState` vs `getMasterState`), mas não impede em compilação atribuir `MasterSessionState` onde `PublicSessionState` é aceito | `packages/shared/src/schemas.ts:323-328`, `_reversa_sdd/domain.md:77` | 🟢 |
| Ausência de `.trim()` em `UpdateMemorySchema`, preservando formatação/indentação de texto livre do Mestre | `packages/shared/src/schemas.ts:42-45` | 🟡 |
| `updateMemory` executa UPSERT em `campaign_memory` e `UPDATE campaigns SET updated_at` em dois statements separados sem bloco `BEGIN/COMMIT` | `apps/server/src/modules/campaigns/campaign.repository.ts:224-235` | 🟢 |

## Estado Interno

A sub-unit é **stateless em memória** no backend; todo o estado reside no SQLite (`001_initial_schema.sql:39-44`): 🟢

- **Tabela `campaign_memory`:**
  - `campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE`
  - `lore_summary TEXT NOT NULL DEFAULT ''`
  - `private_notes TEXT NOT NULL DEFAULT ''`
  - `updated_at TEXT NOT NULL` (ISO-8601 UTC)
- **Efeito colateral em `campaigns`:** `campaigns.updated_at` é atualizado a cada `updateMemory` (`campaign.repository.ts:235`).
- **Cópias derivadas:**
  - `campaigns.snapshot_json` recebe uma cópia congelada de `memory` ao salvar snapshot manual ou encerrar sessão (`campaign.routes.ts:76`, `session-engine.ts:640`).
  - `localStorage` no navegador guarda rascunho temporário `rpg_draft:memory:<campaignId>` em falha de salvamento (`CampaignPrepPage.tsx:83,193,197`).

## Observabilidade

- **Log estruturado emitido:** `logger.info('campaign.memory_updated', { campaignId: req.params.campaignId })` em `apps/server/src/modules/campaigns/campaign.routes.ts:99`. 🟢
  - Propositadamente **não** inclui `loreSummary` nem `privateNotes` no payload de log, evitando vazamento de notas secretas em stdout/arquivos de log. 🟢
- **Lacunas de observabilidade:** `GET /api/campaigns/:campaignId/context` e a auto-criação defensiva em `getMemory` não emitem logs nem métricas (ex.: contagem de chamadas ou tamanho do payload de contexto). 🟢
- **Métricas e traces:** não implementados; apenas o teste de integração verifica latência local `< 300ms` para `GET /context` (`apps/server/tests/master-api.test.ts:115-119`). 🟢

## Riscos e Lacunas

- 🟢 **Política de privacidade para envio de `privateNotes` à IA em nuvem (Feature 002 — decisão validada para evolução):** no código legado atual, `GET /api/campaigns/:campaignId/context` expõe `memory.privateNotes` incondicionalmente no `CampaignContextPayload` (`campaign.routes.ts:124`). Decisão validada para evolução/reimplementação: exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem, não compartilhando informações privadas por padrão ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- 🟢 **Vazamento de `privateNotes` via handshake WebSocket sem autenticação (ACH-01 — decisão validada para evolução):** no código legado atual, qualquer cliente que conheça o `roomCode` ou `sessionId` pode conectar-se em `/session` com `auth: { role: 'HOST_MASTER', roomCode }` e receber `session:master_state` contendo `privateNotes` e `loreSummary` (`session.gateway.ts:101-136`). Decisão validada para evolução/reimplementação: proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e autenticação por cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).
- 🟢 **Orçamento de tokens e evolução do contrato da Feature 002 (decisão validada para evolução):** no código legado atual, o `CampaignContextPayload` não limita tamanho (podendo ultrapassar 40 KB apenas em `memory`) nem inclui eventos recentes da sessão (`campaign.routes.ts:106-152`). Decisão validada para evolução/reimplementação: implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- 🟢 **Ausência de atomicidade transacional em `updateMemory`:** `updateMemory` executa o UPSERT em `campaign_memory` e o `UPDATE campaigns SET updated_at` em dois statements separados sem bloco `BEGIN/COMMIT`, permitindo timestamps dessincronizados em falha intermediária (`campaign.repository.ts:224-235`).
- 🟢 **Dessincronia entre edição de memória e sessão ao vivo ativa:** `PUT /memory` não aciona `gateway.broadcastCampaignUpdate(campaignId)` (`app.ts:64,72`, `campaign.routes.ts:94-104`), logo edições na Bíblia não aparecem imediatamente no painel `LiveSessionPage` já aberto.
- 🟢 **`getMemory` chamado fora de `requireOwned`:** se invocado diretamente com um `campaignId` inexistente sob `PRAGMA foreign_keys = ON` (`database.ts:13`), `INSERT OR IGNORE INTO campaign_memory` **não** suprime a violação de chave estrangeira no SQLite (`node:sqlite`), lançando `Error: FOREIGN KEY constraint failed` (`ERR_SQLITE_ERROR`, errcode `787`) (`campaign.repository.ts:206-212`). Nas rotas HTTP atuais, isso é prevenido por `requireOwned` (`campaign.routes.ts:96,108`).
- 🟢 **Sobrescrita silenciosa por rascunho local (`IR-16`):** `CampaignPrepPage` prioriza incondicionalmente o rascunho em `localStorage` (`rpg_draft:memory:<campaignId>`) sobre a resposta do servidor sem comparar timestamps (`CampaignPrepPage.tsx:83-85`, `draftStorage.ts:1-25`), podendo mascarar atualizações mais recentes feitas em outra aba/dispositivo.
