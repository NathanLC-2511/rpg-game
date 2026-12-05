# Interface Web (Painel do Mestre)

> Especificação de requisitos da unit de módulo `interface-web` (módulo legado `apps/web/src` — núcleo da SPA React, navegação por estado, clientes HTTP e Socket.IO, rascunhos locais, listagem e preparação de campanhas).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-units de casos de uso: `interface-web/editor-cenarios-2d/` e `interface-web/painel-ao-vivo/`.

## Visão Geral

Aplicação web SPA (Single Page Application) construída em React 19, TypeScript, Vite 6 e Tailwind CSS v4 que implementa o **Painel do Mestre** do RPG Game (`apps/web/package.json:12-26`, `apps/web/index.html:6`). Reúne o ponto de entrada/proxy de desenvolvimento, a navegação interna entre telas (`campaigns`, `prep`, `live`), o cliente HTTP com timeout e tratamento padronizado de erros (`masterApi`), o cliente Socket.IO do Mestre (`createMasterSocket`), a persistência resiliente de rascunhos em `localStorage` (`draftStorage`) e as páginas de gestão de campanhas (`CampaignsPage`) e preparação de campanha (`CampaignPrepPage`), delegando o editor de mapas 2D e o painel ao vivo às suas respectivas sub-units. 🟢

## Responsabilidades

- Inicializar a SPA React em `#root` com tema escuro padrão (`#12100e` / `bg-stone-950`), utilitário `.pixel-canvas` e proxy Vite para `/api`, `/uploads` e `/socket.io` em desenvolvimento (`apps/web/index.html:1-12`, `apps/web/src/main.tsx:1-10`, `apps/web/src/index.css:1-14`, `apps/web/vite.config.ts:5-19`). 🟢
- Gerenciar a navegação interna entre as 3 visões do Mestre (`campaigns`, `prep`, `live`) exclusivamente em estado React (`App.tsx:6-35`). 🟢
- Centralizar todas as 22 operações REST contra `/api/*` via `masterApi` com timeout configurável (`AbortController`), tradução de erros para `ApiError` e upload multipart de imagens (`apps/web/src/api/client.ts:11-197`). 🟢
- Criar conexões Socket.IO autenticadas logicamente como `HOST_MASTER` no namespace `/session` com política de reconexão exponencial limitada (`apps/web/src/api/socket.ts:3-13`). 🟢
- Persistir, recuperar e limpar rascunhos locais em `localStorage` sob o prefixo `rpg_draft:` para evitar perda de digitação em falhas ou timeouts (`apps/web/src/utils/draftStorage.ts:1-25`). 🟢
- Permitir ao Mestre listar campanhas ativas e arquivadas, criar novas campanhas em assistente guiado de 2 etapas (com primeiro marco opcional), arquivar/restaurar campanhas com confirmação e abrir uma campanha para preparação (`apps/web/src/pages/CampaignsPage.tsx:38-458`). 🟢
- Permitir ao Mestre preparar uma campanha nas 4 abas (`milestones`, `scenarios`, `memory`, `characters`), salvar snapshot de progresso e iniciar ou retomar sessão ao vivo (`apps/web/src/pages/CampaignPrepPage.tsx:37-769`). 🟢

## Regras de Negócio

- **Navegação estritamente em memória sem roteamento por URL:** `App.tsx` controla a tela atual via `useState<ViewState>({ view: 'campaigns' })` sem consultar `window.location` nem usar router; recarregar a página (F5) ou acessar links profundos retorna sempre à lista de campanhas (`apps/web/src/App.tsx:6-12`). 🟢
- **Ausência de jornada de jogador e mesa compartilhada (ACH-10):** embora o servidor gere `inviteUrl` no formato `<PUBLIC_BASE_URL>/join/<ROOM_CODE>` e suporte papéis `PLAYER` e `TABLETOP_VIEW` no Socket.IO, a interface web não possui rota `/join/:roomCode` nem telas ou clientes Socket.IO para jogador ou mesa compartilhada; acessar o link de convite cai no fallback SPA do Express e renderiza `CampaignsPage` (`apps/web/src/App.tsx:6-35`, `apps/web/src/api/socket.ts:3-13`). 🟢
- **Timeouts rígidos na camada HTTP (ADR-011):** toda requisição em `masterApi` é abortada após `5000 ms` (`DEFAULT_TIMEOUT_MS`), exceto `uploadScenarioImage` que usa `15000 ms`; aborts produzem `ApiError(408, 'TIMEOUT', ...)` e erros de rede produzem `ApiError(0, 'NETWORK_ERROR', ...)` (`apps/web/src/api/client.ts:11,25-58,147`). 🟢
- **Preservação de rascunhos locais sob falhas (ADR-011):** falhas ou timeouts ao criar campanha (`new-campaign`), salvar memória (`memory:<campaignId>`) ou salvar progresso (`snapshot:<campaignId>`) gravam o estado digitado em `localStorage` sob prefixo `rpg_draft:`, com falhas de quota silenciadas (`apps/web/src/utils/draftStorage.ts:1-25`, `CampaignsPage.tsx:87,113`, `CampaignPrepPage.tsx:109,197`). 🟢
- **Prevalência incondicional do rascunho de memória sobre o servidor (IR-16):** no estado atual do código legado, ao carregar `CampaignPrepPage`, se existir `rpg_draft:memory:<campaignId>`, seus campos `loreSummary` e `privateNotes` sobrescrevem incondicionalmente os dados retornados por `GET /api/campaigns/:id`, sem comparar timestamps (`savedAt` vs. `updatedAt`) nem avisar visualmente o usuário (`apps/web/src/pages/CampaignPrepPage.tsx:83-85`). **Decisão validada para evolução/reimplementação:** comparar timestamps e exibir aviso para o usuário escolher entre versão local e versão do servidor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). 🟢
- **Rascunho de snapshot apenas de escrita:** no estado atual do código legado, `handleSaveProgress` grava `rpg_draft:snapshot:<campaignId>` em falha e limpa em sucesso, mas nenhum fluxo do frontend chama `loadDraft('snapshot:...')` para recuperar ou reenviar o rascunho (`apps/web/src/pages/CampaignPrepPage.tsx:105,109`). **Decisão validada para evolução/reimplementação:** implementar recuperação de `snapshot:<id>` com opção explícita de restauração (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). 🟢
- **Assistente de nova campanha em 2 etapas com criação encadeada:** a etapa 1 valida `title.trim().length >= 3` e `theme.trim().length >= 2` e salva rascunho `new-campaign`; a etapa 2 cria a campanha (`POST /api/campaigns`) e, se `firstMilestone.trim().length >= 2`, executa uma segunda chamada (`POST /api/campaigns/:id/milestones`) com descrição fixa `'Marco inicial definido na criação da campanha.'`; se `firstMilestone` tiver 1 caractere, é ignorado silenciosamente (`apps/web/src/pages/CampaignsPage.tsx:77-107`). 🟢
- **Risco de duplicação em retry após timeout na criação (ADR-011):** caso `POST /api/campaigns` exceda `5000 ms` no cliente (mas conclua no servidor) ou `POST /milestones` falhe após criar a campanha, `handleCreateCampaign` grava `saveDraft('new-campaign', form)` no `catch`, não fecha o modal e não usa chave de idempotência; clicar novamente em "Criar Campanha" reenvia `POST /api/campaigns` (`apps/web/src/pages/CampaignsPage.tsx:91-122`, `apps/web/src/api/client.ts:11,25-58`). 🟢
- **Arquivamento reversível com confirmação explícita:** arquivar ou restaurar uma campanha exige confirmação em modal e apenas alterna `status` entre `'active'` e `'archived'`; campanhas arquivadas ainda podem ser abertas em `CampaignPrepPage` pelo botão "Abrir Campanha" (`apps/web/src/pages/CampaignsPage.tsx:124-133,284-291,426-455`). 🟢
- **Preparação de personagens restrita a HP e campos básicos:** o formulário de personagem em `CampaignPrepPage` permite editar `name`, `archetype`, `spriteId` (filtrado para `role === 'character'`, 5 opções), `hp` (`0..999`) e `notes`; atributos `strength`, `agility`, `intelligence` e `charisma` não possuem inputs na UI (mantêm valores existentes ou padrão `10`), e `maxHp` é calculado como `Math.max(charHp, editingChar?.attributes.maxHp ?? charHp)`, impedindo reduzir `maxHp` (`apps/web/src/pages/CampaignPrepPage.tsx:204-240,674-766`). 🟢
- **Cliente HTTP acoplado ao modo local sem credenciais:** `masterApi` não envia header `Authorization` nem cookies de sessão, e o cabeçalho de `CampaignsPage` exibe texto estático `"Painel do Mestre • Modo Local"` sem consultar o modo de autenticação do servidor (`apps/web/src/api/client.ts:30-37`, `apps/web/src/pages/CampaignsPage.tsx:141`). 🟢
- **Contrato de contexto para IA ocioso no cliente:** no estado atual do código legado, `masterApi.getContext(campaignId)` existe em `client.ts:94-95`, mas não é invocado por nenhuma tela ou componente; a aba "Bíblia da Campanha" exibe apenas o selo informativo `"Contrato pronto para IA (Feature 002)"` (`apps/web/src/pages/CampaignPrepPage.tsx:553-556`). **Decisão validada para evolução/reimplementação:** expor `masterApi.getContext` na aba Bíblia da Campanha permitindo visualizar e exportar o contexto, exclusivo do Mestre e respeitando permissões e privacidade de `privateNotes` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`). 🟢
- **Sem edição de metadados de campanha na preparação:** `CampaignPrepPage` não expõe formulário para editar título, tema, resumo ou regras básicas da campanha após a criação (`masterApi.updateCampaign` é chamado exclusivamente em `apps/web/src/pages/CampaignsPage.tsx:127` para alternar `status`, sem nenhum chamador em `CampaignPrepPage.tsx:1-769`). 🟢
- **Evolução validada para jornadas públicas (`/join/:roomCode`), roteamento por URL e política de rascunhos (ACH-10 / IR-16):** no estado atual do código legado, a SPA não possui roteamento por URL, não implementa clientes `PLAYER`/`TABLETOP_VIEW`, aplica sobrescrita silenciosa em `memory:<id>` e nunca lê `snapshot:<id>` (`App.tsx:6-35`, `CampaignPrepPage.tsx:83-85,109`, `client.ts:52`). **Decisão validada para evolução/reimplementação:** (1) incorporar as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador) consumindo endpoints públicos por `roomCode` fora de `masterAuth` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`); (2) implementar roteamento baseado em URL para `/campaigns/:id`, `/sessions/:id` e `/join/:roomCode`, preservando campanha e sessão após F5 e permitindo deep links (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`); (3) comparar timestamps em `memory:<id>` com aviso de escolha entre versão local e servidor, recuperar `snapshot:<id>` com opção explícita de restauração e manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Inicializar a SPA React com Tailwind v4, título em pt-BR e proxy Vite para `/api`, `/uploads` e `/socket.io` (com WebSocket habilitado) 🟢 | Must | `apps/web/src/main.tsx` monta `<App />` em `#root` e `vite.config.ts` encaminha `/api`, `/uploads` e `/socket.io` para `http://localhost:3000`. |
| RF-02 | Navegar entre as visões `campaigns`, `prep(campaignId)` e `live(sessionId, campaignId)` preservando o contexto da campanha 🟢 | Must | Abrir/criar campanha navega para `prep`; iniciar/retomar sessão navega para `live`; sair da sessão volta para `prep` da mesma campanha; voltar em `prep` retorna para `campaigns`. |
| RF-03 | Fornecer cliente HTTP `masterApi` tipado com `@rpg-game/shared`, timeout via `AbortController` (5 s padrão, 15 s upload) e erro estruturado `ApiError` 🟢 | Must | Requisições retornam payload tipado; HTTP não-2xx lança `ApiError` com `status`/`code`/`message`/`details`; timeout lança `408 TIMEOUT`; erro de rede lança `0 NETWORK_ERROR`. |
| RF-04 | Fornecer fábrica `createMasterSocket(sessionId)` conectada ao namespace `/session` com `auth: { role: 'HOST_MASTER', sessionId }` e reconexão automática 🟢 | Must | Socket conecta em `/session` com `reconnection: true`, `reconnectionDelay: 1000` e `reconnectionDelayMax: 5000`. |
| RF-05 | Persistir, carregar e remover rascunhos locais em `localStorage` sob prefixo `rpg_draft:` sem quebrar a UI em erro de storage 🟢 | Should | `saveDraft`, `loadDraft` e `clearDraft` operam sobre `rpg_draft:<key>` encapsulando `{ savedAt, value }` e silenciando exceções de quota/JSON inválido. |
| RF-06 | Listar campanhas por aba (`active` / `archived`) exibindo tema, resumo, contadores (`completedMilestones/milestones`, `scenarios`, `characters`), data de atualização e estados de loading/vazio/erro com retry 🟢 | Must | Trocar aba consulta `GET /api/campaigns?status=<tab>`; erro exibe alerta com botão "Tentar novamente"; vazio exibe estado dedicado. |
| RF-07 | Criar nova campanha via assistente modal de 2 etapas com recuperação/salvamento de rascunho `new-campaign` e criação opcional do primeiro marco 🟢 | Must | Etapa 1 valida título ≥3 e tema ≥2; etapa 2 chama `createCampaign` (+ `createMilestone` se `firstMilestone` ≥2 chars), limpa rascunho e abre `prep`. |
| RF-08 | Arquivar e restaurar campanhas com modal de confirmação explícita 🟢 | Should | Confirmar chama `PATCH /api/campaigns/:id` com `{ status: 'archived' | 'active' }` e recarrega a listagem da aba atual. |
| RF-09 | Gerenciar a preparação da campanha em 4 abas: Marcos da História (criar, alternar conclusão, reordenar ↑/↓, excluir), Cenários 2D (listar, abrir editor tilemap/image_grid, editar, excluir), Bíblia da Campanha (`loreSummary` e `privateNotes` com rascunho local) e Personagens (listar, criar, ajustar, excluir) 🟢 | Must | Cada aba reflete `CampaignDetail` carregado via `masterApi.getCampaign` e recarrega o estado após mutações bem-sucedidas. |
| RF-10 | Salvar snapshot de progresso (`POST /snapshot` com fallback de rascunho `snapshot:<id>`) e iniciar ou retomar sessão ao vivo (`POST /sessions`) a partir do cabeçalho de `CampaignPrepPage` 🟢 | Must | Botão "Salvar Progresso" exibe toast com horário de salvamento (ou alerta + rascunho local em falha); botão "Iniciar/Retomar Sessão Ao Vivo" chama `startSession` e transita para `live`. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Confiabilidade | Timeout obrigatório de 5 s em chamadas JSON e 15 s em upload de imagem via `AbortController`, evitando travamentos indefinidos da UI | `apps/web/src/api/client.ts:11,25-57,147` | 🟢 |
| Confiabilidade | Persistência defensiva de rascunhos em `localStorage` com `try/catch` para suportar quota cheia ou indisponibilidade do storage | `apps/web/src/utils/draftStorage.ts:1-25`, `CampaignsPage.tsx:87,113`, `CampaignPrepPage.tsx:109,197` | 🟢 |
| Confiabilidade | Reconexão automática do cliente Socket.IO com backoff entre 1 s e 5 s | `apps/web/src/api/socket.ts:9-11` | 🟢 |
| Usabilidade | Assistente de criação de campanha dividido em 2 etapas com no máximo 3 campos por etapa, feedback visual de progresso e confirmação explícita antes de arquivar/restaurar | `apps/web/src/pages/CampaignsPage.tsx:44,298-455` | 🟢 |
| Usabilidade | Renderização nítida de pixel art via classe CSS `.pixel-canvas` (`image-rendering: pixelated; crisp-edges`) e layout responsivo Tailwind v4 (`md:grid-cols-2 lg:grid-cols-3`) | `apps/web/src/index.css:11-14`, `CampaignsPage.tsx:201,229`, `CampaignPrepPage.tsx:500,619` | 🟢 |
| Portabilidade / Rede | Servidor de desenvolvimento Vite exposto na LAN (`host: true`, porta `5173`) com proxy transparente para backend local (`localhost:3000`) | `apps/web/vite.config.ts:7-18` | 🟢 |
| Qualidade / Manutenibilidade | Tipagem estrita TypeScript (`noEmit: true`, `jsx: react-jsx`, contratos compartilhados de `@rpg-game/shared`), porém **sem suíte de testes automatizados no pacote `@rpg-game/web`** | `apps/web/tsconfig.json:1-9`, `apps/web/package.json:6-11` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Listagem e criação de campanha com assistente e rascunho local (feliz e falha)
Dado que o Mestre acessa a SPA na visão inicial "campaigns"
Quando clica em "Nova Campanha", informa título "A Taverna Sombria" e tema "Fantasia Medieval", avança para a etapa 2, informa primeiro marco "Encontrar o informante" e clica em "Criar Campanha"
Então a UI envia POST /api/campaigns e POST /api/campaigns/:id/milestones, limpa rpg_draft:new-campaign, fecha o modal e transita para CampaignPrepPage da campanha criada

Dado que o Mestre está na etapa 1 do assistente de nova campanha
Quando informa título "Ab" (menos de 3 caracteres) e clica em "Continuar"
Então a UI bloqueia o avanço e exibe "Informe um título com pelo menos 3 caracteres para continuar." sem enviar requisição HTTP

Dado que o Mestre confirma a criação na etapa 2 mas o servidor excede 5 segundos (TIMEOUT) ou está offline
Quando a requisição falha em masterApi.createCampaign
Então a UI grava o formulário em localStorage (rpg_draft:new-campaign), mantém o modal aberto e exibe a mensagem de erro do ApiError preservando o rascunho para a próxima abertura

# Fluxo 2: Arquivamento e restauração de campanha (feliz e falha)
Dado uma campanha ativa listada na aba "Campanhas Ativas"
Quando o Mestre clica no ícone de arquivar e confirma no modal "Arquivar campanha?"
Então a UI envia PATCH /api/campaigns/:id com { status: "archived" }, fecha o modal e recarrega a aba ativa sem a campanha arquivada

Dado que o servidor retorna erro HTTP ou falha de rede ao arquivar a campanha
Quando o Mestre confirma no modal de arquivamento
Então a UI exibe o banner de erro na página com opção "Tentar novamente" e não remove a campanha da lista sem confirmação do servidor

# Fluxo 3: Preparação de campanha — Bíblia da Campanha e prevalência de rascunho (feliz e falha)
Dado que o Mestre está em CampaignPrepPage na aba "Bíblia da Campanha"
Quando edita loreSummary e privateNotes e clica em "Salvar Bíblia da Campanha"
Então a UI envia PUT /api/campaigns/:id/memory, remove rpg_draft:memory:<id>, exibe toast "Bíblia da Campanha salva com sucesso." e recarrega a campanha

Dado que o salvamento da Bíblia da Campanha falha por erro de rede ou timeout
Quando masterApi.updateMemory lança erro
Então a UI salva { loreSummary, privateNotes } em rpg_draft:memory:<id> e, na próxima carga da campanha, restaura esse rascunho local sobrescrevendo os campos retornados pelo servidor (IR-16)

# Fluxo 4: Salvar progresso e iniciar sessão ao vivo (feliz e falha)
Dado que o Mestre está em CampaignPrepPage com campanha carregada
Quando clica em "Iniciar Sessão Ao Vivo" (ou "Retomar Sessão Ao Vivo")
Então a UI envia POST /api/campaigns/:id/sessions e transita o ViewState de App para { view: 'live', sessionId, campaignId }

Dado que o servidor retorna erro ao tentar salvar progresso ou iniciar sessão
Quando handleSaveProgress falha
Então a UI grava rpg_draft:snapshot:<id>, exibe erro informando rascunho guardado localmente e mantém o Mestre em CampaignPrepPage
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Entry point, build Vite/Tailwind e proxy `/api`, `/uploads`, `/socket.io` 🟢 | Must | Infraestrutura obrigatória para carregar e comunicar a SPA em dev e produção (`vite.config.ts`, `main.tsx`, `index.html`). |
| Cliente HTTP `masterApi` com timeout e `ApiError` + fábrica `createMasterSocket` 🟢 | Must | Dependência central consumida por todas as páginas e pelas sub-units `editor-cenarios-2d` e `painel-ao-vivo`. |
| Navegação `ViewState` (`campaigns` → `prep` → `live`) 🟢 | Must | Orquestra todo o fluxo do Mestre em `App.tsx:6-35`. |
| Listagem e assistente de criação de campanhas (`CampaignsPage`) 🟢 | Must | Porta de entrada única do aplicativo; primeiro passo obrigatório para acessar preparação e sessão ao vivo. |
| Preparação de campanha em 4 abas e início de sessão (`CampaignPrepPage`) 🟢 | Must | Único ponto de gestão de marcos, memória, personagens, acesso ao editor de cenários e disparo de `startSession`. |
| Persistência resiliente de rascunhos em `localStorage` (`draftStorage`) 🟢 | Should | Melhora confiabilidade percebida (ADR-011), mas possui fallback natural em operação normal de rede. |
| Arquivamento/restauração de campanhas com confirmação 🟢 | Should | Organização do catálogo de campanhas; fluxo secundário sem impacto na sessão ao vivo. |
| Método `masterApi.getContext` 🟢 | Could | Mantido apenas como preparação de contrato para a Feature 002 (IA); 0 chamadores atuais na UI. |
| Roteamento por URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) e clientes `PLAYER` / `TABLETOP_VIEW` (ACH-10) 🟢 | Won't (no legado atual) / Must (na evolução validada) | Inexistente no código legado atual (`App.tsx:6-35`). Validado pelo stakeholder incorporar telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador) com roteamento por URL preservando contexto no F5 (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-18]`). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências em `apps/web/src` e ausência de testes automatizados de frontend (0 testes em `apps/web`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/web/index.html` | Documento raiz HTML (`#root`, `lang="pt-BR"`, carga de `/src/main.tsx`) | 🟢 |
| `apps/web/vite.config.ts` | Configuração Vite (`react`, `tailwindcss`, porta `5173`, `host: true`, proxy `/api`, `/uploads`, `/socket.io`) | 🟢 |
| `apps/web/package.json` | Manifest `@rpg-game/web`, scripts (`dev`, `build`, `preview`, `typecheck`) e dependências | 🟢 |
| `apps/web/tsconfig.json` | Configuração TypeScript da SPA (`react-jsx`, `ES2023`, `DOM`) | 🟢 |
| `apps/web/src/main.tsx` | Montagem React `createRoot` + `<StrictMode>` + import `./index.css` | 🟢 |
| `apps/web/src/index.css` | Diretiva Tailwind v4, estilos base `body` e classe `.pixel-canvas` | 🟢 |
| `apps/web/src/App.tsx` | `App`, tipo `ViewState` | 🟢 |
| `apps/web/src/api/client.ts` | `ApiError`, `request<T>`, `DEFAULT_TIMEOUT_MS`, `masterApi` (22 métodos) | 🟢 |
| `apps/web/src/api/socket.ts` | `createMasterSocket` | 🟢 |
| `apps/web/src/utils/draftStorage.ts` | `saveDraft`, `loadDraft`, `clearDraft` | 🟢 |
| `apps/web/src/pages/CampaignsPage.tsx` | `CampaignsPage`, `WizardDraft`, `EMPTY_DRAFT`, `fetchCampaigns`, `openWizard`, `nextStep`, `handleCreateCampaign`, `handleToggleArchive` | 🟢 |
| `apps/web/src/pages/CampaignPrepPage.tsx` | `CampaignPrepPage`, `PrepTab`, `showToast`, `loadCampaign`, `handleSaveProgress`, `handleStartSession`, `handleAddMilestone`, `handleToggleMilestone`, `handleMoveMilestone`, `handleDeleteMilestone`, `handleSaveMemory`, `openCharacterModal`, `handleSaveCharacter` | 🟢 |
