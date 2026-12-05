# Campanhas, Lacunas e Perguntas para Validação Humana

> Consolidação de lacunas (🔴) e inferências críticas (🟡) da unit `campanhas` (`apps/server/src/modules/campaigns`) que exigem decisão de produto ou técnica antes de evoluções/reimplementação.
> Escala de confiança: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## Perguntas Validadas pelo Stakeholder (🟢)

### Q-CAMP-01 — Semântica de restauração de `snapshot_json` (ACH-05) 🟢
- **Contexto no código:** `POST /api/campaigns/:campaignId/snapshot` e `SessionEngine.closeSession()` gravam um JSON completo (`milestones`, `memory`, `characters`, `currentScenarioId`, `sessionNotes` — no endpoint HTTP — ou `sessionId` — em `closeSession` — e `savedAt`) em `campaigns.snapshot_json` (`campaign.repository.ts:179-199`, `campaign.routes.ts:70-92`, `session-engine.ts:634-645`). Entretanto, nenhuma rota ou método lê essa coluna no código legado atual — ao reabrir a campanha, a UI carrega diretamente o estado vivo das tabelas.
- **Pergunta:** O snapshot deve passar a suportar **restauração efetiva** (sobrescrevendo marcos, memória, personagens e posições de volta ao ponto salvo) ou foi concebido apenas como **registro histórico / auditoria** do último ponto salvo?
- **Impacto:** Define se será necessário um endpoint `POST /campaigns/:id/snapshot/restore` (e eventual tabela de histórico `campaign_snapshots` em vez de sobrescrever a coluna única `snapshot_json`).
- **Status:** ✅ Respondida
- **Resposta:** Implementar restauração efetiva do snapshot, acionada explicitamente pelo Mestre (nunca automaticamente). Validar versão e estrutura antes de restaurar, executar a operação em transação e preservar o estado anterior para recuperação ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-11]).

### Q-CAMP-02 — Envio de `privateNotes` no payload de contexto para IA (`GET /context`) 🟢
- **Contexto no código:** `GET /api/campaigns/:campaignId/context` retorna `CampaignContextPayload` contendo `memory.privateNotes` em texto claro no código legado atual (`campaign.routes.ts:106-152`), reservado para o futuro assistente de IA em nuvem (feature 002, `.env.example` com `AI_PROVIDER` / `AI_API_KEY`).
- **Pergunta:** Ao integrar o provedor de IA em nuvem, `privateNotes` deve ser enviado por padrão no prompt, ser opt-in por requisição (ex.: flag `includePrivateNotes`), ou permanecer estritamente local?
- **Impacto:** Contrato de `CampaignContextPayload` e política de privacidade de segredos do Mestre (RN-03 vs. RN-06).
- **Status:** ✅ Respondida
- **Resposta:** (a) Exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão). (b) Implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]).

---

## Pontos Inferidos para Confirmação (🟡)

### Q-CAMP-03 — Obrigatoriedade de pelo menos 1 marco narrativo (RN-02) 🟡
- **Contexto no código:** `requirements.md` da feature 001 declara que "toda campanha possui lista ordenada de marcos", mas o backend (`CampaignRepository.create`) e `SessionEngine.startSession` permitem campanhas e sessões com 0 marcos (`campaign.repository.ts:117-139`, `session-engine.ts:188-221`).
- **Pergunta:** Zero marcos deve continuar permitido (comportamento atual) ou iniciar uma sessão deve exigir ao menos 1 marco cadastrado?

### Q-CAMP-04 — Validação de pertencimento de `currentScenarioId` (ACH-07) 🟡
- **Contexto no código:** `PATCH /api/campaigns/:campaignId` e `POST /api/campaigns/:campaignId/snapshot` gravam `currentScenarioId` sem verificar se o cenário existe ou pertence à campanha, e a coluna não possui FK (`campaign.repository.ts:155-174`, `001_initial_schema.sql:23`).
- **Pergunta:** Devemos endurecer a API para rejeitar com `400` ou `404` qualquer `currentScenarioId` não-nulo que não pertença à campanha?

### Q-CAMP-05 — Exclusão física de campanhas arquivadas 🟡
- **Contexto no código:** Não existe rota `DELETE /api/campaigns/:campaignId`; o ciclo de vida atual oferece apenas arquivamento reversível (`status = 'archived'`).
- **Pergunta:** A ausência de exclusão definitiva é intencional (proteção contra perda de campanhas) ou deve haver exclusão definitiva para campanhas já arquivadas?
