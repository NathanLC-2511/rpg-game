# Interface Web (Painel do Mestre), Lacunas e Perguntas para Validação Humana

> Consolidação de lacunas (🔴) e inferências críticas (🟡) da unit `interface-web` (`apps/web/src`) que exigem decisão de produto ou técnica antes de evoluções/reimplementação.
> Escala de confiança: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## Perguntas Respondidas (🟢)

### Q-WEB-01 — Ausência de rota `/join/:roomCode` e clientes `PLAYER` / `TABLETOP_VIEW` (ACH-10) 🟢
- **Contexto no código:** O servidor gera `inviteUrl` no formato `<PUBLIC_BASE_URL>/join/<ROOM_CODE>` (`apps/server/src/modules/sessions/session-engine.ts`) e suporta os papéis `PLAYER` e `TABLETOP_VIEW` no Socket.IO (`session.gateway.ts`), porém `apps/web/src/App.tsx:6-35` não trata rotas de URL e `apps/web/src/api/socket.ts:3-13` cria apenas sockets `HOST_MASTER`. Ao abrir o link de convite, o fallback SPA do Express carrega `CampaignsPage` (Painel do Mestre).
- **Pergunta:** As interfaces de **Jogador Mobile (`/join/:roomCode`)** e **Mesa Compartilhada (`TABLETOP_VIEW`)** devem ser incorporadas nesta mesma SPA `apps/web` com roteamento público separado do Painel do Mestre, ou serão entregues em outra fase/aplicação?
- **Impacto:** Define a introdução de roteamento por URL, novos clientes Socket.IO (`PLAYER`/`TABLETOP_VIEW`), novas páginas e separação do bundle/autenticação entre Mestre e Jogadores.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]`)
- **Resposta:** Sim — criar endpoints públicos por `roomCode` fora de `masterAuth`, incorporando as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador).

### Q-WEB-02 — Resolução de conflito entre rascunho local e servidor (IR-16) e rascunho de snapshot não lido 🟢
- **Contexto no código:** Em `CampaignPrepPage.tsx:83-85`, ao carregar a campanha, `loadDraft('memory:' + campaignId)` prevalece incondicionalmente sobre `data.memory` vindo do servidor, sem comparar `draftMem.savedAt` com `data.memory.updatedAt` e sem qualquer banner informando que há um rascunho local ativo. Além disso, `handleSaveProgress` grava `rpg_draft:snapshot:<id>` em caso de falha (`CampaignPrepPage.tsx:109`), mas nenhum ponto do código chama `loadDraft('snapshot:...')`.
- **Pergunta:** Qual política deve vigorar ao detectar rascunho local divergente do servidor — (a) comparar timestamps e só oferecer rascunho se for mais recente, (b) exibir banner explícito com botões *"Restaurar rascunho local"* / *"Descartar e usar servidor"*, ou (c) manter sobrescrita automática? E o rascunho `snapshot:<id>` deve ganhar fluxo de reenvio automático ou ser removido?
- **Impacto:** Evita perda silenciosa de edições feitas em outro navegador/dispositivo e elimina estado morto em `localStorage`.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`)
- **Resposta:** Implementar resolução de conflitos de `memory:<id>` comparando timestamps e exibindo aviso para o usuário escolher entre versão local e versão do servidor; implementar recuperação de `snapshot:<id>` com opção explícita de restauração; manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados.

### Q-WEB-03 — Ausência de roteamento por URL e perda de contexto ao recarregar (F5) 🟢
- **Contexto no código:** `App.tsx:6-12` armazena a tela atual apenas em `useState<ViewState>({ view: 'campaigns' })`. Recarregar a página durante a preparação ou durante uma sessão ao vivo descarta o estado da tela e devolve o Mestre para `CampaignsPage`, sem suporte aos botões Voltar/Avançar do navegador nem deep links (`/campaigns/:id`, `/sessions/:id`).
- **Pergunta:** Devemos introduzir roteamento baseado em URL (ex.: React Router ou History API) para preservar a tela atual no F5 e viabilizar `/join/:roomCode`, ou manter a navegação interna simples em estado React?
- **Impacto:** Altera `App.tsx`, integração com o fallback SPA do Express e reconexão do Mestre após recarregar o navegador em sessão ao vivo.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`)
- **Resposta:** Implementar roteamento baseado em URL para `/campaigns/:id`, `/sessions/:id` e `/join/:roomCode`, preservando a campanha e a sessão após F5 e permitindo deep links.

### Q-WEB-04 — Estratégia para cobertura de testes automatizados de frontend (0 testes no legado) 🟢
- **Contexto no código:** `apps/web/package.json:6-11` possui apenas `dev`, `build`, `preview` e `typecheck`. Não há nenhum teste unitário, de componente ou E2E cobrindo `masterApi`, `draftStorage`, `createMasterSocket`, `CampaignsPage` ou `CampaignPrepPage` (`code-analysis.md` §7).
- **Pergunta:** Qual stack e nível mínimo de testes devem ser adotados para `interface-web` (ex.: Vitest + React Testing Library para `client.ts`/`draftStorage.ts`/páginas e Playwright para fluxo completo com backend)?
- **Impacto:** Define dependências de desenvolvimento, pipeline de CI e critérios de aceite para refatorações na UI.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`)
- **Resposta:** Adotar Vitest + React Testing Library para `apps/web`, Playwright para E2E dos fluxos críticos (mestre e jogador) e cobertura mínima de 60% em `apps/web` (priorizando cobertura de branches nos módulos críticos: autenticação, permissões, navegação, edição de personagens/cenários, conexão/reconexão de sessões, persistência de rascunhos e validações), executando a suíte antes de integrar novas funcionalidades e em cada alteração relevante.

### Q-WEB-05 — Destino do método ocioso `masterApi.getContext` (Feature 002 — IA) 🟢
- **Contexto no código:** `apps/web/src/api/client.ts:94-95` define `masterApi.getContext(campaignId)` apontando para `GET /api/campaigns/:campaignId/context`, porém nenhuma tela ou componente o invoca; `CampaignPrepPage.tsx:553-556` mostra apenas o selo informativo `"Contrato pronto para IA (Feature 002)"`.
- **Pergunta:** `masterApi.getContext` deve ser mantido como contrato reservado para o futuro Assistente de IA (ou ganhar botão de inspeção/exportação de contexto na aba Bíblia da Campanha), ou removido até o início da Feature 002?
- **Impacto:** Mantém a superfície do cliente HTTP coerente com o roadmap da Feature 002.
- **Status:** ✅ Respondida (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-18]`)
- **Resposta:** Expor `masterApi.getContext` na aba Bíblia da Campanha permitindo visualizar e exportar o contexto, exclusivo do Mestre e respeitando permissões e privacidade de `privateNotes`.

---

## Pontos Inferidos para Confirmação (🟡)

### Q-WEB-06 — Exclusão imediata de cenários e personagens sem confirmação nem `try/catch` 🟡
- **Contexto no código:** Em `CampaignsPage.tsx:426-455`, arquivar uma campanha (ação reversível) exige modal de confirmação. Paradoxalmente, em `CampaignPrepPage.tsx:525-528` e `656-659`, excluir um cenário ou personagem (ações irreversíveis com `ON DELETE CASCADE`) executa diretamente `masterApi.deleteScenario` / `deleteCharacter` sem modal de confirmação e sem `try/catch` (erros viram *unhandled promise rejection*).
- **Pergunta:** Devemos adicionar modal de confirmação e tratamento de erro com feedback visual em `deleteScenario` e `deleteCharacter`?

### Q-WEB-07 — Duplicação de campanha em retry após timeout de 5 s e mensagem fixa em `client.ts` 🟡
- **Contexto no código:** Em `CampaignsPage.tsx:95-118`, se `createCampaign` demorar mais de 5 s no cliente (timeout `408`) mas concluir no servidor — ou se `createMilestone` falhar na sequência — o formulário continua aberto com rascunho salvo, permitindo que um segundo clique crie uma campanha duplicada (ADR-011). Ademais, `client.ts:52` sempre exibe `"A solicitação excedeu 5 segundos. Seus dados foram preservados localmente."`, mesmo no upload de imagem (timeout de `15000 ms`) ou em operações de leitura sem rascunho.
- **Pergunta:** A mensagem de timeout deve refletir dinamicamente `timeoutMs` e evitar afirmar preservação local em chamadas sem rascunho? E a criação com 1º marco deve ser idempotente (ou desacoplar falha do 1º marco da criação já concluída da campanha)?

### Q-WEB-08 — Edição de metadados da campanha e atributos completos de personagem 🟡
- **Contexto no código:** `CampaignPrepPage.tsx` não possui UI para editar `title`, `theme`, `summary` ou `basicRules` da campanha após sua criação (embora `masterApi.updateCampaign` suporte esses campos). No modal de personagem (`CampaignPrepPage.tsx:204-240,674-766`), apenas `hp` é editável (não há inputs para `strength`, `agility`, `intelligence`, `charisma`) e `maxHp` nunca pode ser reduzido (`Math.max(charHp, maxHp)`).
- **Pergunta:** Essa simplificação é intencional para reduzir carga cognitiva do Mestre iniciante, ou devemos expor edição de metadados da campanha e de todos os atributos (incluindo `maxHp` editável)?

### Q-WEB-09 — Suporte futuro a `AUTH_MODE=credentials` na camada HTTP/UI 🟡
- **Contexto no código:** `apps/web/src/api/client.ts:30-37` não envia header `Authorization` nem trata respostas `401 UNAUTHORIZED` com redirecionamento para login, e `CampaignsPage.tsx:141` exibe o texto estático `"Painel do Mestre • Modo Local"`.
- **Pergunta:** O cliente web permanecerá restrito ao modo local na v1 ou já deve prever interceptação de `401` e detecção dinâmica do modo de autenticação do servidor?
