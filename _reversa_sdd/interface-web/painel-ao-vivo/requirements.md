# Painel Ao Vivo do Mestre

> Especificação de requisitos da sub-unit `interface-web/painel-ao-vivo` (página `apps/web/src/pages/LiveSessionPage.tsx` e conector WebSocket `apps/web/src/api/socket.ts`, integrados ao `PixelMapCanvas` e `masterApi`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Fornece a interface de comando em tempo real do Mestre durante uma sessão ativa de RPG (`LiveSessionPage`), sincronizada via Socket.IO no namespace `/session` (`role: 'HOST_MASTER'`) e complementada por chamadas REST (`getCampaign`, `closeSession`, `releaseParticipant`, `addTestParticipant`) (`LiveSessionPage.tsx:37-590`, `socket.ts:3-13`, `client.ts:181-196`). 🟢 Permite governar turnos e permissões de até 8 participantes, trocar cenário/atmosfera/elementos reveláveis, inserir e mover tokens no mapa 2D, consultar notas secretas/marcos privados, compartilhar código da sala e encerrar a sessão com snapshot. 🟢

## Responsabilidades

- Gerenciar o ciclo de vida da conexão Socket.IO do Mestre (`createMasterSocket`), reconexão automática, heartbeat periódico a cada 3 s (`master:heartbeat`), banner de desconexão e encerramento remoto (`session:closed`) (`LiveSessionPage.tsx:53-72,157-162`, `socket.ts:3-13`). 🟢
- Exibir o cabeçalho de comando da sessão com título da campanha, barra de convite (`roomCode` + cópia de `inviteUrl`), badge de modo de controle ativo e botão de encerramento com salvamento (`LiveSessionPage.tsx:165-203`). 🟢
- Renderizar o cenário ativo em tempo real via `PixelMapCanvas` (`showHiddenForMaster`), permitindo troca de cenário, alteração de atmosfera, alternância de visibilidade de elementos reveláveis, inserção de NPCs e movimentação manual de tokens por clique (`LiveSessionPage.tsx:215-342`). 🟢
- Operar controles de 1 clique para modos globais (`LOCKED_NARRATION`, `FREE_EXPLORATION`) e turno individual (`PLAYER_TURN`), permissões granulares por participante (`canMove`, `canRollDice` implícito, `requestedDice`) e liberação de vínculo de participante (`releaseParticipant`) (`LiveSessionPage.tsx:377-538`). 🟢
- Exibir área estritamente privada do Mestre (`privateNotes` e `milestones` em modo leitura), última rolagem de dado (`lastDiceRoll`), log condensado dos eventos recentes e simulador local de entrada de personagens via REST (`LiveSessionPage.tsx:344-373,427-432,540-585`). 🟢

## Regras de Negócio

- **Conexão Socket.IO e papel `HOST_MASTER` (ACH-01):** no estado atual do código legado, `createMasterSocket(sessionId)` conecta ao namespace `/session` enviando apenas `auth: { role: 'HOST_MASTER', sessionId }` sem token/credencial, com reconexão automática (`reconnection: true`, atraso `1000..5000 ms`) (`socket.ts:3-13`). **Decisão validada para evolução/reimplementação:** proteger o handshake `HOST_MASTER` por autenticação explícita — token efêmero de sessão do Mestre em modo `local`, e cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em modo `credentials` — e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]`). 🟢
- **Heartbeat periódico de 3 s:** enquanto o componente estiver montado, um `setInterval` de `3000 ms` emite `master:heartbeat` sempre que `socket.connected` for verdadeiro; no servidor (`session.gateway.ts:224-227`), esse evento apenas limpa eventual timer pendente, sendo a queda detectada na prática pelo evento `disconnect` (`LiveSessionPage.tsx:64-66`, `code-analysis.md:105`). 🟢
- **Eventos Socket.IO consumidos vs. ignorados no cliente:**
  - Listeners efetivamente registrados em `LiveSessionPage.tsx:59-62`: `'connect'` (`setConnected(true)`), `'disconnect'` (`setConnected(false)`), `'session:master_state'` (`setState(next)`) e `'session:closed'` (`onExitSession()`). 🟢
  - **`session:dice_rolled`:** emitido pelo servidor para a sala master (`session.gateway.ts:262`), mas **não possui listener** em `LiveSessionPage.tsx`; a última rolagem é exibida apenas quando `state.lastDiceRoll` chega via `session:master_state` subsequente (`LiveSessionPage.tsx:427-432`). 🟢
  - **`session:master_status`:** emitido pelo servidor apenas à sala pública (`session.gateway.ts:87,134`) e **não ouvido** pelo painel; o banner vermelho `'Conexão perdida — reconectando... (a sessão será travada automaticamente após 10 s de queda)'` depende exclusivamente do estado local `connected` alimentado por `connect`/`disconnect` (`LiveSessionPage.tsx:40,59-60,157-162`). 🟢
  - **`session:error` (legado sem tratamento vs. evolução validada):** no estado atual do código legado, `session:error` é emitido pelo servidor antes de desconectar em `INVALID_HANDSHAKE` ou `NOT_FOUND` (`session.gateway.ts:117,153`), mas **não possui listener** em `LiveSessionPage.tsx`; caso a sessão seja inválida ou inexistente, a tela permanece indefinidamente em `'Conectando ao Painel Ao Vivo da Sessão...'` sem botão de voltar (`LiveSessionPage.tsx:133-139`). **Decisão validada para evolução/reimplementação:** exibir tela de erro explícita na `LiveSessionPage`, tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando o estado de loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` (evitando redirecionamento automático) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). 🟢
- **Contrato uniforme de comandos com `ack`:** `emitCommand(event, payload, successMsg)` envia comandos `master:*` esperando callback `{ ok: boolean; error?: { message: string } }`; falhas mostram `ack?.error?.message || 'Não foi possível aplicar o comando.'` e sucessos opcionais mostram `successMsg` por `3500 ms` (`LiveSessionPage.tsx:48-51,74-82`). 🟢
- **Controles de modo de turno:**
  - Botão `"Travar Tudo (Narração)"` emite `master:set_control_mode { mode: 'LOCKED_NARRATION', activePlayerId: null }` (`LiveSessionPage.tsx:381-398`). 🟢
  - Botão `"Exploração Livre"` emite `master:set_control_mode { mode: 'FREE_EXPLORATION', activePlayerId: null }` (`LiveSessionPage.tsx:400-417`). 🟢
  - Botão `"Dar Turno"` de cada participante emite `master:set_control_mode { mode: 'PLAYER_TURN', activePlayerId: p.id }` (`LiveSessionPage.tsx:476-490`). 🟢
- **Permissões granulares por participante e limitações da UI:**
  - Botão `"Movimento: ON|OFF"` inverte `p.canMove` preservando `canRollDice` e `requestedDice` via `master:set_player_permissions` (`LiveSessionPage.tsx:492-507`); a UI não alerta que habilitar `canMove` durante `LOCKED_NARRATION` continua bloqueado pelo `SessionEngine` (`session-engine.ts:522`). 🟢
  - Select `"Pedir dado..."` oferece `D4`, `D6`, `D8`, `D10`, `D12`, `D20` (`DICE_OPTIONS`, `LiveSessionPage.tsx:35,509-532`); no estado atual do código legado, ao escolher um dado envia `canRollDice: true` e `requestedDice: val`, e ao voltar para `""` limpa `requestedDice: null` preservando `canRollDice: p.canRollDice` (sem botão dedicado para revogar `canRollDice` individualmente) (`LiveSessionPage.tsx:512-523`). **Decisão validada para evolução/reimplementação:** adicionar toggle individual para revogar/conceder `canRollDice`, respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). 🟢
  - Botão `UserX` ("Desvincular aparelho para reconexão") chama `masterApi.releaseParticipant(sessionId, p.id)` via REST **sem `try/catch`**, deixando erros de rede/API sem feedback visual (`LiveSessionPage.tsx:462-472`). 🟢
- **Troca de cenário e controles de cena dinâmica:**
  - Seletor de cenário lista `campaign?.scenarios` (obtidos via `masterApi.getCampaign(campaignId)` no mount, sem tratamento de erro) e emite `master:change_scenario { scenarioId }` ao escolher valor não vazio (`LiveSessionPage.tsx:54,222-235`). 🟢
  - Seletor de atmosfera emite `master:update_dynamic_scene { atmosphere }` para `'default' | 'night' | 'fog' | 'tension'` (`LiveSessionPage.tsx:237-248`). 🟢
  - Botões de elementos reveláveis alternam `elementVisibility: { [el.id]: !visible }` sobre `state.activeScenario.layers.dynamicElements` (`LiveSessionPage.tsx:292-320`). 🟢
  - Adição de NPC (`handleAddNpc`): exige `npcName.trim().length >= 2`, posiciona no 1º `spawnPoints[0]` do cenário ativo (fallback `{ x: 2, y: 2 }`), fixa `spriteId: 'npc-guard'`, `visible: true`, `id: 'npc-${Date.now()}'` e envia a **lista completa** `npcs: [...state.dynamicOverrides.npcs, novo]` via `master:update_dynamic_scene` (`LiveSessionPage.tsx:115-131`). 🟢
  - **Gestão completa de NPCs (legado incompleto vs. evolução validada):** no estado atual do código legado, embora o backend suporte `visible: boolean`, vários `spriteId` de NPC (`npc-innkeeper`, `npc-guard`, `npc-monster`) e remoção via substituição do array `npcs`, `LiveSessionPage.tsx` **não possui controles** para remover NPCs, alternar visibilidade de NPCs nem escolher sprite de NPC (`LiveSessionPage.tsx:115-131,322-340`). **Decisão validada para evolução/reimplementação:** implementar controles para remover/ocultar NPCs e escolher sprites (`npc-innkeeper`, `npc-guard`, `npc-monster`), respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). 🟢
- **Movimentação manual de tokens em 2 cliques:**
  - Sem token selecionado: clicar em `(x, y)` seleciona o primeiro token retornado por `state.tokens.find(t => t.x === x && t.y === y)` (destacando-o no canvas com borda âmbar); se vários tokens estiverem na mesma célula (ex.: spawn inicial `(1,1)` por ACH-08), apenas o primeiro da lista é selecionável (`LiveSessionPage.tsx:261-275`). 🟢
  - Com token selecionado: o próximo clique em qualquer célula `(x, y)` emite `master:move_token { tokenId, tokenType, x, y }` (ignorando obstáculos conforme privilégio do Mestre no servidor) e limpa `selectedToken = null`; não existe botão/atalho para cancelar a seleção sem emitir movimento (`LiveSessionPage.tsx:262-270`). 🟢
- **Painel privado do Mestre (`RN-06`), `loreSummary` e marcos ao vivo:**
  - No estado atual do código legado, exibe `state.privateNotes` e `state.milestones` em modo **somente leitura** e não renderiza `state.loreSummary` (`LiveSessionPage.tsx:344-373`, `schemas.ts:325`). 🟢
  - **Decisão validada para evolução/reimplementação:** exibir `loreSummary` restrito ao Mestre e permitir marcar marcos narrativos como concluídos diretamente durante a sessão, respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). 🟢
- **Barra de convite, fallback de clipboard e substituição do simulador (ACH-10):** no estado atual do código legado, exibe `state.roomCode` e copia `state.inviteUrl` via `navigator.clipboard.writeText` (com fallback em toast `'Link: ${state.inviteUrl}'`), mas o link `/join/<CODE>` ainda não possui rota implementada na SPA (`LiveSessionPage.tsx:84-93,173-186`). **Decisão validada para evolução/reimplementação:** criar endpoints públicos por `roomCode` fora de `masterAuth` e incorporar as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web`, substituindo o simulador local (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-18]`). 🟢
- **Simulador local de entrada de jogador:** exibe todos os personagens da campanha ainda não presentes em `state.participants` (`unlinkedChars`) como botões `+ <nome>`, chamando `masterApi.addTestParticipant(sessionId, { characterId, playerName: 'Jogador (${characterName})' })` via REST (`POST /api/sessions/:sessionId/participants`) (`LiveSessionPage.tsx:106-113,151-153,540-560`). 🟢
- **Log de eventos recentes:** exibe no máximo os 8 primeiros itens de `state.recentEvents` (`slice(0, 8)`), mostrando apenas `ev.type` e `new Date(ev.createdAt).toLocaleTimeString('pt-BR')` (sem `actorRole`, `actorId` ou detalhes de `payload`) (`LiveSessionPage.tsx:564-585`). 🟢
- **Encerramento da sessão:** clicar em `"Salvar e Encerrar Sessão"` chama `masterApi.closeSession(sessionId)` e, em sucesso, executa `onExitSession()` (retornando em `App.tsx:19` para `{ view: 'prep', campaignId }`); em erro, exibe toast e reabilita o botão (`setClosing(false)`). O evento remoto `session:closed` também aciona `onExitSession()` (`LiveSessionPage.tsx:62,95-104`, `App.tsx:19`). 🟢
- **Campo próprio de rolador de dados na lateral da Sessão Ao Vivo (`QuickDiceRoller`):** implementado como painel isolado na **coluna lateral direita** da `LiveSessionPage` (`LiveSessionPage.tsx:583-586`, `QuickDiceRoller.tsx`, `DiceIcon.tsx`, `quickDice.ts`), para melhor aproveitamento do espaço horizontal da página. Segue as referências visuais validadas com duas abas internas — **`Mesa`** (grade 4+3 com ícones SVG poliédricos de `d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`, controles inferiores de quantidade `1d..20d` e modificador `-20..+20`, e overlay central com fórmula, número total em destaque e detalhamento, sem animação 3D pesada) e **`Histórico`** (aba separada onde ficam as até 30 rolagens recentes da sessão com opção de limpar, mantendo a aba `Mesa` limpa sem exibir histórico na tela). O sorteio usa `crypto.getRandomValues()` com *rejection sampling* (fallback `Math.random()`) e reseta ao trocar de sessão (`key={sessionId}`). Na futura visão dos jogadores (`/join/:roomCode`), esse mesmo campo será exposto em uma **aba própria dedicada aos dados**. Esse utilitário local é independente da rolagem autoritativa server-side dos jogadores (`player:roll_dice` via `crypto.randomInt`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#observacao-1]`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Conectar como `HOST_MASTER` ao namespace `/session`, manter estado em tempo real via `session:master_state`, enviar heartbeat a cada 3 s e sinalizar queda/encerramento 🟢 | Must | Recebe estado inicial, exibe banner vermelho quando `connected === false`, envia `master:heartbeat` a cada 3 s enquanto conectado e executa `onExitSession` ao receber `session:closed`. |
| RF-02 | Controlar modos globais (`LOCKED_NARRATION`, `FREE_EXPLORATION`) e turno individual (`PLAYER_TURN`) em 1 clique 🟢 | Must | Cada botão emite `master:set_control_mode` com `ack`; badge superior e destaque de participante refletem o estado atualizado. |
| RF-03 | Ajustar permissões granulares por participante (`canMove`, `requestedDice`/`canRollDice`) e liberar vínculo de participante via REST 🟢 | Must | Emite `master:set_player_permissions` no toggle de movimento e na seleção de dado `D4..D20`; botão `UserX` chama `POST /api/sessions/:id/participants/:pid/release`. |
| RF-04 | Trocar cenário ativo, alterar atmosfera, revelar/ocultar elementos dinâmicos e adicionar NPCs na cena 🟢 | Must | Seletor emite `master:change_scenario`; atmosfera, elementos e NPCs emitem `master:update_dynamic_scene` e atualizam o `PixelMapCanvas`. |
| RF-05 | Reposicionar manualmente tokens de personagens e NPCs no mapa 2D por clique 🟢 | Must | Primeiro clique seleciona token na célula; segundo clique emite `master:move_token` para `(x, y)` e limpa seleção. |
| RF-06 | Exibir painel privado (`privateNotes`, `milestones`), barra de convite (`roomCode`/`inviteUrl`), última rolagem (`lastDiceRoll`), eventos recentes e simulador local de participantes 🟢 | Must | Dados privados exibidos somente no painel do Mestre; botão copia `inviteUrl` com fallback em toast; simulador chama `addTestParticipant` para `unlinkedChars`; log mostra até 8 eventos recentes. |
| RF-07 | Encerrar sessão salvando snapshot e retornar para preparação da campanha 🟢 | Must | Botão `"Salvar e Encerrar Sessão"` chama `POST /api/sessions/:id/close` e aciona `onExitSession()`. |
| RF-08 | Disponibilizar campo próprio de rolador de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) na lateral da Sessão Ao Vivo com abas separadas `Mesa` e `Histórico` (`QuickDiceRoller`, `questions.md#observacao-1`) 🟢 | Should | Exibe grade 4+3 com SVGs poliédricos, controles `1d..20d` e `-20..+20`, sorteia via `crypto.getRandomValues()` (fallback `Math.random()`), mostra overlay central com resultado sem animação 3D pesada e isola o histórico da sessão exclusivamente na aba `Histórico` (resetado por `sessionId`). |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Confiabilidade / Rede | Reconexão automática Socket.IO com backoff `1000 ms` a `5000 ms` e heartbeat cliente a cada `3000 ms` | `apps/web/src/api/socket.ts:9-11`, `apps/web/src/pages/LiveSessionPage.tsx:64-66` | 🟢 |
| Confiabilidade / Rede | Chamadas REST auxiliares (`getCampaign`, `closeSession`, `releaseParticipant`, `addTestParticipant`) sujeitas ao timeout global de `5000 ms` | `apps/web/src/api/client.ts:11,70-71,181-196` | 🟢 |
| Segurança (Lacuna) | Handshake WebSocket como `HOST_MASTER` não envia token/segredo de autenticação, confiando apenas em `sessionId` (ACH-01) | `apps/web/src/api/socket.ts:3-8` | 🟢 |
| Concorrência (Risco) | Inserção de NPC reenvia o array completo `state.dynamicOverrides.npcs` em `master:update_dynamic_scene`, sujeito a sobrescrita *last-write-wins* entre múltiplas abas do Mestre | `apps/web/src/pages/LiveSessionPage.tsx:118-129` | 🟢 |
| Usabilidade / Estado | Banner de desconexão informa explicitamente o limiar de 10 s de auto-lock (acoplado ao valor padrão `MASTER_HEARTBEAT_TIMEOUT_MS=10000` do servidor) | `apps/web/src/pages/LiveSessionPage.tsx:160`, `apps/server/src/config/env.ts:42` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Conexão inicial, heartbeat e encerramento (feliz e falha)
Dado uma sessão ativa com sessionId e campaignId válidos
Quando LiveSessionPage monta
Então chama masterApi.getCampaign(campaignId), abre Socket.IO em /session com auth { role: "HOST_MASTER", sessionId }, agenda master:heartbeat a cada 3000 ms e renderiza o painel ao receber session:master_state

Dado o painel conectado e o Mestre clicando em "Salvar e Encerrar Sessão"
Quando masterApi.closeSession(sessionId) responde 200
Então onExitSession() é invocado, retornando à tela de preparação e desconectando o socket com clearInterval do heartbeat

Dado um sessionId inexistente ou inválido passado ao montar LiveSessionPage
Quando o servidor emite session:error e desconecta o socket
Então, no estado atual do código legado, nenhum listener de session:error captura a falha e o painel permanece indefinidamente em "Conectando ao Painel Ao Vivo da Sessão..." (decisão validada para evolução: exibir tela de erro explícita tratando INVALID_HANDSHAKE e NOT_FOUND separadamente, encerrando o loading, limpando conexões/listeners inválidos e oferecendo botão "Voltar para Preparação" sem redirecionamento automático — questions.md#pergunta-10)

# Fluxo 2: Controle de turnos e permissões granulares (feliz e falha)
Dado uma sessão ativa com participante P1 conectado em LOCKED_NARRATION
Quando o Mestre clica em "Dar Turno" no card de P1
Então emite master:set_control_mode { mode: "PLAYER_TURN", activePlayerId: "P1" } com ack
E ao receber novo session:master_state, o badge exibe "Turno Individual: <characterName>" e P1 recebe destaque âmbar

Dado uma sessão ativa com participante P1
Quando o Mestre seleciona "Pedir D20" no select de P1
Então emite master:set_player_permissions { participantId: "P1", canMove: p.canMove, canRollDice: true, requestedDice: "D20" }

Dado um comando master:* rejeitado pelo servidor com ack { ok: false, error: { message: "Erro X" } }
Quando o callback de emitCommand executa
Então o painel exibe o toast de feedback com "Erro X" por 3500 ms

# Fluxo 3: Cena dinâmica e movimento manual de token (feliz e borda)
Dado uma sessão com cenário ativo contendo elemento dinâmico "Alçapão Secreto" (visible: false) e token "Guerreiro" em (1, 1)
Quando o Mestre clica no botão "Alçapão Secreto"
Então emite master:update_dynamic_scene { elementVisibility: { "<id>": true } }

Dado o mesmo cenário com nenhum token selecionado
Quando o Mestre clica na célula (1, 1) e em seguida clica na célula (4, 3)
Então o primeiro clique seleciona "Guerreiro" (destacado em âmbar) e o segundo emite master:move_token { tokenId, tokenType: "character", x: 4, y: 3 } e limpa selectedToken

# Fluxo 4: Convite e simulador local de participante (feliz e falha)
Dado uma sessão ativa em contexto HTTP onde navigator.clipboard.writeText rejeita
Quando o Mestre clica em "Copiar Link"
Então o painel exibe o toast fallback "Link: <inviteUrl>" sem quebrar a interface

Dado um personagem "Lyra" da campanha ainda não vinculado à sessão
Quando o Mestre clica no botão "+ Lyra" no simulador local
Então chama masterApi.addTestParticipant(sessionId, { characterId, playerName: "Jogador (Lyra)" }) e exibe toast "Lyra conectado à sala."

# Fluxo 5: Campo próprio de rolador de dados na lateral da Sessão Ao Vivo
Dado o Mestre na LiveSessionPage visualizando o painel lateral de rolador de dados na aba "Mesa" (d4, d6, d8, d10, d12, d20, d100)
Quando o Mestre ajusta opcionalmente quantidade/modificador e toca em um dado (ex.: d20 ou d100)
Então o componente sorteia localmente via crypto.getRandomValues() (ou Math.random() como fallback) sem animação 3D pesada, exibe o overlay central com fórmula, total e detalhamento sem mostrar o histórico na aba "Mesa", e registra a rolagem exclusivamente na aba separada "Histórico"
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Conexão Socket.IO `HOST_MASTER`, sincronização `session:master_state`, banner de queda e encerramento (RF-01, RF-07) 🟢 | Must | Sem o canal em tempo real e fechamento com snapshot o painel não opera. |
| Controles de turno, permissões granulares e movimentação de tokens (RF-02, RF-03, RF-05) 🟢 | Must | Operações centrais do Mestre durante a condução da mesa. |
| Troca de cenário, cena dinâmica, painel privado e convite/simulador (RF-04, RF-06) 🟢 | Must | Completam o fluxo demonstrável de sessão no MVP atual (incluindo o único modo de entrada de jogadores via simulador). |
| Tratamento de `session:error`, `try/catch` em `releaseParticipant`/`getCampaign` e estabilização de `onExitSession` 🟢 | Should (evolução validada) | No estado atual do legado não há listener de `session:error` (`LiveSessionPage.tsx:59-62,133-139`). Validado exibir tela de erro explícita tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` sem redirecionamento automático (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). |
| Gestão completa de NPCs (remover, ocultar/mostrar, escolher sprite), toggle individual de `canRollDice`, exibição de `loreSummary` e conclusão de marcos ao vivo 🟢 | Should (evolução validada) | Ausentes na UI legada (`LiveSessionPage.tsx:115-131,322-373,509-532`), mas todos os 4 controles foram validados pelo stakeholder para implementação respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). |
| Campo próprio de rolador de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`) na lateral da Sessão Ao Vivo com abas `Mesa` e `Histórico` (RF-08) 🟢 | Should | Implementado em `QuickDiceRoller.tsx`, `DiceIcon.tsx` e `quickDice.ts` usando `crypto.getRandomValues()` (fallback `Math.random()`), grade visual 4+3, controles `1d`/`+0`, overlay central de resultado e histórico isolado em aba própria, sem animação 3D pesada (`[Validado pelo stakeholder em 2026-12-04 — questions.md#observacao-1]`). |
| Cancelar seleção de token no canvas e desempate de tokens empilhados na mesma célula 🟡 | Could | Melhorias ergonômicas relevantes especialmente com spawn padrão `(1,1)` duplicado (ACH-08). |

> Prioridade inferida por papel central no fluxo ao vivo, aderência aos contratos do servidor e ausência de testes de frontend.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/web/src/pages/LiveSessionPage.tsx` | `LiveSessionPage`, `LiveSessionPageProps`, `emitCommand`, `handleCopyInvite`, `handleCloseSession`, `handleSimulateJoin`, `handleAddNpc`, `DICE_OPTIONS` | 🟢 |
| `apps/web/src/api/socket.ts` | `createMasterSocket` | 🟢 |
| `apps/web/src/api/client.ts` | `masterApi.getCampaign`, `masterApi.closeSession`, `masterApi.releaseParticipant`, `masterApi.addTestParticipant` | 🟢 |
| `apps/web/src/App.tsx` | Montagem de `LiveSessionPage` e callback `onExitSession` (`view: 'live' → 'prep'`) | 🟢 |
| `apps/web/src/components/PixelMapCanvas.tsx` | Renderização do cenário ativo, tokens, visibilidade e clique de movimento | 🟢 |
| `apps/web/src/components/QuickDiceRoller.tsx` | `QuickDiceRoller` (campo próprio lateral de dados com abas `Mesa`/`Histórico`, grade 4+3, controles `Nd`/`±M` e overlay de resultado) | 🟢 |
| `apps/web/src/components/DiceIcon.tsx` | `DiceIcon` (ilustrações SVG geométricas para `d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`) | 🟢 |
| `apps/web/src/utils/quickDice.ts` | `QUICK_DICE_OPTIONS`, `MAX_QUICK_DICE_HISTORY`, `rollDie`, `formatDiceFormula`, `formatDiceBreakdown`, `createQuickDiceRoll`, `appendRollHistory` | 🟢 |
| `apps/web/tests/quick-dice.test.ts` | Testes unitários de `quickDice.ts` (8 testes: `d4..d100`, rejection sampling, fallback `Math.random()`, múltiplos dados/modificadores, limites e histórico) | 🟢 |
| `packages/shared/src/schemas.ts` | `MasterSessionState`, `PublicSessionState`, `PublicParticipant`, `SessionTokenView`, `DiceRollEvent`, `SessionEventRecord`, `DiceType`, `Atmosphere`, `DynamicOverridesSchema` | 🟢 |
| `apps/server/src/modules/sessions/session.gateway.ts` | Contraparte servidor dos eventos `session:master_state`, `session:closed`, `session:dice_rolled`, `session:master_status`, `session:error` e comandos `master:*` | 🟢 |
