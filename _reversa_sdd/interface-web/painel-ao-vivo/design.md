# Painel Ao Vivo do Mestre, Design Técnico

> Especificação de design técnico da sub-unit `interface-web/painel-ao-vivo` (`apps/web/src/pages/LiveSessionPage.tsx` e `apps/web/src/api/socket.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Componente e Conector (`apps/web/src/`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `LiveSessionPage` | `{ sessionId: string; campaignId: string; onExitSession: () => void }` | `JSX.Element` | Página raiz da visão `'live'` em `App.tsx:14-22` (`LiveSessionPage.tsx:29-37`). |
| `QuickDiceRoller` | `{ maxHistory?: number; className?: string }` | `JSX.Element` | Campo próprio isolado na coluna lateral direita de `LiveSessionPage` (`key={sessionId}`) com abas `Mesa` e `Histórico`, grade 4+3 (`DiceIcon`), controles `Nd`/`±M` e overlay central de resultado (`QuickDiceRoller.tsx`, `DiceIcon.tsx`, `quickDice.ts`). |
| `createMasterSocket` | `(sessionId: string)` | `Socket` | Cria cliente Socket.IO em `io('/session', { auth: { role: 'HOST_MASTER', sessionId }, reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000 })` (`socket.ts:3-13`). |

### Protocolo Socket.IO (Namespace `/session`) 🟢

#### Eventos emitidos pelo cliente (`LiveSessionPage.tsx`)
| Evento | Payload | Ack / Resposta esperada | Evidência |
|--------|---------|-------------------------|-----------|
| `master:heartbeat` | *(nenhum)* | Sem ack; enviado a cada `3000 ms` se `socket.connected` | `LiveSessionPage.tsx:64-66` |
| `master:set_control_mode` | `{ mode: ControlMode, activePlayerId: string \| null }` | `{ ok, error? }` + broadcast `session:master_state` | `LiveSessionPage.tsx:384-389,403-408,479-484` |
| `master:set_player_permissions` | `{ participantId, canMove, canRollDice, requestedDice }` | `{ ok, error? }` + broadcast `session:master_state` | `LiveSessionPage.tsx:495-500,513-522` |
| `master:change_scenario` | `{ scenarioId: string }` | `{ ok, error? }` + broadcast `session:master_state` | `LiveSessionPage.tsx:225` |
| `master:update_dynamic_scene` | `{ atmosphere? } \| { elementVisibility: Record<string, boolean> } \| { npcs: NpcToken[] }` | `{ ok, error? }` + broadcast `session:master_state` | `LiveSessionPage.tsx:129,240,305-307` |
| `master:move_token` | `{ tokenId: string, tokenType: 'character' \| 'npc', x: number, y: number }` | `{ ok, error? }` + broadcast `session:master_state` | `LiveSessionPage.tsx:263-267` |

#### Eventos recebidos do servidor (`LiveSessionPage.tsx:59-62` vs `session.gateway.ts`)
| Evento | Ouvido em `LiveSessionPage`? | Tratamento atual |
|--------|------------------------------|------------------|
| `connect` (Socket.IO) | Sim (`line 59`) | `setConnected(true)` |
| `disconnect` (Socket.IO) | Sim (`line 60`) | `setConnected(false)` → exibe banner vermelho de reconexão |
| `session:master_state` | Sim (`line 61`) | `setState(next: MasterSessionState)` — fonte única de verdade da tela |
| `session:closed` | Sim (`line 62`) | Invoca `onExitSession()` |
| `session:dice_rolled` | **Não** (`session.gateway.ts:262` emite à sala master) | Ignorado diretamente; rolagem exibida via `state.lastDiceRoll` do `session:master_state` (`line 427-432`) |
| `session:master_status` | **Não** (emitido só à sala pública, `session.gateway.ts:87,134`) | Não recebido nem ouvido; UI usa `connected` local |
| `session:error` | **Não** no legado (`session.gateway.ts:117,153` emite antes de desconectar) | **Legado:** não tratado (loading eterno no handshake). **Evolução validada:** exibir tela de erro explícita tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrar loading, limpar conexões/listeners inválidos e oferecer botão `"Voltar para Preparação"` sem redirecionamento automático (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`). 🟢 |

### Endpoints REST Consumidos (`apps/web/src/api/client.ts`) 🟢

| Método | Caminho | Cliente (`masterApi`) | Uso em `LiveSessionPage.tsx` |
|--------|---------|-----------------------|------------------------------|
| GET | `/api/campaigns/:campaignId` | `getCampaign(campaignId)` (`client.ts:70-71`) | Carrega lista de `scenarios` (para o seletor) e `characters` (para o simulador local) (`line 54`) |
| POST | `/api/sessions/:sessionId/close` | `closeSession(sessionId)` (`client.ts:181-184`) | Salva snapshot e encerra a sessão (`handleCloseSession`, `line 98`) |
| POST | `/api/sessions/:sessionId/participants/:participantId/release` | `releaseParticipant(sessionId, participantId)` (`client.ts:186-190`) | Desvincula aparelho do participante (`line 466`) |
| POST | `/api/sessions/:sessionId/participants` | `addTestParticipant(sessionId, { characterId, playerName })` (`client.ts:192-196`) | Simulador local de entrada de personagem na mesa (`handleSimulateJoin`, `line 108`) |

## Fluxo Principal

### 1. Montagem e Sincronização em Tempo Real (`LiveSessionPage.tsx:53-72,133-139`) 🟢

1. Ao montar, `useEffect([sessionId, campaignId, onExitSession])` dispara `masterApi.getCampaign(campaignId)` para popular `campaign` (lista de cenários e personagens).
2. Instancia `socket = createMasterSocket(sessionId)` e guarda em `socketRef.current`.
3. Registra listeners `connect`, `disconnect`, `session:master_state` e `session:closed`.
4. Inicia `hb = setInterval(() => { if (socket.connected) socket.emit('master:heartbeat'); }, 3000)`.
5. Enquanto `state === null`, renderiza tela de carregamento `'Conectando ao Painel Ao Vivo da Sessão...'`.
6. Ao receber o primeiro `session:master_state` do `SessionGateway` (`session.gateway.ts:133`), renderiza o layout em 2 colunas (`lg:grid-cols-12`: 7 colunas para mapa + cena dinâmica + painel privado; 5 colunas para modos de turno + participantes + simulador + log de eventos).
7. No unmount (ou re-execução do `useEffect`), executa `clearInterval(hb)` e `socket.disconnect()`.

### 2. Fluxo de Comando do Mestre (`LiveSessionPage.tsx:74-82`) 🟢

1. Qualquer ação em tempo real chama `emitCommand(event, payload, successMsg?)`.
2. `socketRef.current?.emit(event, payload, ack)` envia o comando ao `SessionGateway`, que valida papel + Zod, muta o `SessionEngine`, faz `broadcastState(sessionId)` (enviando novo `session:master_state` para a sala master e `session:state` para a sala pública) e devolve `{ ok, state }` ou `{ ok: false, error }`.
3. No callback `ack`, falhas exibem `notify(ack?.error?.message || ...)` e sucessos opcionais exibem `notify(successMsg)`. A UI **não** faz atualização otimista — aguarda `session:master_state` para redesenhar.

### 3. Movimentação Manual de Token (`LiveSessionPage.tsx:254-283`) 🟢

1. `<PixelMapCanvas>` recebe `state.activeScenario`, `state.tokens`, `state.dynamicOverrides.elementVisibility`, `state.dynamicOverrides.atmosphere`, `showHiddenForMaster={true}`, `selectedTokenId={selectedToken?.id || null}` e `onCellClick`.
2. Clique 1 (sem `selectedToken`): busca `state.tokens.find((t) => t.x === x && t.y === y)`; se encontrado, grava `{ id, type, name }` em `selectedToken`.
3. Clique 2 (com `selectedToken`): emite `master:move_token` com `{ tokenId: selectedToken.id, tokenType: selectedToken.type, x, y }` e redefine `selectedToken = null`.

## Fluxos Alternativos

- **Queda temporária de rede (`LiveSessionPage.tsx:59-60,157-162`):** evento `disconnect` muda `connected = false` e renderiza barra fixa vermelha no topo avisando sobre a trava automática após 10 s; quando Socket.IO reconecta (`connect`), o banner some e o servidor reenvia `session:master_state` (mantendo `LOCKED_NARRATION` se o auto-lock tiver disparado). 🟢
- **Falha ao copiar link de convite (`LiveSessionPage.tsx:84-93`):** se `navigator.clipboard.writeText(state.inviteUrl)` lançar erro (ex.: origem HTTP não-localhost), o `catch` exibe o link completo no banner de feedback via `notify('Link: ...')`. 🟢
- **Campanha sem cenários (`LiveSessionPage.tsx:284-288`):** quando `state.activeScenario === null`, substitui o `PixelMapCanvas` por aviso orientando voltar à preparação. 🟢
- **Erro ao encerrar sessão (`LiveSessionPage.tsx:95-104`):** se `masterApi.closeSession` falhar, exibe toast com `err.message`, restaura `setClosing(false)` e mantém o Mestre na tela. 🟢
- **Encerramento disparado externamente (`LiveSessionPage.tsx:62`):** receber `session:closed` (ex.: encerramento por outra aba do Mestre) chama `onExitSession()` imediatamente sem requerer ação local. 🟢

## Dependências

- **`socket.io-client` (`^4.8.1`)** — transporte WebSocket/polling gerenciado por `createMasterSocket` (`socket.ts:1`). 🟢
- **`apps/web/src/components/PixelMapCanvas.tsx`** — visualização do mapa 2D, tokens, elementos ocultos/revelados, atmosfera e seleção/movimento por clique (`LiveSessionPage.tsx:27,254-276`). 🟢
- **`apps/web/src/api/client.ts` (`masterApi`)** — operações REST auxiliares (`getCampaign`, `closeSession`, `releaseParticipant`, `addTestParticipant`). 🟢
- **`@rpg-game/shared`** — tipos `MasterSessionState`, `CampaignDetail`, `Atmosphere`, `DiceType` (`LiveSessionPage.tsx:2-7`). 🟢
- **`apps/web/src/App.tsx`** — controle de navegação (`view: 'live' → 'prep'`) via prop `onExitSession`. 🟢
- **`apps/web/vite.config.ts`** — proxy de `/api`, `/uploads` e `/socket.io` (com `ws: true`) para `http://localhost:3000` em desenvolvimento (`vite.config.ts:10-17`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Arquitetura sem estado otimista no cliente: comandos `master:*` apenas notificam feedback via `ack` e delegam a atualização visual ao broadcast autoritativo `session:master_state` | `apps/web/src/pages/LiveSessionPage.tsx:61,74-82` | 🟢 |
| Separação híbrida REST + Socket.IO: listagem de campanha, entrada simulada, liberação de participante e encerramento via REST; controle em tempo real via Socket.IO | `apps/web/src/pages/LiveSessionPage.tsx:54,65,98,108,466` | 🟢 |
| Inclusão de simulador local de entrada de personagens (`addTestParticipant`) diretamente no painel do Mestre para viabilizar testes de turno antes da construção do cliente mobile (ACH-10) | `apps/web/src/pages/LiveSessionPage.tsx:106-113,540-560` | 🟢 |
| Reutilização de `PixelMapCanvas` com `showHiddenForMaster={true}` fixo para o Mestre | `apps/web/src/pages/LiveSessionPage.tsx:254-276` | 🟢 |
| Heartbeat explícito a cada 3 s no cliente (`master:heartbeat`), embora o servidor arme o timer apenas em `disconnect` | `apps/web/src/pages/LiveSessionPage.tsx:64-66`, `apps/server/src/modules/sessions/session.gateway.ts:224-227,270-276` | 🟢 |
| **Campo próprio de rolador de dados na lateral da Sessão Ao Vivo:** painel isolado em coluna lateral dedicada (`xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)_minmax(290px,330px)]`), desacoplado de Socket.IO, com abas `Mesa` (grade 4+3 de poliedros SVG para `d4..d100`, controles `1d`/`+0` e overlay central de resultado, sem animação 3D pesada) e `Histórico` (separado da tela principal), usando `crypto.getRandomValues()` (com *rejection sampling* e fallback `Math.random()`) | `apps/web/src/components/QuickDiceRoller.tsx`, `apps/web/src/components/DiceIcon.tsx`, `apps/web/src/utils/quickDice.ts`, `apps/web/src/pages/LiveSessionPage.tsx:210,583-586` (`questions.md#observacao-1`) | 🟢 |

## Estado Interno

Estados React em `LiveSessionPage` (`LiveSessionPage.tsx:38-46`): 🟢
- `state: MasterSessionState | null` — snapshot autoritativo mais recente recebido em `session:master_state`.
- `campaign: CampaignDetail | null` — carregado uma única vez via REST no mount (fornece `scenarios` e `characters`).
- `connected: boolean` — inicializado em `true` (mesmo antes do evento `connect`!) e alternado por `connect`/`disconnect`.
- `copied: boolean` — indicador efêmero de 2 s após copiar `inviteUrl`.
- `selectedToken: { id: string; type: 'character' | 'npc'; name: string } | null` — token atualmente selecionado para movimento manual no mapa.
- `npcName: string` — campo controlado para inserção de novo NPC.
- `closing: boolean` — bloqueia cliques duplicados em `"Salvar e Encerrar Sessão"`.
- `feedback: string | null` — toast temporário (`3500 ms`).
- `socketRef: MutableRefObject<Socket | null>` — instância ativa do socket.

## Observabilidade

- Sem emissão de logs estruturados, métricas ou rastreamento de latência de `ack` no cliente (`LiveSessionPage.tsx`). 🟢
- Feedback visual efêmero centralizado em `notify(msg)` (`LiveSessionPage.tsx:48-51,205-211`); chamadas `masterApi.getCampaign` (`line 54`) e `masterApi.releaseParticipant` (`line 466`) não possuem tratamento de erro (`catch`). 🟢
- Histórico de auditoria do servidor é exposto parcialmente na caixa `"Eventos Recentes da Sessão"` (máx. 8 registros, somente `ev.type` + horário) (`LiveSessionPage.tsx:564-585`). 🟢

## Riscos e Lacunas

- 🟢 **Sem listener para `session:error` no legado:** no estado atual do código legado, erro de handshake (`INVALID_HANDSHAKE`) ou sessão inexistente (`NOT_FOUND`) desconecta o socket silenciosamente e prende a página em `"Conectando ao Painel Ao Vivo da Sessão..."` sem ação de escape (`LiveSessionPage.tsx:59-62,133-139`). **Decisão validada para evolução/reimplementação:** exibir tela de erro explícita tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando o loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` (evitando redirecionamento automático) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- 🟢 **Ausência de gestão completa de NPCs na UI legada:** no estado atual do código legado, é impossível remover NPC, alternar visibilidade (`visible`) ou selecionar `spriteId` (hardcoded em `'npc-guard'`) (`LiveSessionPage.tsx:115-131,322-340`). **Decisão validada para evolução/reimplementação:** implementar controles para remover/ocultar NPCs e escolher sprites (`npc-innkeeper`, `npc-guard`, `npc-monster`) respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- 🟢 **Impossibilidade de revogar `canRollDice` individualmente na UI legada:** no estado atual do código legado, limpar o select `"Pedir dado..."` mantém `canRollDice: p.canRollDice` (`true`) (`LiveSessionPage.tsx:512-523`). **Decisão validada para evolução/reimplementação:** implementar toggle individual para revogar/conceder `canRollDice`, respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- 🟢 **Autenticação ausente no WebSocket `HOST_MASTER` no legado (ACH-01):** no estado atual do código legado, `createMasterSocket` envia apenas `sessionId` público sem credencial (`socket.ts:3-8`). **Decisão validada para evolução/reimplementação:** proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em modo `credentials`) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]`).
- 🟢 **`inviteUrl` aponta para rota SPA inexistente no legado (ACH-10):** no estado atual do código legado, o link copiado (`/join/<CODE>`) cai na lista de campanhas do Mestre. **Decisão validada para evolução/reimplementação:** criar endpoints públicos por `roomCode` fora de `masterAuth` e incorporar roteamento por URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) com telas de Jogador Mobile e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web`, substituindo o simulador local (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-18]`).
- 🟢 **Reconexão espúria por dependência `onExitSession` no `useEffect` (`apps/web/src/pages/LiveSessionPage.tsx:72`, `apps/web/src/App.tsx:19`):** `App.tsx` passa função inline nova a cada render e `LiveSessionPage` inclui `onExitSession` nas dependências do `useEffect` que abre/desconecta o socket.
- 🟢 **`loreSummary` transmitido e não exibido na UI legada + marcos somente leitura (`apps/web/src/pages/LiveSessionPage.tsx:344-373`, `packages/shared/src/schemas.ts:325`):** no estado atual do legado, `loreSummary` não é renderizado e marcos são somente leitura. **Decisão validada para evolução/reimplementação:** exibir `loreSummary` restrito ao Mestre e permitir marcar marcos narrativos como concluídos diretamente durante a sessão com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- 🟢 **Rejeições não tratadas em `getCampaign` (`LiveSessionPage.tsx:54`) e `releaseParticipant` (`LiveSessionPage.tsx:466`):** chamadas assíncronas sem `.catch()` ou `try/catch`, deixando falhas sem feedback visual.
- 🟢 **Condição de corrida em `handleAddNpc` (`LiveSessionPage.tsx:118-129`) e ID baseado em `Date.now()`:** reenvia lista inteira `state.dynamicOverrides.npcs` em vez de patch incremental, usando `id: 'npc-${Date.now()}'`.
- 🟢 **Sobreposição de timers em `notify()` (`LiveSessionPage.tsx:48-51`):** `setTimeout(() => setFeedback(null), 3500)` não cancela timer anterior, fazendo novas mensagens desaparecerem prematuramente.
- 🟢 **Empilhamento de tokens na mesma célula e falta de cancelamento de seleção (`LiveSessionPage.tsx:261-275`):** `state.tokens.find(...)` seleciona sempre o primeiro token da célula (problemático com spawn padrão `(1,1)` duplicado, ACH-08) e não há botão/tecla para limpar `selectedToken`.
- 🟢 **Status inicial `connected = true` antes do `connect` (`LiveSessionPage.tsx:40`):** `useState(true)` inicia como conectado antes do evento `connect` do Socket.IO.
- 🟢 **Sem testes automatizados no frontend no legado (`apps/web/package.json:6-11`):** **decisão validada para evolução/reimplementação:** adotar Vitest + React Testing Library para `apps/web` (cobertura mínima de 60% priorizando branches críticos, incluindo conexão/reconexão de sessões) e Playwright para E2E (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`).
- 🟢 **Campo próprio de rolador de dados na lateral da Sessão Ao Vivo (`QuickDiceRoller.tsx`):** implementado como painel isolado na coluna lateral direita da `LiveSessionPage` (aproveitando melhor o espaço horizontal) com abas `Mesa` e `Histórico` separadas, grade 4+3 com SVGs poliédricos (`d4..d100`), controles `1d`/`+0`, overlay central de resultado via `crypto.getRandomValues()` (fallback `Math.random()`), histórico em memória restrito à aba `Histórico`, sem animação 3D pesada e sem alterar o contrato autoritativo server-side de `player:roll_dice`; na futura visão mobile dos jogadores, o mesmo campo será oferecido em uma aba própria (`[Validado pelo stakeholder em 2026-12-04 — questions.md#observacao-1]`).
