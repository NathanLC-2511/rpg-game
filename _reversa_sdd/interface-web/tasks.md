# Interface Web (Painel do Mestre), Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit de módulo `interface-web` a partir do legado (`apps/web`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-units paralelas cobertas separadamente: `interface-web/editor-cenarios-2d/` (`ScenarioEditorCanvas`, `PixelMapCanvas`) e `interface-web/painel-ao-vivo/` (`LiveSessionPage`).

## Pré-requisitos

- [ ] Pacote `@rpg-game/shared` compilado e acessível contendo tipos (`Campaign`, `CampaignDetail`, `CampaignMemory`, `CampaignContextPayload`, `Character`, `Scenario2D`, `ScenarioMode`, `StoryMilestone`) e `SPRITE_CATALOG` (`packages/shared/src/schemas.ts`, `packages/shared/src/tilesets.ts`)
- [ ] Backend Express + Socket.IO disponível em `http://localhost:3000` (em dev) ou servindo `apps/web/dist` na mesma origem (em produção), expondo rotas `/api/*`, `/uploads/*` e namespace Socket.IO `/session`
- [ ] Sub-units `ScenarioEditorCanvas` (`interface-web/editor-cenarios-2d/`) e `LiveSessionPage` (`interface-web/painel-ao-vivo/`) disponíveis (ou stubs de integração) para composição em `CampaignPrepPage` e `App`
- [ ] Ambiente Node.js com suporte a Vite 6, React 19, TypeScript e Tailwind CSS v4 (`apps/web/package.json:12-26`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Configurar shell HTML, entrada React, CSS base Tailwind v4 e build/proxy Vite
  - Origem no legado: `apps/web/index.html:1-12`, `apps/web/vite.config.ts:1-19`, `apps/web/tsconfig.json:1-9`, `apps/web/src/main.tsx:1-10`, `apps/web/src/index.css:1-14`
  - Critério de pronto: `npm run dev` sobe na porta `5173` com `host: true`, encaminha `/api`, `/uploads` e `/socket.io` (`ws: true`) para `http://localhost:3000`; `main.tsx` monta `<StrictMode><App /></StrictMode>` em `#root`; `.pixel-canvas` aplica `image-rendering: pixelated; crisp-edges`; `typecheck` e `build` concluem sem erros.
  - Confiança: 🟢

- [ ] T-02, Implementar cliente HTTP `masterApi` e classe `ApiError` com `AbortController`
  - Origem no legado: `apps/web/src/api/client.ts:1-197`
  - Critério de pronto: `request<T>` aplica timeout padrão de `5000 ms` (`15000 ms` em `uploadScenarioImage`), omite `Content-Type: application/json` para `FormData`, traduz erros HTTP em `ApiError(status, code, message, details)`, `AbortError` em `408 TIMEOUT` e falha de rede em `0 NETWORK_ERROR`; todos os 22 métodos de `masterApi` (incluindo `getContext`) implementados com tipos de `@rpg-game/shared`.
  - Confiança: 🟢

- [ ] T-03, Implementar fábrica de socket do Mestre `createMasterSocket`
  - Origem no legado: `apps/web/src/api/socket.ts:1-13`
  - Critério de pronto: `createMasterSocket(sessionId)` retorna `Socket` conectado ao namespace `'/session'` com `auth: { role: 'HOST_MASTER', sessionId }`, `reconnection: true`, `reconnectionDelay: 1000` e `reconnectionDelayMax: 5000`.
  - Confiança: 🟢

- [ ] T-04, Implementar utilitário resiliente de rascunhos locais (`saveDraft`, `loadDraft`, `clearDraft`)
  - Origem no legado: `apps/web/src/utils/draftStorage.ts:1-25`
  - Critério de pronto: grava e lê `{ savedAt: ISOString, value: T }` sob chave `rpg_draft:<key>` em `localStorage`; exceções de quota cheia ou JSON inválido são tratadas sem lançar erro (`loadDraft` retorna `null`).
  - Confiança: 🟢

- [ ] T-05, Implementar roteador interno baseado em estado React (`App` e `ViewState`)
  - Origem no legado: `apps/web/src/App.tsx:1-35`
  - Critério de pronto: estado inicial `{ view: 'campaigns' }`; transições `campaigns → prep(campaignId)`, `prep → campaigns`, `prep → live(sessionId, campaignId)` e `live → prep(campaignId)` funcionam corretamente repassando props às páginas.
  - Confiança: 🟢

- [ ] T-06, Implementar tela de listagem e gestão de campanhas (`CampaignsPage`)
  - Origem no legado: `apps/web/src/pages/CampaignsPage.tsx:1-458`
  - Critério de pronto: abas Ativas/Arquivadas consultam `masterApi.listCampaigns(tab)`; cards exibem tema, título, resumo, contadores (`completedMilestones/milestones`, `scenarios`, `characters`), data formatada `pt-BR` e ação "Abrir Campanha"; estados de loading (skeleton 3 cards), vazio e erro com retry; modal de confirmação para arquivar/restaurar; assistente modal de 2 etapas com validação (`title >= 3`, `theme >= 2`), rascunho `new-campaign`, criação encadeada de `firstMilestone` (`>= 2 chars`) e abertura automática da campanha criada.
  - Confiança: 🟢

- [ ] T-07, Implementar tela de preparação de campanha (`CampaignPrepPage`) com 4 abas, snapshot e disparo de sessão
  - Origem no legado: `apps/web/src/pages/CampaignPrepPage.tsx:1-769`
  - Critério de pronto: cabeçalho com voltar, título/tema/último salvamento, "Salvar Progresso" (`saveSnapshot` + toast 4 s + rascunho `snapshot:<id>` em falha) e "Iniciar/Retomar Sessão Ao Vivo" (`startSession`); aba `milestones` (criar, alternar concluído, reordenar ↑/↓, excluir); aba `scenarios` (abrir `ScenarioEditorCanvas` em `tilemap`/`image_grid`/edição, listar e excluir); aba `memory` (recuperação de rascunho `memory:<id>`, edição e `updateMemory` com fallback local); aba `characters` (listar com `SPRITE_CATALOG`, modal criar/ajustar HP/arquétipo/sprite/traço, excluir).
  - Confiança: 🟢

- [ ] T-08, Aplicar correções de confiabilidade e UX identificadas no legado (parte validada pelo stakeholder, parte inferida)
  - Origem no legado: `apps/web/src/pages/CampaignPrepPage.tsx:72-75,83-85,105-109,525-528,656-659`, `apps/web/src/api/client.ts:51-53`, `apps/web/src/App.tsx:19`
  - Critério de pronto: (a) **validado para evolução** (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`): comparar timestamps em `rpg_draft:memory:<id>` exibindo aviso de escolha entre versão local e servidor, implementar recuperação de `rpg_draft:snapshot:<id>` com opção explícita de restauração e manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados; (b) **inferido (a confirmar)**: `try/catch` + confirmação em `deleteScenario`/`deleteCharacter`, limpeza de timer em `showToast` e estabilização de `onExitSession` com `useCallback`.
  - Confiança: 🟡

- [ ] T-09, Implementar roteamento por URL, jornadas públicas (`/join/:roomCode`, `PLAYER`, `TABLETOP_VIEW`) e visualização/exportação de contexto da campanha (ACH-10)
  - Origem no legado (estado atual sem essas funcionalidades): `apps/web/src/App.tsx:6-35`, `apps/web/src/api/socket.ts:3-13`, `apps/web/src/api/client.ts:94-95`, `apps/web/src/pages/CampaignPrepPage.tsx:553-556`
  - Critério de pronto (decisões validadas para evolução/reimplementação): (1) implementar roteamento baseado em URL para `/campaigns/:id`, `/sessions/:id` e `/join/:roomCode`, preservando campanha e sessão após F5 e suportando deep links (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`); (2) incorporar as telas de Jogador Mobile (`/join/:roomCode`, incluindo **aba própria dedicada ao campo de dados** no padrão `QuickDiceRoller` com abas separadas `Mesa` e `Histórico`, `questions.md#observacao-1`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador), consumindo endpoints públicos por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`); (3) expor `masterApi.getContext` na aba Bíblia da Campanha permitindo visualizar e exportar o contexto, exclusivo do Mestre e respeitando permissões e privacidade de `privateNotes` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`).
  - Confiança: 🟢

## Tarefas de Teste

> O pacote legado `@rpg-game/web` possui **0 testes automatizados** (`apps/web/package.json:6-11`). **Decisão validada para evolução/reimplementação:** adotar **Vitest + React Testing Library** para `apps/web` e **Playwright** para E2E dos fluxos críticos (mestre e jogador), com cobertura mínima de **60%** em `apps/web` (priorizando cobertura de branches nos módulos críticos: autenticação, permissões, navegação, edição de personagens/cenários, conexão/reconexão de sessões, persistência de rascunhos e validações), executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`). 🟢

- [ ] TT-01, Testes unitários de `request<T>`, `ApiError` e `masterApi` (`client.ts`): sucesso JSON, `FormData` sem `Content-Type` manual em `uploadScenarioImage` (timeout 15 s), erro HTTP estruturado (`400`/`404`/`413`), timeout (`408 TIMEOUT`) e erro de rede (`0 NETWORK_ERROR`)
- [ ] TT-02, Testes unitários de `draftStorage.ts`: gravação com `savedAt`, leitura válida, retorno `null` para ausente/JSON corrompido, limpeza e resiliência quando `localStorage` lança `QuotaExceededError`
- [ ] TT-03, Teste unitário de `createMasterSocket`: valida namespace `'/session'`, payload `auth: { role: 'HOST_MASTER', sessionId }` e parâmetros de reconexão (`1000..5000 ms`)
- [ ] TT-04, Testes de componente de `CampaignsPage`: happy path de listagem Ativas/Arquivadas, criação em 2 etapas com 1º marco e limpeza do rascunho `new-campaign`; cenários de falha (validação etapa 1, timeout salvando rascunho e recuperação ao reabrir wizard, erro de rede com botão "Tentar novamente", confirmação de arquivamento)
- [ ] TT-05, Testes de componente de `CampaignPrepPage`: happy path das 4 abas (marcos, abertura do `ScenarioEditorCanvas`, memória, personagens), `handleSaveProgress` e `handleStartSession`; cenários de falha (prevalência de `rpg_draft:memory:<id>` sobre servidor IR-16, salvamento de rascunho em erro de memória/snapshot, tela de erro ao falhar `getCampaign`)
- [ ] TT-06, Teste de integração de navegação em `App.tsx`: fluxo completo `campaigns → prep → live → prep → campaigns`

## Ordem Sugerida

1. **T-01** (setup Vite/React/Tailwind/proxy) — base estrutural do pacote web.
2. **T-02**, **T-03** e **T-04** (`client.ts`, `socket.ts`, `draftStorage.ts`) — sem dependências internas; habilitam tanto esta unit quanto as sub-units `editor-cenarios-2d` e `painel-ao-vivo`.
3. **T-06** (`CampaignsPage`) e **T-07** (`CampaignPrepPage`) — consomem T-02 e T-04; T-07 integra `ScenarioEditorCanvas` (sub-unit paralela).
4. **T-05** (`App.tsx`) — compõe T-06, T-07 e `LiveSessionPage` (sub-unit paralela).
5. **TT-01..TT-06** — estabelecer primeira suíte automatizada de frontend cobrindo contratos e fluxos críticos.
6. **T-08** e **T-09** — somente após resolução das decisões humanas em `questions.md`.

## Lacunas Pendentes (Resolvidas via Validação Humana — 🟢)

> Todas as 5 lacunas críticas da unit (`Q-WEB-01`..`Q-WEB-05`) foram validadas pelo stakeholder em 2026-12-04 (nenhuma lacuna aberta). Os itens abaixo representam decisões para evolução/reimplementação; o estado atual do código legado permanece registrado em `requirements.md` e `design.md`.

- **Jornada pública `/join/:roomCode` e clientes `PLAYER` / `TABLETOP_VIEW` (ACH-10) — 🟢 Resolvida:** incorporar telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador), consumindo endpoints públicos por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`).
- **Roteamento por URL vs. estado em memória — 🟢 Resolvida:** implementar roteamento baseado em URL para `/campaigns/:id`, `/sessions/:id` e `/join/:roomCode`, preservando campanha e sessão após F5 e permitindo deep links (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`).
- **Política de conflito de rascunhos (IR-16) e destino de `rpg_draft:snapshot:<id>` — 🟢 Resolvida:** comparar timestamps em `memory:<id>` exibindo aviso para o usuário escolher entre versão local e versão do servidor; implementar recuperação de `snapshot:<id>` com opção explícita de restauração; manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
- **Estratégia de testes automatizados de frontend — 🟢 Resolvida:** adotar Vitest + React Testing Library para `apps/web` e Playwright para E2E dos fluxos críticos (mestre e jogador), com meta mínima de 60% em `apps/web` priorizando branches dos módulos críticos (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`).
- **Destino de `masterApi.getContext` e autenticação web (`AUTH_MODE=credentials`) — 🟢 Resolvida:** expor `masterApi.getContext` na aba Bíblia da Campanha para visualizar e exportar contexto (exclusivo do Mestre, respeitando permissões e privacidade de `privateNotes`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`); na autenticação web de `AUTH_MODE=credentials`, preferir cookies `HTTPOnly`, `Secure` e `SameSite` com proteção CSRF (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-4]`).
