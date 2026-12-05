# Memória da Campanha e Contexto para IA, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a sub-unit `campanhas/memoria-e-contexto-ia` a partir do legado (`apps/server/src/modules/campaigns`, `packages/shared/src/schemas.ts` e projeções em `apps/server/src/modules/sessions`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos `UpdateMemorySchema`, `CampaignMemory`, `CampaignContextPayload`, `PublicSessionState` e `MasterSessionState` disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:42-45,225-230,292-328,344-376`)
- [ ] Banco SQLite aberto com `PRAGMA foreign_keys = ON` e tabelas `campaigns`, `campaign_memory`, `story_milestones`, `characters` e `scenarios_2d` criadas (`apps/server/src/db/database.ts:13`, `apps/server/src/db/migrations/001_initial_schema.sql:15-72`)
- [ ] `CampaignRepository.requireOwned`, `CampaignRepository.listMilestones`, `CharacterRepository.listByCampaign` e `ScenarioRepository.listByCampaign` implementados
- [ ] Middleware `masterAuth`, `HttpError`, `errorHandler` e `logger` disponíveis no núcleo do servidor

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Definir schema de validação `UpdateMemorySchema` e interfaces `CampaignMemory` e `CampaignContextPayload` no pacote compartilhado
  - Origem no legado: `packages/shared/src/schemas.ts:42-45,225-230,344-376`
  - Critério de pronto: `UpdateMemorySchema` exige `loreSummary` e `privateNotes` como strings de até 20.000 caracteres (sem `.trim()`); interfaces `CampaignMemory` e `CampaignContextPayload` exportadas com exatamente os campos documentados em `design.md`.
  - Confiança: 🟢

- [ ] T-02, Garantir inicialização da linha vazia em `campaign_memory` na criação de campanha e implementar leitura defensiva `CampaignRepository.getMemory`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:35-40,131-136,201-220`
  - Critério de pronto: `create()` insere linha inicial vazia (`lore_summary=''`, `private_notes=''`); `getMemory(campaignId)` retorna a linha existente mapeada para `camelCase` ou, se ausente, executa `INSERT OR IGNORE INTO campaign_memory` e devolve `CampaignMemory` vazio sem falhar.
  - Confiança: 🟢

- [ ] T-03, Implementar persistência UPSERT `CampaignRepository.updateMemory` com atualização de `campaigns.updated_at`
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:222-237`
  - Critério de pronto: `updateMemory` executa `INSERT ... ON CONFLICT(campaign_id) DO UPDATE`, atualiza `campaigns.updated_at` com o mesmo timestamp ISO e retorna o `CampaignMemory` persistido via `getMemory(campaignId)`.
  - Confiança: 🟢

- [ ] T-04, Implementar rota HTTP `PUT /api/campaigns/:campaignId/memory` com validação de posse, schema Zod e log sem dados sensíveis
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.routes.ts:94-104`
  - Critério de pronto: rota protegida por `masterAuth` + `requireOwned` (`404 NOT_FOUND` para campanha alheia/inexistente), valida body com `UpdateMemorySchema` (`400 VALIDATION_ERROR`), chama `updateMemory`, emite `logger.info('campaign.memory_updated', { campaignId })` sem logar conteúdo textual e responde `200` com `{ memory }`.
  - Confiança: 🟢

- [ ] T-05, Implementar rota HTTP `GET /api/campaigns/:campaignId/context` agregando `CampaignContextPayload` para a Feature 002 (IA)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.routes.ts:106-152`
  - Critério de pronto: rota protegida por `masterAuth` + `requireOwned`, consulta `getMemory`, `listMilestones`, `characters.listByCampaign` e `scenarios.listByCampaign`, monta a projeção enxuta `CampaignContextPayload` e responde `200` diretamente com o payload raiz (sem wrapper).
  - Confiança: 🟢

- [ ] T-06, Garantir segregação de sigilo entre `PublicSessionState` e `MasterSessionState` no consumo de memória em tempo real
  - Origem no legado: `apps/server/src/modules/sessions/session-engine.ts:664-752`, `apps/server/src/modules/sessions/session.gateway.ts:38-47`, `packages/shared/src/schemas.ts:292-328`
  - Critério de pronto: `getPublicState` nunca inclui `privateNotes` nem `loreSummary` em `session:state` (`session:<id>:public`); `getMasterState` anexa ambos a partir de `campaigns.getMemory` exclusivamente em `session:master_state` (`session:<id>:master`).
  - Confiança: 🟢

- [ ] T-07, Integrar cliente HTTP (`masterApi.updateMemory`, `masterApi.getContext`) e fluxo de edição/rascunho local da Bíblia da Campanha na UI
  - Origem no legado: `apps/web/src/api/client.ts:88-95`, `apps/web/src/pages/CampaignPrepPage.tsx:83-85,187-202,543-600`, `apps/web/src/utils/draftStorage.ts:1-25`, `apps/web/src/pages/LiveSessionPage.tsx:344-354`
  - Critério de pronto: aba "Bíblia da Campanha" carrega/salva `loreSummary` e `privateNotes`, guarda rascunho `rpg_draft:memory:<campaignId>` em `localStorage` em falhas e limpa ao persistir; `LiveSessionPage` exibe `state.privateNotes` na seção privada do Mestre.
  - Confiança: 🟢

- [ ] T-08, Avaliar envelopamento transacional de `updateMemory` e broadcast de atualização para sessão ao vivo ativa
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.repository.ts:224-235`, `apps/server/src/modules/campaigns/campaign.routes.ts:94-104`, `apps/server/src/app.ts:72`
  - Critério de pronto: decidir se `updateMemory` será envolvido em `BEGIN/COMMIT` e se `PUT /memory` acionará `gateway.broadcastCampaignUpdate(campaignId)` para atualizar `LiveSessionPage` em tempo real.
  - Confiança: 🟡

- [ ] T-09, Implementar política de privacidade de `privateNotes` (opt-in explícito), orçamento de tokens, sumarização automática e `recentEvents` em `GET /context` antes de conectar provedor de IA em nuvem (Feature 002 — evolução validada)
  - Origem no legado: `apps/server/src/modules/campaigns/campaign.routes.ts:122-125`, `.env.example:20-22`, `_reversa_sdd/domain.md:36,87` (no legado atual, `privateNotes` é incluído por padrão sem orçamento de tokens nem `recentEvents`)
  - Critério de pronto: exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão) e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Teste do happy path de `PUT /api/campaigns/:campaignId/memory` e `GET /api/campaigns/:campaignId/context` validando persistência de `loreSummary`/`privateNotes`, atualização de `campaigns.updated_at`, estrutura completa de `CampaignContextPayload` e latência `< 300ms` (`apps/server/tests/master-api.test.ts:104-123`)
- [ ] TT-02, Teste dos casos de erro em `/memory` e `/context`: `400 VALIDATION_ERROR` para strings > 20.000 caracteres ou campos ausentes (`loreSummary`/`privateNotes`), e `404 NOT_FOUND` para campanha inexistente ou pertencente a outro Mestre
- [ ] TT-03, Teste da auto-criação defensiva em `CampaignRepository.getMemory`: apagar manualmente a linha em `campaign_memory` de uma campanha válida e confirmar que `getMemory` (e `GET /context`) recria via `INSERT OR IGNORE` retornando strings vazias sem exceção
- [ ] TT-04, Teste de sigilo em sessão ao vivo confirmando ausência de `privateNotes` e `loreSummary` em `session:state` (`PublicSessionState`) e presença em `session:master_state` (`MasterSessionState`) (`apps/server/tests/realtime-session.test.ts:46-70`)
- [ ] TT-05, Teste verificando que o log `campaign.memory_updated` não expõe o texto de `loreSummary` nem de `privateNotes`

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Criar tabela `campaign_memory` com `campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE`, `lore_summary TEXT NOT NULL DEFAULT ''`, `private_notes TEXT NOT NULL DEFAULT ''` e `updated_at TEXT NOT NULL` (`apps/server/src/db/migrations/001_initial_schema.sql:39-44`)
- [ ] TM-02, Ao migrar bases existentes com campanhas sem registro em `campaign_memory`, executar backfill idempotente (`INSERT OR IGNORE`) ou contar com a auto-criação defensiva de `getMemory` (`apps/server/src/modules/campaigns/campaign.repository.ts:206-212`)

## Ordem Sugerida

1. **TM-01** (schema `campaign_memory`) + **T-01** (schemas Zod e interfaces compartilhadas) — estabelecem contrato de dados e persistência.
2. **T-02** e **T-03** (`getMemory` defensivo e `updateMemory` UPSERT) — camada de repositório da memória.
3. **T-04** e **T-05** (rotas HTTP `PUT /memory` e `GET /context`) — dependem de T-01..T-03 e dos repositórios de cenários/personagens.
4. **T-06** (projeções `PublicSessionState` vs. `MasterSessionState`) — garante sigilo em tempo real ao consumir `getMemory`.
5. **T-07** (integração UI e rascunho local) + **TT-01..TT-05** (validação automatizada de contrato, sigilo e resiliência).
6. **T-08** (melhoria de consistência inferida) e **T-09** (evolução validada pelo stakeholder para Feature 002 — Pergunta 12, além da autenticação WS `HOST_MASTER` validada na Pergunta 1).

## Decisões Validadas pelo Stakeholder (🟢)

> Nenhuma lacuna pendente nesta sub-unit após validação humana em 2026-12-04.

- **Política de envio de `privateNotes` para provedor de IA em nuvem (Feature 002) 🟢:** no código legado atual, `GET /api/campaigns/:campaignId/context` inclui `memory.privateNotes` incondicionalmente (`campaign.routes.ts:124`); para evolução/reimplementação, exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem, não compartilhando informações privadas por padrão ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
- **Autenticação do papel `HOST_MASTER` no WebSocket (ACH-01 / RN-06) 🟢:** no código legado atual, `SessionGateway` aceita `auth.role = 'HOST_MASTER'` sem credencial (`session.gateway.ts:101-136`); para evolução/reimplementação, proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).
- **Orçamento de tokens e escopo final da Feature 002 🟢:** no código legado atual, `CampaignContextPayload` não possui limite de tokens nem eventos de sessão (`campaign.routes.ts:106-152`); para evolução/reimplementação, implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).
