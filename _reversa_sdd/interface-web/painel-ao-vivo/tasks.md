# Painel Ao Vivo do Mestre, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar (e endereçar lacunas documentadas de) `interface-web/painel-ao-vivo` a partir do legado (`apps/web/src/pages/LiveSessionPage.tsx` e `apps/web/src/api/socket.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Sub-unit `interface-web/editor-cenarios-2d` com componente `PixelMapCanvas` disponível (`apps/web/src/components/PixelMapCanvas.tsx`)
- [ ] Cliente REST `masterApi` (`getCampaign`, `closeSession`, `releaseParticipant`, `addTestParticipant`) operacional (`apps/web/src/api/client.ts`)
- [ ] Backend da unit `sessoes/` expondo namespace Socket.IO `/session` e endpoints `/api/sessions/:sessionId/*` (`session.gateway.ts`, `session.routes.ts`)
- [ ] Contratos `MasterSessionState`, `CampaignDetail`, `Atmosphere`, `DiceType`, `SessionTokenView` disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts`)
- [ ] Proxy de desenvolvimento para `/api` e `/socket.io` (`ws: true`) configurado em `apps/web/vite.config.ts:10-17`

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar fábrica de socket `createMasterSocket(sessionId)` para o namespace `/session`
  - Origem no legado: `apps/web/src/api/socket.ts:1-13`
  - Critério de pronto: conecta em `io('/session', { auth: { role: 'HOST_MASTER', sessionId }, reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 5000 })`.
  - Confiança: 🟢

- [ ] T-02, Implementar ciclo de vida de conexão, carregamento inicial de campanha, heartbeat de 3 s e helper `emitCommand` em `LiveSessionPage`
  - Origem no legado: `apps/web/src/pages/LiveSessionPage.tsx:29-82,133-162`
  - Critério de pronto: chama `masterApi.getCampaign(campaignId)`, registra listeners `connect`, `disconnect`, `session:master_state` e `session:closed`, envia `master:heartbeat` a cada 3 s enquanto conectado, limpa intervalo e desconecta no unmount, exibe tela de carregamento enquanto `state == null`, banner vermelho quando `!connected`, e trata `ack` via `notify()`.
  - Confiança: 🟢

- [ ] T-03, Implementar cabeçalho de sessão com barra de convite (`roomCode` + cópia de `inviteUrl` com fallback), badge de modo de controle e botão de encerramento (`handleCloseSession`)
  - Origem no legado: `apps/web/src/pages/LiveSessionPage.tsx:84-104,141-150,164-203`
  - Critério de pronto: copia `state.inviteUrl` via `navigator.clipboard.writeText` com fallback em toast; exibe badge colorido coerente com `LOCKED_NARRATION`/`FREE_EXPLORATION`/`PLAYER_TURN`; botão `"Salvar e Encerrar Sessão"` chama `masterApi.closeSession(sessionId)` desabilitado durante o envio e invoca `onExitSession()` em sucesso.
  - Confiança: 🟢

- [ ] T-04, Implementar área de mapa 2D ao vivo com troca de cenário, seletor de atmosfera, controles de elementos reveláveis, inserção rápida de NPC e movimentação manual de tokens
  - Origem no legado: `apps/web/src/pages/LiveSessionPage.tsx:115-131,215-342`
  - Critério de pronto: seletores emitem `master:change_scenario` e `master:update_dynamic_scene { atmosphere }`; botões alternam `elementVisibility`; `handleAddNpc` adiciona NPC (`npc-guard`, nome ≥ 2 chars) no 1º spawn enviando `npcs` completo; `PixelMapCanvas` (`showHiddenForMaster`) seleciona token no 1º clique e emite `master:move_token` no 2º clique.
  - Confiança: 🟢

- [ ] T-05, Implementar controles de modo de turno (`LOCKED_NARRATION`, `FREE_EXPLORATION`, `PLAYER_TURN`), permissões granulares por participante (`canMove`, `requestedDice`/`canRollDice`) e liberação de participante
  - Origem no legado: `apps/web/src/pages/LiveSessionPage.tsx:35,376-538`
  - Critério de pronto: botões de 1 clique emitem `master:set_control_mode`; card por participante exibe status online/offline, `"Dar Turno"`, toggle `"Movimento: ON|OFF"` e select `"Pedir dado..."` (`D4..D20`) emitindo `master:set_player_permissions`; botão `UserX` aciona `masterApi.releaseParticipant(sessionId, p.id)`.
  - Confiança: 🟢

- [ ] T-06, Implementar painel privado do Mestre (`privateNotes` e `milestones`), indicador `lastDiceRoll`, simulador local de entrada de personagens (`addTestParticipant`) e log de eventos recentes (top 8)
  - Origem no legado: `apps/web/src/pages/LiveSessionPage.tsx:106-113,151-153,344-373,427-432,540-585`
  - Critério de pronto: renderiza `state.privateNotes` e `state.milestones` (riscados quando concluídos); exibe `state.lastDiceRoll` no cabeçalho da lista de jogadores; exibe botões `+ <nome>` para `unlinkedChars` chamando `masterApi.addTestParticipant`; lista até 8 eventos recentes com `type` e horário `pt-BR`.
  - Confiança: 🟢

- [ ] T-07, Implementar tratamento de `session:error`, hardening de erros REST (`getCampaign`, `releaseParticipant`), limpeza de timer em `notify()` e estabilização de `onExitSession`
  - Origem no legado (ausente no código atual): `apps/web/src/pages/LiveSessionPage.tsx:48-72,133-139,465-468`, `apps/web/src/App.tsx:19`
  - Critério de pronto (decisão validada para evolução/reimplementação): ao receber `session:error`, exibir tela de erro explícita na `LiveSessionPage` tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando o estado de loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` (sem redirecionamento automático) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`); tratar erros em `getCampaign` e `releaseParticipant` com feedback visual; cancelar `timeoutRef` anterior em `notify()`; evitar reconexão espúria por `onExitSession`.
  - Confiança: 🟢

- [ ] T-08, Implementar os 4 controles de paridade ao vivo validados pelo stakeholder e autenticação no handshake `createMasterSocket` (ACH-01)
  - Origem no legado (ausentes no código atual): `apps/web/src/pages/LiveSessionPage.tsx:115-131,322-373,509-532`, `apps/web/src/api/socket.ts:3-13`, `packages/shared/src/schemas.ts:136-149,325`
  - Critério de pronto (decisões validadas para evolução/reimplementação): (1) implementar os 4 controles respeitando permissões do Mestre e com feedback visual de sucesso/erro: remover/ocultar NPCs e escolher sprites (`npc-innkeeper`, `npc-guard`, `npc-monster`), toggle individual para revogar/conceder `canRollDice`, exibir `loreSummary` restrito ao Mestre e marcar marcos narrativos como concluídos diretamente durante a sessão (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`); (2) atualizar `createMasterSocket` para enviar a autenticação explícita do handshake `HOST_MASTER` (token efêmero de sessão do Mestre em modo `local`, ou cookie `HTTPOnly`/`Secure`/`SameSite` / JWT Bearer em `credentials`) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]`).
  - Confiança: 🟢

## Tarefas de Teste

> Nota: no estado atual do código legado, `apps/web` não possui framework de testes instalado (`apps/web/package.json`). **Decisão validada para evolução/reimplementação:** configurar **Vitest + React Testing Library** + mock de `socket.io-client` (meta mínima de 60% em `apps/web`, priorizando branches críticos incluindo conexão/reconexão de sessões e permissões) e **Playwright** para E2E dos fluxos críticos de mestre e jogador antes de executar `TT-01..TT-06` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`). 🟢

- [ ] TT-01, Teste do ciclo de vida Socket.IO: conexão `HOST_MASTER`, renderização após `session:master_state`, emissão periódica de `master:heartbeat` a cada 3 s, banner de desconexão em `disconnect`/`connect`, e chamada de `onExitSession` em `session:closed` + cleanup no unmount
- [ ] TT-02, Teste de controles de turno e permissões: emissão de `master:set_control_mode` para `LOCKED_NARRATION`, `FREE_EXPLORATION` e `PLAYER_TURN`; emissão de `master:set_player_permissions` no toggle de `canMove` e seleção de dado `D4..D20`; exibição de erro quando `ack.ok === false`
- [ ] TT-03, Teste de cena dinâmica e movimento manual de token: `master:change_scenario`, `master:update_dynamic_scene` (atmosfera, `elementVisibility`, `npcs`), seleção de token no 1º clique e emissão de `master:move_token` no 2º clique
- [ ] TT-04, Teste da barra de convite e simulador local: cópia com sucesso via clipboard, fallback em toast quando clipboard rejeita, e inclusão de personagem via `masterApi.addTestParticipant`
- [ ] TT-05, Teste de encerramento da sessão: sucesso em `masterApi.closeSession` chamando `onExitSession()`, e falha mantendo tela ativa com toast de erro e botão reabilitado
- [ ] TT-06, Teste de regressão para lacunas: recepção de `session:error` saindo do estado de loading infinito e erro em `releaseParticipant` exibindo feedback sem unhandled rejection

## Tarefas de Migração de Dados (se aplicável)

Não aplicável — esta sub-unit opera exclusivamente no cliente React/Socket.IO sobre contratos da unit `sessoes/`. 🟢

## Ordem Sugerida

1. **T-01 → T-02** — estabelecer conexão Socket.IO, heartbeat e recebimento de `session:master_state`.
2. **T-03 → T-04** — construir cabeçalho, mapa interativo e controles de cena dinâmica.
3. **T-05 → T-06** — implementar controles de turno/permissões, painel privado, simulador local e log de eventos.
4. **T-07** — blindar tratamento de erros (`session:error`, `releaseParticipant`, `getCampaign`) antes de produção.
5. **T-08** (após validação humana) — expandir UI para cobrir capacidades já existentes no backend.
6. **TT-01..TT-06** — cobrir todos os fluxos de tempo real e erro com testes automatizados.

## Lacunas Pendentes (Resolvidas via Validação Humana — 🟢)

> Todas as 5 lacunas críticas da sub-unit foram validadas pelo stakeholder em 2026-12-04 (nenhuma lacuna aberta). Os itens abaixo refletem decisões para evolução/reimplementação; o estado atual do código legado permanece documentado em `requirements.md` e `design.md`.

- **Tratamento de `session:error` no cliente — 🟢 Resolvida:** exibir tela de erro explícita na `LiveSessionPage`, tratando `INVALID_HANDSHAKE` e `NOT_FOUND` separadamente, encerrando o estado de loading, limpando conexões/listeners inválidos e oferecendo botão `"Voltar para Preparação"` (evitando redirecionamento automático) (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- **Autenticação de `HOST_MASTER` no WebSocket (ACH-01) — 🟢 Resolvida:** proteger o handshake `HOST_MASTER` com token efêmero de sessão do Mestre em modo `local` e cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em modo `credentials`, removendo `sessionId` de `PublicSessionState` caso desnecessário ao cliente público (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]`).
- **Gestão completa de NPCs e `canRollDice` — 🟢 Resolvida:** implementar controles para remover/ocultar NPCs, escolher sprites (`npc-innkeeper`, `npc-guard`, `npc-monster`) e toggle individual para revogar/conceder `canRollDice`, respeitando permissões do Mestre e com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- **Exibição de `loreSummary` e edição de marcos ao vivo — 🟢 Resolvida:** exibir `loreSummary` restrito ao Mestre e permitir marcar marcos narrativos como concluídos diretamente durante a sessão, com feedback visual de sucesso/erro (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-10]`).
- **Rota `/join/<CODE>` e cliente de jogador/tabletop (ACH-10) — 🟢 Resolvida:** criar endpoints públicos por `roomCode` fora de `masterAuth` e incorporar roteamento por URL (`/campaigns/:id`, `/sessions/:id`, `/join/:roomCode`) com telas de Jogador Mobile e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web`, substituindo o simulador local (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3, #pergunta-18]`).
