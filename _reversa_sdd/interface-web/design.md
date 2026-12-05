# Interface Web (Painel do Mestre), Design Técnico

> Especificação de design técnico da unit de módulo `interface-web` (módulo legado `apps/web/src`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-units de casos de uso: `interface-web/editor-cenarios-2d/` e `interface-web/painel-ao-vivo/`.

## Interface

### Proxy de Desenvolvimento (`apps/web/vite.config.ts:5-19`) 🟢

| Prefixo | Alvo | WebSocket | Observação |
|---------|------|-----------|------------|
| `/api` | `http://localhost:3000` | Não | Encaminha todas as chamadas REST do `masterApi` |
| `/uploads` | `http://localhost:3000` | Não | Serve imagens de cenários enviadas via upload |
| `/socket.io` | `http://localhost:3000` | Sim (`ws: true`) | Encaminha polling e upgrade WebSocket do namespace `/session` |

> Em produção, `apps/web/dist` é servido estaticamente pelo Express na mesma origem (`apps/server/src/app.ts`), dispensando o proxy Vite (`server.port = 5173`, `server.host = true`). 🟢

### Componentes React e Contratos de Props (`App.tsx`, `CampaignsPage.tsx`, `CampaignPrepPage.tsx`) 🟢

| Símbolo | Assinatura / Props | Retorno | Observação |
|---------|--------------------|---------|------------|
| `App` | `()` | `JSX.Element` | Mantém `ViewState` em `useState` e escolhe entre `CampaignsPage`, `CampaignPrepPage` e `LiveSessionPage` (`App.tsx:11-35`). |
| `ViewState` | `{ view: 'campaigns' } \| { view: 'prep'; campaignId: string } \| { view: 'live'; sessionId: string; campaignId: string }` | Tipo união | Único roteador da SPA; sem sincronização com `window.location` (`App.tsx:6-9`). |
| `CampaignsPage` | `{ onOpenCampaign: (campaignId: string) => void }` | `JSX.Element` | Listagem ativa/arquivada, assistente de criação em 2 passos e confirmação de arquivamento (`CampaignsPage.tsx:18-38`). |
| `CampaignPrepPage` | `{ campaignId: string; onBack: () => void; onEnterLiveSession: (sessionId: string, campaignId: string) => void }` | `JSX.Element` | 4 abas (`milestones`, `scenarios`, `memory`, `characters`), snapshot e disparo de sessão ao vivo (`CampaignPrepPage.tsx:31-39`). |

### Cliente HTTP `masterApi` (`apps/web/src/api/client.ts:11-197`) 🟢

| Símbolo | Método HTTP e Caminho | Timeout | Retorno | Chamadores na UI |
|---------|-----------------------|---------|---------|------------------|
| `ApiError` | Classe de erro (`status`, `code`, `message`, `details?`) | — | `Error` | `CampaignsPage.tsx:15,115` |
| `request<T>` | `(url, options = {}, timeoutMs = 5000)` | 5000 ms (padrão) | `Promise<T>` | Uso interno em `masterApi` (`client.ts:25-58`) |
| `masterApi.listCampaigns` | `GET /api/campaigns?status=<active\|archived>` | 5000 ms | `{ campaigns: Campaign[] }` | `CampaignsPage.tsx:56` |
| `masterApi.createCampaign` | `POST /api/campaigns` | 5000 ms | `{ campaign: CampaignDetail }` | `CampaignsPage.tsx:95` |
| `masterApi.getCampaign` | `GET /api/campaigns/:campaignId` | 5000 ms | `{ campaign: CampaignDetail }` | `CampaignPrepPage.tsx:81`, `LiveSessionPage.tsx:54` |
| `masterApi.updateCampaign` | `PATCH /api/campaigns/:campaignId` | 5000 ms | `{ campaign: Campaign }` | `CampaignsPage.tsx:127` |
| `masterApi.saveSnapshot` | `POST /api/campaigns/:campaignId/snapshot` | 5000 ms | `{ savedAt: string; campaignId: string }` | `CampaignPrepPage.tsx:102` |
| `masterApi.updateMemory` | `PUT /api/campaigns/:campaignId/memory` | 5000 ms | `{ memory: CampaignMemory }` | `CampaignPrepPage.tsx:192` |
| `masterApi.getContext` | `GET /api/campaigns/:campaignId/context` | 5000 ms | `CampaignContextPayload` | **Nenhum (ocioso na UI)** (`client.ts:94-95`) |
| `masterApi.createMilestone` | `POST /api/campaigns/:campaignId/milestones` | 5000 ms | `{ milestone: StoryMilestone }` | `CampaignsPage.tsx:103`, `CampaignPrepPage.tsx:138` |
| `masterApi.updateMilestone` | `PATCH /api/campaigns/:campaignId/milestones/:milestoneId` | 5000 ms | `{ milestone: StoryMilestone }` | `CampaignPrepPage.tsx:153` |
| `masterApi.reorderMilestones` | `PUT /api/campaigns/:campaignId/milestones/reorder` | 5000 ms | `{ milestones: StoryMilestone[] }` | `CampaignPrepPage.tsx:167` |
| `masterApi.deleteMilestone` | `DELETE /api/campaigns/:campaignId/milestones/:milestoneId` | 5000 ms | `{ deletedId: string }` | `CampaignPrepPage.tsx:180` |
| `masterApi.createScenario` | `POST /api/campaigns/:campaignId/scenarios` | 5000 ms | `{ scenario: Scenario2D }` | `ScenarioEditorCanvas.tsx:195` |
| `masterApi.updateScenario` | `PATCH /api/campaigns/:campaignId/scenarios/:scenarioId` | 5000 ms | `{ scenario: Scenario2D }` | `ScenarioEditorCanvas.tsx:194` |
| `masterApi.deleteScenario` | `DELETE /api/campaigns/:campaignId/scenarios/:scenarioId` | 5000 ms | `{ deletedId: string }` | `CampaignPrepPage.tsx:526` |
| `masterApi.uploadScenarioImage` | `POST /api/uploads/scenario-image` (`FormData` campo `image`) | **15000 ms** | `{ url, mimeType, sizeBytes }` | `ScenarioEditorCanvas.tsx:152` |
| `masterApi.createCharacter` | `POST /api/campaigns/:campaignId/characters` | 5000 ms | `{ character: Character }` | `CampaignPrepPage.tsx:232` |
| `masterApi.updateCharacter` | `PATCH /api/campaigns/:campaignId/characters/:characterId` | 5000 ms | `{ character: Character }` | `CampaignPrepPage.tsx:230` |
| `masterApi.deleteCharacter` | `DELETE /api/campaigns/:campaignId/characters/:characterId` | 5000 ms | `{ deletedId: string }` | `CampaignPrepPage.tsx:657` |
| `masterApi.startSession` | `POST /api/campaigns/:campaignId/sessions` | 5000 ms | `{ session: { id, campaignId, roomCode, inviteUrl, controlMode, activeScenarioId, status } }` | `CampaignPrepPage.tsx:125` |
| `masterApi.closeSession` | `POST /api/sessions/:sessionId/close` | 5000 ms | `{ sessionId, status, savedAt }` | `LiveSessionPage.tsx:98` |
| `masterApi.releaseParticipant` | `POST /api/sessions/:sessionId/participants/:participantId/release` | 5000 ms | `{ participantId, released }` | `LiveSessionPage.tsx:466` |
| `masterApi.addTestParticipant` | `POST /api/sessions/:sessionId/participants` | 5000 ms | `{ participant: { id, playerToken, playerName } }` | `LiveSessionPage.tsx:108` |

> **Observação de cabeçalhos em `request<T>`:** quando `options.body instanceof FormData`, omite `'Content-Type': 'application/json'` para o navegador gerar o boundary multipart automaticamente; para todas as demais chamadas, define `'Content-Type': 'application/json'` (`client.ts:29-36`). 🟢

### Cliente Socket.IO e Persistência de Rascunhos (`socket.ts`, `draftStorage.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `createMasterSocket` | `(sessionId: string)` | `Socket` | Conecta em `/session` com `auth: { role: 'HOST_MASTER', sessionId }`, `reconnection: true`, `reconnectionDelay: 1000`, `reconnectionDelayMax: 5000` (`socket.ts:3-13`). |
| `saveDraft<T>` | `(key: string, value: T)` | `void` | Grava `JSON.stringify({ savedAt: ISO, value })` em `localStorage['rpg_draft:' + key]`; silencia exceções (`draftStorage.ts:1-7`). |
| `loadDraft<T>` | `(key: string)` | `{ savedAt: string; value: T } \| null` | Lê e faz `JSON.parse` de `localStorage['rpg_draft:' + key]`; retorna `null` se ausente ou JSON corrompido (`draftStorage.ts:9-17`). |
| `clearDraft` | `(key: string)` | `void` | Remove `localStorage['rpg_draft:' + key]`; silencia exceções (`draftStorage.ts:19-25`). |

## Fluxo Principal

### 1. Bootstrap e Navegação Interna da SPA 🟢
1. `apps/web/index.html:9-10` entrega `<div id="root">` e carrega o módulo ES `/src/main.tsx`.
2. `apps/web/src/main.tsx:6-10` importa `./index.css` e monta `<StrictMode><App /></StrictMode>` em `#root`.
3. `App` inicia com `nav = { view: 'campaigns' }` (`App.tsx:12`) e renderiza `CampaignsPage`.
4. Ao abrir ou criar campanha (`onOpenCampaign(campaignId)`), `App` atualiza `nav` para `{ view: 'prep', campaignId }` e renderiza `CampaignPrepPage` (`App.tsx:24-34`).
5. Ao iniciar/retomar sessão (`onEnterLiveSession(sessionId, campaignId)`), `App` atualiza `nav` para `{ view: 'live', sessionId, campaignId }` e renderiza `LiveSessionPage` (`App.tsx:14-22,29`).
6. Ao sair da sessão (`onExitSession`), `App` retorna para `{ view: 'prep', campaignId: nav.campaignId }` (`App.tsx:19`).

### 2. Listagem e Criação Guiada de Campanha (`CampaignsPage.tsx`) 🟢
1. `useEffect([tab])` dispara `fetchCampaigns(tab)` chamando `masterApi.listCampaigns(tab)` (`CampaignsPage.tsx:52-67`).
2. Ao clicar em "Nova Campanha" ou "Criar primeira campanha", `openWizard()` carrega `loadDraft<WizardDraft>('new-campaign')` (ou `EMPTY_DRAFT`), zera `wizardStep = 1` e abre o modal (`CampaignsPage.tsx:69-75`).
3. Na etapa 1, `nextStep()` valida `title.trim().length >= 3` e `theme.trim().length >= 2`, grava `saveDraft('new-campaign', form)` e avança para `wizardStep = 2` (`CampaignsPage.tsx:77-89`).
4. Na etapa 2, `handleCreateCampaign()` envia `masterApi.createCampaign(...)`; se `form.firstMilestone.trim().length >= 2`, envia em seguida `masterApi.createMilestone(campaign.id, ...)` (`CampaignsPage.tsx:91-107`).
5. Em sucesso, executa `clearDraft('new-campaign')`, fecha o modal e chama `onOpenCampaign(campaign.id)` (`CampaignsPage.tsx:109-111`).

### 3. Preparação de Campanha e Início de Sessão (`CampaignPrepPage.tsx`) 🟢
1. `useEffect([campaignId])` executa `loadCampaign()`, chamando `masterApi.getCampaign(campaignId)` (`CampaignPrepPage.tsx:77-95`).
2. Após receber `CampaignDetail`, consulta `loadDraft('memory:' + campaignId)`: se houver rascunho local, popula `loreSummary` e `privateNotes` a partir dele; caso contrário, usa `data.memory` do servidor (`CampaignPrepPage.tsx:83-85`).
3. Nas 4 abas (`milestones`, `scenarios`, `memory`, `characters`), cada mutação chama o respectivo método de `masterApi` e recarrega integralmente a campanha via `loadCampaign()` (`CampaignPrepPage.tsx:134-240,525-528,656-659`).
4. Na aba `scenarios`, clicar em criar (tilemap ou image_grid) ou editar define `editingScenario` (`null` ou `Scenario2D`), substituindo a grade de cards pelo componente `ScenarioEditorCanvas` (`CampaignPrepPage.tsx:456-467`).
5. Clicar em "Salvar Progresso" chama `masterApi.saveSnapshot(campaign.id, { currentScenarioId: campaign.currentScenarioId })`, limpa `rpg_draft:snapshot:<id>`, exibe toast por 4 s e recarrega (`CampaignPrepPage.tsx:97-118`).
6. Clicar em "Iniciar Sessão Ao Vivo" / "Retomar Sessão Ao Vivo" chama `masterApi.startSession(campaign.id)` e invoca `onEnterLiveSession(session.id, campaign.id)` (`CampaignPrepPage.tsx:120-132`).

## Fluxos Alternativos

- **Timeout HTTP (`AbortError`):** `request<T>` aborta via `AbortController` após `timeoutMs` (5 s ou 15 s) e lança `ApiError(408, 'TIMEOUT', 'A solicitação excedeu 5 segundos. Seus dados foram preservados localmente.')` — a mensagem menciona literalmente "5 segundos" e "dados preservados localmente" mesmo em chamadas de 15 s ou sem rascunho (`client.ts:51-53`). 🟢
- **Falha de rede / resposta não-JSON:** `fetch` rejeitado (fora `ApiError`/`AbortError`) vira `ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor local. Tente novamente.')`; corpos não-JSON são absorvidos por `res.json().catch(() => ({}))` (`client.ts:39,54`). 🟢
- **Falha ao criar campanha ou marco inicial:** `handleCreateCampaign` grava `saveDraft('new-campaign', form)` no `catch` e exibe `err.message` dentro do modal, mantendo os dados preenchidos (`CampaignsPage.tsx:112-118`). 🟢
- **Falha ao salvar memória ou snapshot:** `handleSaveMemory` grava `rpg_draft:memory:<id>` (`CampaignPrepPage.tsx:196-198`); `handleSaveProgress` grava `rpg_draft:snapshot:<id>` (`CampaignPrepPage.tsx:108-114`). 🟢
- **Falha ao carregar `CampaignPrepPage` inicialmente (`loading || !campaign`):** renderiza tela de fallback com a mensagem de erro e botão `"Voltar para campanhas"` (`CampaignPrepPage.tsx:242-257`). 🟢
- **Exclusão de cenário ou personagem com erro:** os botões inline de exclusão chamam `masterApi.deleteScenario` e `masterApi.deleteCharacter` sem `try/catch` e sem confirmação — falhas resultam em *unhandled promise rejection* e não atualizam `error` (`CampaignPrepPage.tsx:525-528,656-659`). 🟢
- **Acesso à URL `/join/:roomCode` ou recarregamento (F5):** sem router, a SPA ignora o pathname e sempre inicializa em `CampaignsPage` (`App.tsx:12`, `flowcharts/web.md:14`). 🟢

## Dependências

- **`react` (`^19.0.0`) e `react-dom` (`^19.0.0`)** — renderização declarativa, hooks (`useState`, `useEffect`) e `<StrictMode>` (`apps/web/package.json:15-16`, `main.tsx:1-2`). 🟢
- **`@rpg-game/shared` (`0.1.0`)** — tipos de domínio (`Campaign`, `CampaignDetail`, `CampaignMemory`, `CampaignContextPayload`, `Character`, `Scenario2D`, `ScenarioMode`, `StoryMilestone`) e catálogo `SPRITE_CATALOG` (`client.ts:1-9`, `CampaignPrepPage.tsx:2-8`). 🟢
- **`socket.io-client` (`^4.8.1`)** — transporte em tempo real para o namespace `/session` (`socket.ts:1`). 🟢
- **`lucide-react` (`^0.475.0`)** — iconografia vetorial das páginas (`CampaignsPage.tsx:3-14`, `CampaignPrepPage.tsx:9-26`). 🟢
- **`vite` (`^6.2.0`), `@vitejs/plugin-react` (`^4.3.4`), `tailwindcss` (`^4.0.9`), `@tailwindcss/vite` (`^4.0.9`)** — build, HMR, estilização utility-first e proxy de desenvolvimento (`apps/web/package.json:19-25`, `vite.config.ts:1-6`). 🟢
- **Sub-units internas:** `ScenarioEditorCanvas` (`interface-web/editor-cenarios-2d/`) importado por `CampaignPrepPage.tsx:28` e `LiveSessionPage` (`interface-web/painel-ao-vivo/`) importado por `App.tsx:4`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Navegação SPA por máquina de estados em `useState<ViewState>` sem biblioteca de roteamento | `apps/web/src/App.tsx:6-35` | 🟢 |
| Wrapper fino sobre `fetch` nativo com `AbortController` (sem Axios/React Query) | `apps/web/src/api/client.ts:25-58` | 🟢 |
| Recarregamento completo de `CampaignDetail` (`loadCampaign()`) após cada mutação em `CampaignPrepPage`, evitando sincronização otimista local complexa | `apps/web/src/pages/CampaignPrepPage.tsx:107,144,154,171,181,195,236,464,527,658` | 🟢 |
| Persistência de rascunhos no `localStorage` com wrapper resiliente (`try/catch` silencioso) sob namespace `rpg_draft:` (ADR-011) | `apps/web/src/utils/draftStorage.ts:1-25` | 🟢 |
| `createMasterSocket` usando URL relativa `'/session'` e opções padrão de transporte do Socket.IO (polling → WebSocket) | `apps/web/src/api/socket.ts:3-13` | 🟢 |
| `createRoot(document.getElementById('root')!)` envolvido em `<StrictMode>` (dispara montagem dupla de efeitos em dev) | `apps/web/src/main.tsx:6-10` | 🟢 |
| Estilização centralizada em Tailwind CSS v4 (`@tailwindcss/vite`) com mínimo CSS customizado em `index.css` (não existe `styles.css`) | `apps/web/src/index.css:1-14`, `apps/web/vite.config.ts:6` | 🟢 |

## Estado Interno

### Estado em Memória (React) 🟢
- **`App` (`App.tsx:12`):** `nav: ViewState` (`campaigns` | `prep` | `live`). Volátil; perdido ao recarregar a página.
- **`CampaignsPage` (`CampaignsPage.tsx:39-50`):** `tab` (`'active' | 'archived'`), `campaigns`, `loading`, `error`, `wizardOpen`, `wizardStep` (`1 | 2`), `form: WizardDraft`, `fieldError`, `saving`, `confirmArchive: Campaign | null`.
- **`CampaignPrepPage` (`CampaignPrepPage.tsx:40-70`):** `campaign: CampaignDetail | null`, `loading`, `tab: PrepTab`, `error`, `toast`, campos de novo marco (`newMilestoneTitle`, `newMilestoneDesc`), memória (`loreSummary`, `privateNotes`, `savingMemory`), edição de cenário (`editingScenario: Scenario2D | null | undefined`, `newScenarioMode`), modal de personagem (`charFormOpen`, `editingChar`, `charName`, `charArchetype`, `charSpriteId`, `charHp`, `charNotes`), `savingSnapshot`, `startingSession`.

### Estado Persistido no Navegador (`localStorage`) 🟢

| Chave | Formato | Onde grava | Onde lê | Onde limpa |
|-------|---------|-----------|---------|------------|
| `rpg_draft:new-campaign` | `{ savedAt: string, value: WizardDraft }` | `CampaignsPage.tsx:87,113` | `CampaignsPage.tsx:70` | `CampaignsPage.tsx:109` |
| `rpg_draft:memory:<campaignId>` | `{ savedAt: string, value: { loreSummary, privateNotes } }` | `CampaignPrepPage.tsx:197` | `CampaignPrepPage.tsx:83` | `CampaignPrepPage.tsx:193` |
| `rpg_draft:snapshot:<campaignId>` | `{ savedAt: string, value: { currentScenarioId } }` | `CampaignPrepPage.tsx:109` | **Nunca lido** | `CampaignPrepPage.tsx:105` |

## Observabilidade

- **Ausência de telemetria/logging estruturado no frontend:** nenhum módulo de `apps/web/src` (fora a UI de erros/toasts) emite logs estruturados, métricas ou traces de latência/WebSocket (`client.ts`, `socket.ts`, `CampaignsPage.tsx`, `CampaignPrepPage.tsx`). 🟢
- **Feedback ao usuário:** erros de chamadas HTTP são exibidos em banners vermelhos inline (`error` / `fieldError`) e sucessos em `CampaignPrepPage` usam banner verde temporário (`toast` por 4000 ms via `setTimeout` sem limpeza de timer anterior em `CampaignPrepPage.tsx:72-75`). 🟢
- **Ponto cego de erro:** falhas em `deleteScenario` (`CampaignPrepPage.tsx:525-528`) e `deleteCharacter` (`CampaignPrepPage.tsx:656-659`) não possuem `try/catch` e só aparecem no console do navegador como *unhandled promise rejection*. 🟢

## Riscos e Lacunas

- 🟢 **Jornada de jogador e mesa compartilhada ausentes no legado (ACH-10):** no estado atual do código legado, não há router, rota `/join/:roomCode` nem clientes `PLAYER` / `TABLETOP_VIEW`; o link de convite exibido no painel ao vivo leva à lista de campanhas do Mestre (`App.tsx:6-35`). **Decisão validada para evolução/reimplementação:** implementar roteamento baseado em URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) preservando contexto após F5 e deep links, e incorporar as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-18]`).
- 🟢 **Ausência total de testes automatizados de frontend no legado:** no estado atual do código legado, `apps/web/package.json` não possui framework de testes unitários, de componentes nem E2E (0 testes automatizados para SPA, `masterApi`, `draftStorage` ou páginas). **Decisão validada para evolução/reimplementação:** adotar Vitest + React Testing Library para `apps/web` e Playwright para E2E dos fluxos críticos (mestre e jogador), com cobertura mínima de 60% em `apps/web` priorizando branches nos módulos críticos (autenticação, permissões, navegação, edição de personagens/cenários, conexão/reconexão de sessões, persistência de rascunhos e validações), executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`).
- 🟢 **Conflito silencioso em rascunhos de memória (IR-16) e rascunho de snapshot morto no legado:** no estado atual do código legado, `rpg_draft:memory:<id>` sempre prevalece sobre o servidor sem checar timestamp nem exibir aviso, e `rpg_draft:snapshot:<id>` é gravado mas nunca recuperado (`CampaignPrepPage.tsx:83-85,109`). **Decisão validada para evolução/reimplementação:** comparar timestamps em `memory:<id>` exibindo aviso para escolha entre versão local e servidor; implementar recuperação explícita de `snapshot:<id>` com opção de restauração; manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
- 🟢 **Perda de contexto ao recarregar a página (F5) e callback inline em `App.tsx`:** `App.tsx:6-12` armazena a tela apenas em `useState<ViewState>` (sem router) e passa `onExitSession={() => ...}` inline em `App.tsx:19`, que consta na lista de dependências do `useEffect` de conexão em `LiveSessionPage.tsx:72`.
- 🟢 **Duplicação de campanha em retry pós-timeout e mensagem imprecisa em `client.ts`:** `handleCreateCampaign` (`CampaignsPage.tsx:95-118`) mantém o modal aberto e grava rascunho sem chave de idempotência; `client.ts:52` exibe sempre `"5 segundos"` e `"dados preservados localmente"` mesmo em upload (15 s) ou leituras.
- 🟢 **Exclusão de cenários/personagens sem confirmação e sem tratamento de erro:** os botões inline chamam `masterApi.deleteScenario` e `masterApi.deleteCharacter` diretamente sem modal de confirmação nem `try/catch` (`CampaignPrepPage.tsx:525-528,656-659`).
- 🟢 **Incompatibilidade futura com `AUTH_MODE=credentials`:** `masterApi` não envia header `Authorization` (`client.ts:30-37`) e `CampaignsPage.tsx:141` renderiza `"Painel do Mestre • Modo Local"` estaticamente.
- 🟢 **Validações silenciosas e limites parciais na UI:** `handleAddMilestone` (`<2 chars`), `handleSaveCharacter` (`<2 chars`) e `firstMilestone` (`1 char`) retornam/ignoram sem mensagem (`CampaignPrepPage.tsx:136,216`, `CampaignsPage.tsx:102`); o modal de personagem não expõe inputs para `strength/agility/intelligence/charisma` e calcula `maxHp = Math.max(charHp, ...)` (`CampaignPrepPage.tsx:223-225,694-715`).
