# User Stories — Sessão Ao Vivo

> Artefato global de User Stories do fluxo de **Sessão Ao Vivo** (abertura/encerramento com código de sala, entrada e gestão de participantes, controle de turnos e permissões granulares, queda do Mestre com auto-lock, troca de cenário e cena dinâmica, movimentação autoritativa, rolagem de dados no servidor e sigilo do Mestre).
>
> **Personas envolvidas:** Mestre de Campanha, Jogador Iniciante e Jogador Experiente e Improvisador (`_reversa_sdd/personas.md` — Personas 1, 2 e 3; perfis de persona marcados como 🟡 PLANEJADO na origem).
> **Units SDD relacionadas:** `sessoes/`, `sessoes/controle-de-turnos/`, `sessoes/tabuleiro-e-dados/`, `campanhas/memoria-e-contexto-ia/`, `interface-web/`, `interface-web/editor-cenarios-2d/`, `interface-web/painel-ao-vivo/`.
> **Escala de confiança e status:**
> - 🟢 **CONFIRMADO** — Fluxo implementado ponta a ponta e verificado diretamente no código-fonte.
> - 🟡 **INFERIDO / PARCIAL** — Fluxo parcialmente implementado, com limitações relevantes na UI ou lacunas de segurança/consistência no legado.
> - 🔴 **LACUNA** — Fluxo implementado apenas no backend sem cliente web (jogador/mesa compartilhada), ou falha crítica aberta que impede a jornada real.

## Resumo do Fluxo

| ID | Título | Persona(s) | Prioridade (MoSCoW) | Status no Legado | Confiança |
|----|--------|------------|---------------------|------------------|-----------|
| `US-LIVE-01` | Abrir e encerrar sessão ao vivo com `roomCode` e snapshot | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-LIVE-02` | Entrar e reconectar na sessão pelo celular via link ou código (`ACH-03`/`ACH-10`) | Jogador Iniciante; Jogador Experiente | Must | Apenas backend sem UI 🔴 | 🔴 |
| `US-LIVE-03` | Gerenciar participantes, simular entrada local e liberar aparelho | Mestre de Campanha | Must / Should | Implementado completo 🟢 | 🟢 |
| `US-LIVE-04` | Controlar modos de turno e permissões granulares em tempo real | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-LIVE-05` | Travar a mesa automaticamente em queda do Mestre (> 10 s) e reconectar | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-LIVE-06` | Trocar cenário ativo e adaptar cena dinâmica (`ACH-02`/`ACH-15`) | Mestre de Campanha | Must / Should | Parcial 🟡 (vazamento de ocultos + UI sem gestão de NPCs) | 🟡 |
| `US-LIVE-07` | Reposicionar tokens no mapa 2D com precedência sobre obstáculos | Mestre de Campanha | Must | Implementado completo 🟢 | 🟢 |
| `US-LIVE-08` | Movimentar personagem com validação autoritativa em 5 estágios (`ACH-10`) | Jogador Experiente; Jogador Iniciante | Must | Apenas backend sem UI 🔴 | 🔴 |
| `US-LIVE-09` | Rolar dados solicitados com sorteio seguro no servidor (`ACH-10`/`ACH-11`) | Jogador Iniciante; Jogador Experiente | Must | Apenas backend sem UI 🔴 | 🔴 |
| `US-LIVE-10` | Consultar notas privadas e marcos ao vivo com sigilo (`ACH-01`) | Mestre de Campanha | Must | Parcial 🟡 (projeção pública limpa 🟢; WS `HOST_MASTER` sem auth 🔴) | 🟡 |

---

## US-LIVE-01 — Abrir e encerrar sessão ao vivo com `roomCode` e snapshot 🟢

**Como** Mestre de Campanha,
**quero** abrir (ou retomar) uma sessão ao vivo a partir da preparação obtendo um código de sala legível e, ao final da partida, encerrar salvando automaticamente um snapshot da campanha,
**para** conduzir a mesa sem risco de abrir salas duplicadas e garantir o registro do progresso ao terminar. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas: `startSession` não bloqueia campanhas `archived`, e `status = 'paused'` existe nos tipos mas nunca é usado — `ACH-12` 🟡; snapshot salvo no fechamento ainda não possui rotina de restauração — `ACH-05` 🔴).
- **Units SDD relacionadas:** `sessoes/`, `campanhas/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Abertura idempotente com roomCode seguro e encerramento com snapshot
Dado uma campanha pertencente ao Mestre sem sessão ativa em CampaignPrepPage
Quando o Mestre clica em "Iniciar Sessão Ao Vivo" (POST /api/campaigns/:campaignId/sessions)
Então o servidor responde 201 com roomCode de 6 caracteres do alfabeto seguro (sem I, O, 0, 1), inviteUrl "<PUBLIC_BASE_URL>/join/<roomCode>", status "active", controlMode "LOCKED_NARRATION", cenário inicial (currentScenarioId ou 1º cenário ou null) e evento MODE_CHANGED (SESSION_STARTED)
E uma segunda chamada POST /api/campaigns/:campaignId/sessions enquanto a sessão está ativa responde 200 retornando a mesma sessão existente (IR-02)
E ao clicar em "Salvar e Encerrar Sessão" (POST /api/sessions/:sessionId/close), o servidor salva snapshot em campaigns.snapshot_json, marca status "closed" e controlMode "LOCKED_NARRATION", registra SESSION_CLOSED, emite session:closed às salas e retorna a UI para CampaignPrepPage

# Cenário de falha: Campanha de outro Mestre ou exaustão de código de sala
Dado um campaignId inexistente ou pertencente a outro Mestre
Quando envia POST /api/campaigns/:campaignId/sessions ou POST /api/sessions/:sessionId/close
Então a API responde 404 NOT_FOUND sem criar ou encerrar sessão
E caso a geração do roomCode esgote 20 tentativas de unicidade, o servidor lança 500 ROOM_CODE_EXHAUSTED

# Cenário de borda: Cópia de convite em HTTP sem clipboard seguro
Dado uma sessão aberta em rede local (HTTP) onde navigator.clipboard.writeText falha
Quando o Mestre clica em "Copiar Link" em LiveSessionPage
Então a interface exibe o toast fallback "Link: <inviteUrl>" sem quebrar o painel
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`startSession`, `closeSession`, geração de `roomCode`, `L25,L94-L108,L181-L220,L630-L656`) 🟢
- `apps/server/src/modules/sessions/session.routes.ts` (`POST /campaigns/:campaignId/sessions`, `POST /sessions/:sessionId/close`, `L20-L38`) 🟢
- `apps/web/src/pages/CampaignPrepPage.tsx` (`handleStartSession`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (`handleCopyInvite`, `handleCloseSession`, listener `session:closed`, `L62,L84-L104,L165-L203`) 🟢
- `apps/server/tests/master-api.test.ts` (testes de início e encerramento de sessão) 🟢

---

## US-LIVE-02 — Entrar e reconectar na sessão pelo celular via link ou código (`ACH-03`/`ACH-10`) 🔴

**Como** Jogador Iniciante (ou Jogador Experiente e Improvisador),
**quero** entrar na sessão pelo celular usando o link `/join/<roomCode>` ou o código da mesa, selecionar meu personagem e acompanhar o tabuleiro na tela compartilhada (`TABLETOP_VIEW`), podendo reconectar sem perder meu vínculo,
**para** participar da partida rapidamente sem instalar nada e sem depender de cadastros complexos. 🔴

- **Prioridade MoSCoW:** Must 🟢 (essencial para completar a proposta do produto)
- **Status no legado:** Apenas backend sem UI 🔴 — O motor `SessionEngine.joinParticipant` (com limite de 8 participantes, `playerToken` de 192 bits e reentrada idempotente) e o gateway Socket.IO (`PLAYER` e `TABLETOP_VIEW` em `/session`) existem e são testados no servidor 🟢, **porém**:
  1. **`ACH-03`:** `POST /api/sessions/:sessionId/participants` exige `masterAuth` (em `AUTH_MODE=credentials` bloqueia jogadores externos; em `local` não valida posse nem usa `roomCode`), e não existe endpoint público por `roomCode` (`app.ts:63,75`, `session.routes.ts:40-53`). 🔴
  2. **`ACH-10`:** A SPA React (`apps/web`) não possui roteamento por URL, não implementa `/join/:roomCode` nem telas/clientes Socket.IO para `PLAYER` ou `TABLETOP_VIEW`; abrir `inviteUrl` renderiza `CampaignsPage` do Mestre. 🔴
  3. **`IR-09`:** `joinParticipant` verifica lotação (`>= 8`) antes da idempotência, bloqueando reentrada via REST quando a sala já tem 8 jogadores (embora reconexão WebSocket com `playerToken` funcione). 🟢
- **Units SDD relacionadas:** `sessoes/`, `interface-web/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz (backend atual): Entrada de participante, reentrada idempotente e conexão WebSocket
Dado uma sessão ativa com menos de 8 participantes e um personagem pertencente à campanha
Quando envia POST /api/sessions/:sessionId/participants com { characterId, playerName }
Então o servidor responde 201 com { id, playerToken (48 chars hex / 192 bits), playerName, characterId }, atribuindo can_move=1 e can_roll_dice=1 apenas se controlMode for FREE_EXPLORATION (0 nos demais modos)
E uma nova chamada para o mesmo personagem (com sala < 8) atualiza playerName/connection_status="online" e devolve o mesmo playerToken (IR-01/IR-05)
E ao conectar no namespace /session com auth { role: "PLAYER", roomCode, playerToken } (ou { role: "TABLETOP_VIEW", roomCode }), o cliente entra na sala pública e recebe session:state

# Cenário de falha: Sala cheia (8 jogadores), sessão encerrada ou handshake inválido
Dado uma sessão ativa já com 8 participantes vinculados
Quando envia POST /api/sessions/:sessionId/participants (mesmo para personagem já vinculado — IR-09)
Então a API responde 409 ROOM_FULL ("Sala cheia (máximo de 8 jogadores).")
E em sessão com status "closed", a API responde 409 SESSION_CLOSED
E um cliente WebSocket conectando em /session sem role ou com playerToken/roomCode inválido recebe session:error (INVALID_HANDSHAKE ou NOT_FOUND) e é desconectado

# Cenário de lacuna (ACH-03 / ACH-10): Acesso ao link de convite no navegador
Dado um jogador acessando <PUBLIC_BASE_URL>/join/<ROOM_CODE> no celular
Quando o Express serve o fallback SPA da interface web atual
Então (comportamento legado) não há rota /join/:roomCode nem cliente PLAYER/TABLETOP_VIEW, e o navegador renderiza CampaignsPage do Painel do Mestre (lacuna 🔴 ACH-10)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`joinParticipant`, `MAX_PLAYERS_PER_SESSION = 8`, `L26,L236-L282`) 🟢
- `apps/server/src/modules/sessions/session.routes.ts` (`POST /sessions/:sessionId/participants`, `L40-L53`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handshake `PLAYER` e `TABLETOP_VIEW`, `L101-L160`) 🟢
- `apps/server/src/app.ts` (`masterAuth` aplicado à rota de participantes e fallback SPA, `L63,L75`) 🟢
- `apps/web/src/App.tsx` (navegação exclusiva em `useState<ViewState>` sem `/join/:roomCode`, `L6-L35`) 🟢
- `apps/web/src/api/socket.ts` (única fábrica existente: `createMasterSocket`, `L3-L13`) 🟢

---

## US-LIVE-03 — Gerenciar participantes, simular entrada local e liberar aparelho 🟢

**Como** Mestre de Campanha,
**quero** acompanhar os participantes vinculados à sessão, simular localmente a entrada de personagens da campanha para testes e liberar o vínculo de um participante quando precisar trocar de dispositivo,
**para** manter o controle de quem está sentado à mesa e destravar rapidamente problemas de aparelho durante a partida. 🟢

- **Prioridade MoSCoW:** Must (gestão de participantes) / Should (liberação e simulador local) 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas: botão `UserX` chama `releaseParticipant` sem `try/catch` na UI 🟢; rota REST `release` não verifica `campaigns.owner_id` 🟡; liberar o jogador ativo limpa `active_player_id` mas mantém `control_mode = 'PLAYER_TURN'` sem jogador ativo 🟡).
- **Units SDD relacionadas:** `sessoes/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Simulação local de entrada e liberação de participante
Dado uma sessão ativa aberta em LiveSessionPage com personagem "Lyra" ainda não vinculado (unlinkedChars)
Quando o Mestre clica em "+ Lyra" no simulador local
Então a UI chama POST /api/sessions/:sessionId/participants com { characterId, playerName: "Jogador (Lyra)" }, exibe toast "Lyra conectado à sala." e o participante aparece na lista via session:master_state
E quando o Mestre clica no botão UserX ("Desvincular aparelho para reconexão"), POST /api/sessions/:sessionId/participants/:participantId/release remove o registro de session_participants (invalidando o playerToken), zera active_player_id se fosse o jogador ativo e faz broadcast do novo estado

# Cenário de falha: Participante inexistente na sessão
Dado um participantId inexistente na sessão
Quando envia POST /api/sessions/:sessionId/participants/:participantId/release
Então a API responde 404 NOT_FOUND

# Cenário de borda: Liberação do jogador ativo durante PLAYER_TURN
Dado uma sessão em controlMode "PLAYER_TURN" com activePlayerId igual a P1
Quando o Mestre libera P1 via releaseParticipant
Então active_player_id passa a null e P1 é removido, porém control_mode permanece "PLAYER_TURN" até nova escolha manual do Mestre (comportamento confirmado em session-engine.ts:305-308)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`releaseParticipant`, `L297-L309`) 🟢
- `apps/server/src/modules/sessions/session.routes.ts` (`POST /sessions/:sessionId/participants/:participantId/release`, `L55-L67`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (`handleSimulateJoin`, botão `UserX`, `unlinkedChars`, `L106-L113,L151-L153,L462-L472,L540-L560`) 🟢
- `apps/web/src/api/client.ts` (`masterApi.addTestParticipant`, `masterApi.releaseParticipant`, `L185-L196`) 🟢

---

## US-LIVE-04 — Controlar modos de turno e permissões granulares em tempo real 🟢

**Como** Mestre de Campanha,
**quero** alternar em 1 clique entre narração travada (`LOCKED_NARRATION`), turno individual (`PLAYER_TURN`) e exploração livre (`FREE_EXPLORATION`), além de conceder permissões granulares de movimento ou solicitar um dado específico (`D4..D20`) a um jogador,
**para** manter o ritmo narrativo sem que jogadores ajam fora de hora e tornar óbvio para novatos quando é sua vez de agir. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas na UI: não avisa que ativar `canMove` durante `LOCKED_NARRATION` continua bloqueado pelo `SessionEngine` 🟢; limpar o select `"Pedir dado..."` zera `requestedDice` mas não oferece botão para revogar `canRollDice` individualmente 🟢; `setPlayerPermissions` no servidor não bloqueia sessão `closed` 🟡).
- **Units SDD relacionadas:** `sessoes/controle-de-turnos/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Troca transacional de modo e pedido de dado durante narração travada
Dado uma sessão ativa em LOCKED_NARRATION com participantes P1 e P2
Quando o Mestre clica em "Dar Turno" no card de P1 (master:set_control_mode { mode: "PLAYER_TURN", activePlayerId: "P1" })
Então o servidor executa transação BEGIN/COMMIT concedendo canMove=true e canRollDice=true apenas a P1, zerando P2, marcando isActiveTurn=true no token de P1, gravando MODE_CHANGED e fazendo broadcast de session:state e session:master_state
E quando a mesa retorna para LOCKED_NARRATION e o Mestre seleciona "Pedir D20" para P2 (master:set_player_permissions { participantId: "P2", canMove: false, canRollDice: true, requestedDice: "D20" })
Então o servidor grava PERMISSIONS_CHANGED e P2 pode rolar D20 mesmo durante LOCKED_NARRATION

# Cenário de falha: PLAYER_TURN sem jogador, sessão encerrada ou papel não autorizado
Dado uma sessão ativa
Quando o Mestre emite master:set_control_mode { mode: "PLAYER_TURN", activePlayerId: null }
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Selecione um jogador para o modo PLAYER_TURN." } } sem alterar o estado
E se um cliente PLAYER ou TABLETOP_VIEW emitir master:set_control_mode ou master:set_player_permissions, o servidor responde ack { ok: false, error: { code: "FORBIDDEN" } }
E se a sessão já estiver "closed", setControlMode lança 409 SESSION_CLOSED

# Cenário de borda: Precedência de LOCKED_NARRATION sobre canMove
Dado uma sessão em LOCKED_NARRATION onde o Mestre liga "Movimento: ON" para P1
Quando P1 tenta emitir player:move
Então SessionEngine bloqueia com ACTION_LOCKED pois checa control_mode === 'LOCKED_NARRATION' || can_move !== 1 (session-engine.ts:522)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`setControlMode`, `setPlayerPermissions`, `L311-L402,L522,L596`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handlers `master:set_control_mode`, `master:set_player_permissions`, `L161-L201`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (controles de modo, toggle movimento, select `DICE_OPTIONS`, `L35,L377-L538`) 🟢
- `apps/server/tests/session-engine.test.ts` e `apps/server/tests/realtime-session.test.ts` (testes de modos, permissões e `FORBIDDEN`) 🟢

---

## US-LIVE-05 — Travar a mesa automaticamente em queda do Mestre (> 10 s) e reconectar 🟢

**Como** Mestre de Campanha,
**quero** que a mesa seja travada automaticamente em `LOCKED_NARRATION` se minha conexão cair por mais de 10 segundos — sem travar se outra aba minha continuar aberta — e que minha reconexão não destrave ações dos jogadores sem minha decisão,
**para** evitar que os jogadores avancem ou baguncem o mapa enquanto estou temporariamente desconectado. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (lacunas conhecidas: `masterConnectedMap` é em memória e usa fallback `?? true` pós-restart do servidor 🔴; `LiveSessionPage` não escuta `session:error`, ficando presa em tela de carregamento se o `sessionId` for inválido 🔴).
- **Units SDD relacionadas:** `sessoes/controle-de-turnos/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Queda do último socket do Mestre, auto-lock após timeout e reconexão segura
Dado uma sessão ativa em FREE_EXPLORATION com 1 socket HOST_MASTER conectado (enviando master:heartbeat a cada 3000 ms)
Quando a conexão do Mestre cai
Então LiveSessionPage exibe o banner vermelho avisando que a sessão será travada após 10 s e tenta reconectar (backoff 1 s..5 s)
E se nenhum socket HOST_MASTER reconectar dentro de MASTER_HEARTBEAT_TIMEOUT_MS (padrão 10000 ms), SessionGateway chama setMasterConnected(sessionId, false, "HEARTBEAT_TIMEOUT"), força controlMode "LOCKED_NARRATION", zera permissões, grava MODE_CHANGED (SYSTEM) e MASTER_DISCONNECTED, loga session.master_timeout_autolock e emite session:master_status { connected: false } + session:state
E quando o Mestre reconecta, o servidor marca masterConnected=true, envia session:master_state e mantém a sessão em LOCKED_NARRATION até ação manual

# Cenário de borda: Múltiplas abas do Mestre conectadas (ADR-010)
Dado uma sessão ativa em FREE_EXPLORATION com 2 abas HOST_MASTER conectadas simultaneamente
Quando apenas uma das abas fecha ou desconecta
Então SessionGateway mantém o Set masterSockets não vazio, não agenda o temporizador de auto-lock e a sessão permanece em FREE_EXPLORATION

# Cenário de falha / lacuna: Sessão inválida ao abrir LiveSessionPage
Dado um sessionId inexistente ou inválido aberto em LiveSessionPage
Quando o servidor emite session:error (NOT_FOUND ou INVALID_HANDSHAKE) e desconecta o socket
Então (comportamento legado) nenhum listener de session:error trata a falha e a tela permanece indefinidamente em "Conectando ao Painel Ao Vivo da Sessão..." (lacuna 🔴)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session.gateway.ts` (`masterSockets`, `masterDropTimers`, `scheduleMasterTimeout`, `clearMasterTimer`, `master:heartbeat`, `disconnect`, `L70-L97,L125-L135,L224-L227,L270-L290`) 🟢
- `apps/server/src/modules/sessions/session-engine.ts` (`setMasterConnected`, `masterConnectedMap`, `L83,L223-L234,L734`) 🟢
- `apps/server/src/config/env.ts` (`MASTER_HEARTBEAT_TIMEOUT_MS`, `L42`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (intervalo 3 s `master:heartbeat`, banner de desconexão, ausência de listener `session:error`, `L40,L53-L72,L133-L139,L157-L162`) 🟢
- `apps/web/src/api/socket.ts` (`createMasterSocket`, reconexão 1 s..5 s, `L3-L13`) 🟢
- `apps/server/tests/realtime-session.test.ts` (teste E2E de auto-lock com timeout reduzido) 🟢

---

## US-LIVE-06 — Trocar cenário ativo e adaptar cena dinâmica (`ACH-02`/`ACH-15`) 🟡

**Como** Mestre de Campanha,
**quero** trocar o cenário 2D ativo reposicionando com segurança personagens fora do novo mapa, alterar atmosfera (`default`, `night`, `fog`, `tension`), revelar/ocultar elementos secretos e adicionar NPCs em tempo real,
**para** responder imediatamente às escolhas e improvisações do grupo sem quebrar a imersão visual da mesa. 🟡

- **Prioridade MoSCoW:** Must (troca de cenário `EC-04`) / Should (cena dinâmica) 🟢
- **Status no legado:** Parcial 🟡 — Troca de cenário (`changeScenario` com realocação round-robin e reset de overrides) e atualização dinâmica (`updateDynamicScene` com merge de `elementVisibility`) funcionam no servidor e na UI 🟢, **porém**:
  1. **`ACH-02` / `ACH-15`:** `getPublicState` envia `activeScenario` integral (incluindo `layers.dynamicElements` com `visible: false` e `spawnPoints`) e `dynamicOverrides.npcs` sem filtrar `visible: false` para a sala `:public`; a ocultação depende apenas do `PixelMapCanvas` no cliente (`showHiddenForMaster`). 🔴
  2. **Lacuna de gestão de NPCs na UI:** `LiveSessionPage` só permite adicionar NPC com sprite fixo `npc-guard` e `visible: true` (reenviando a lista inteira, sujeito a *last-write-wins* entre abas 🟡), sem botões para remover NPC, ocultar/revelar NPC ou escolher outro sprite (`npc-innkeeper`, `npc-monster`). 🔴
- **Units SDD relacionadas:** `sessoes/tabuleiro-e-dados/`, `interface-web/editor-cenarios-2d/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Troca de cenário com realocação segura (EC-04) e atualização dinâmica
Dado uma sessão ativa com personagem A em (7, 7) e personagem B em (1, 2)
Quando o Mestre seleciona um cenário 6x6 com spawnPoint em (2, 2) e 1 elemento dinâmico oculto (master:change_scenario)
Então A (fora do novo grid) é reposicionado em (2, 2) via round-robin com clamp, B (dentro do grid) permanece em (1, 2), dynamicOverrides é resetado com npcs=[] e elementVisibility inicial do novo cenário, campaigns.current_scenario_id é atualizado e o evento SCENARIO_CHANGED é persistido
E quando o Mestre altera atmosfera para "fog" e revela o elemento "Alçapão Secreto" (master:update_dynamic_scene)
Então elementVisibility faz merge raso preservando demais chaves, atmosphere muda para "fog", o evento DYNAMIC_UPDATE é gravado e o PixelMapCanvas renderiza o elemento e o overlay de névoa

# Cenário de falha: Cenário inexistente/de outra campanha ou papel sem permissão
Dado uma sessão ativa
Quando o Mestre emite master:change_scenario com scenarioId inexistente ou pertencente a outra campanha
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Cenário 2D não encontrado nesta campanha." } } sem alterar o cenário ativo
E quando um cliente PLAYER ou TABLETOP_VIEW emite master:update_dynamic_scene, o servidor responde ack { ok: false, error: { code: "FORBIDDEN" } }

# Cenário de lacuna (ACH-02 / ACH-15): Vazamento de segredos no payload público
Dado um cenário ativo contendo elemento dinâmico "Alçapão Secreto" (visible: false) e NPC com visible: false
Quando o servidor emite session:state (PublicSessionState) à sala :public
Então embora o array tokens omita o NPC invisível, activeScenario.layers.dynamicElements, spawnPoints e dynamicOverrides.npcs chegam completos no JSON público (lacuna 🔴 ACH-02/ACH-15)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`changeScenario`, `updateDynamicScene`, `getPublicState`, `L404-L472,L707-L731`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handlers `master:change_scenario`, `master:update_dynamic_scene`, `L203-L215`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (seletores de cenário/atmosfera, botões de elementos dinâmicos, `handleAddNpc`, `L115-L131,L215-L342`) 🟢
- `apps/web/src/components/PixelMapCanvas.tsx` (renderização condicional por `showHiddenForMaster`, `L104-L160`) 🟢
- `apps/server/tests/session-engine.test.ts` (teste de troca de cenário EC-04) 🟢

---

## US-LIVE-07 — Reposicionar tokens no mapa 2D com precedência sobre obstáculos 🟢

**Como** Mestre de Campanha,
**quero** clicar em qualquer token de personagem ou NPC no mapa 2D e movê-lo diretamente para qualquer célula dentro dos limites do cenário, ignorando obstáculos, tiles sólidos ou outros tokens,
**para** executar efeitos narrativos (teleportes, quedas, entrada dramática de inimigos ou correções de posição) com autoridade total sobre a cena. 🟢

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Implementado completo 🟢 (ressalvas ergonômicas na UI: se múltiplos tokens estiverem na mesma célula — ex.: spawn `(1,1)` de `ACH-08` — apenas o primeiro de `state.tokens` é selecionável, e não há botão/atalho para cancelar a seleção sem clicar em uma célula 🟡).
- **Units SDD relacionadas:** `sessoes/tabuleiro-e-dados/`, `interface-web/editor-cenarios-2d/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Movimento livre de personagem ou NPC em 2 cliques ignorando colisão (RN-07)
Dado uma sessão ativa em cenário 8x8 com personagem A em (1, 1), obstáculo em (2, 1) e personagem B em (1, 2)
Quando o Mestre clica em (1, 1) selecionando A (destaque âmbar no PixelMapCanvas) e em seguida clica em (2, 1)
Então LiveSessionPage emite master:move_token { tokenId: A.id, tokenType: "character", x: 2, y: 1 } e limpa selectedToken
E SessionEngine.moveTokenByMaster ignora o obstáculo, atualiza characters.pos_x/pos_y para (2, 1), grava evento MOVE (actorRole: "HOST_MASTER") e faz broadcast do estado atualizado

# Cenário de falha: Destino fora dos limites do cenário ativo ou NPC inexistente
Dado uma sessão ativa em cenário 8x8
Quando o Mestre emite master:move_token com { x: 8, y: 1 }
Então o servidor responde ack { ok: false, error: { code: "COMMAND_FAILED", message: "Coordenada fora dos limites do cenário ativo." } } (400 OUT_OF_BOUNDS) sem mover o token
E ao tentar mover um tokenType "npc" com tokenId inexistente em dynamicOverrides.npcs, o servidor falha com 404 NOT_FOUND
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`moveTokenByMaster`, `L474-L507`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handler `master:move_token`, `L217-L222`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (seleção e clique em célula do `PixelMapCanvas`, `L261-L275`) 🟢
- `apps/web/src/components/PixelMapCanvas.tsx` (destaque âmbar de `selectedTokenId`, `L161-L186`) 🟢
- `apps/server/tests/session-engine.test.ts` (teste de `moveTokenByMaster` ignorando obstáculos) 🟢

---

## US-LIVE-08 — Movimentar personagem com validação autoritativa em 5 estágios (`ACH-10`) 🔴

**Como** Jogador Experiente e Improvisador (ou Jogador Iniciante),
**quero** movimentar meu personagem célula a célula (cima, baixo, esquerda, direita) pelo celular quando o Mestre liberar meu turno ou a exploração livre, tendo paredes, obstáculos e outros personagens respeitados automaticamente,
**para** explorar o cenário 2D de forma justa e imediata sem quebrar as regras espaciais da cena. 🔴

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Apenas backend sem UI 🔴 — Toda a validação autoritativa em 5 estágios (`handlePlayerMove`) e reconciliação em falha (`SessionGateway` reenviando `session:state` ao próprio socket) estão implementadas e testadas no servidor 🟢, porém **não há interface web de jogador nem tela de mesa compartilhada (`ACH-10`)** 🔴. Observação de regra: NPCs não bloqueiam movimento de jogadores (`session-engine.ts:567-571`), e `handlePlayerMove` não bloqueia sessão `closed` (`ACH-12`) 🟡.
- **Units SDD relacionadas:** `sessoes/tabuleiro-e-dados/`, `interface-web/`

### Critérios de Aceitação

```gherkin
# Cenário feliz (backend autoritativo): Movimento ortogonal válido pelos 5 estágios
Dado uma sessão ativa em PLAYER_TURN para participante P1 (personagem A em (1, 1)) em cenário tilemap 8x8 com célula livre em (1, 0)
Quando P1 emite player:move { direction: "up" } por socket autenticado com playerToken
Então SessionEngine valida (1) permissão/modo, (2) limites do grid, (3) ausência de obstáculo e tile não sólido em TILESET_THEMES, (4) ausência de outro personagem na célula e (5) persiste (1, 0) via characters.updatePosition, grava MOVE (actorRole: "PLAYER"), faz broadcastState e responde ack { ok: true, state }

# Cenário de falha: Bloqueio nos estágios 1 a 4 e reconciliação de estado otimista
Dado a mesma cena com obstáculo em (2, 1), tile sólido em (0, 1) e personagem B em (1, 2)
Quando P1 emite player:move para "right" (obstáculo), "left" (tile sólido) ou "down" (ocupado por B)
Então o servidor rejeita com TILE_BLOCKED ou TILE_OCCUPIED, não altera a posição de A, responde ack { ok: false, error } e reenvia session:state diretamente ao socket de P1 para reconciliação
E quando a sessão está em LOCKED_NARRATION (ou canMove=false), o servidor rejeita com ACTION_LOCKED e reenvia session:state
E quando o destino sai de [0, gridWidth-1] x [0, gridHeight-1], o servidor rejeita com OUT_OF_BOUNDS

# Cenário de borda: Modo image_grid e ausência de UI do jogador (ACH-10)
Dado um cenário ativo em modo "image_grid"
Quando P1 emite player:move para uma célula sem obstáculo em layers.obstacles e sem outro personagem
Então o estágio 3 não consulta layers.ground (apenas layers.obstacles bloqueia) e o movimento é aceito
E (lacuna 🔴 ACH-10) atualmente não existe tela mobile na SPA para o jogador acionar player:move
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`handlePlayerMove`, 5 estágios, `L509-L581`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handler `player:move` e reconciliação `socket.emit('session:state', ...)`, `L229-L247`) 🟢
- `packages/shared/src/tilesets.ts` (`TILESET_THEMES` e propriedade `solid`) 🟢
- `packages/shared/src/schemas.ts` (`MoveDirectionSchema`, `PlayerMoveSchema`) 🟢
- `apps/server/tests/session-engine.test.ts` (testes de colisão por obstáculo, ocupação e movimento válido) 🟢

---

## US-LIVE-09 — Rolar dados solicitados com sorteio seguro no servidor (`ACH-10`/`ACH-11`) 🔴

**Como** Jogador Iniciante (ou Jogador Experiente e Improvisador),
**quero** rolar pelo celular o dado solicitado pelo Mestre (`D4`, `D6`, `D8`, `D10`, `D12` ou `D20`) com sorteio garantido pelo servidor e resultado visível em tempo real para toda a mesa,
**para** resolver testes e ações improvisadas com transparência, sem chance de manipulação e sem precisar decorar regras complexas. 🔴

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Apenas backend sem UI 🔴 — O motor `handlePlayerRollDice` (`crypto.randomInt`, checagem de `can_roll_dice` e `requested_dice`, evento `session:dice_rolled` e auditoria `DICE_ROLL`) está completo e testado no servidor 🟢, **porém**:
  1. **`ACH-10`:** Não existe interface web do jogador para disparar `player:roll_dice`. 🔴
  2. **`ACH-11`:** Após uma rolagem bem-sucedida, `session_participants.requested_dice` **não é limpo automaticamente**, permitindo que o jogador repita a rolagem do mesmo dado indefinidamente até nova ação do Mestre (`session-engine.ts:599-627`). 🔴
  3. **Listener ausente no painel do Mestre:** `LiveSessionPage` não registra listener para `session:dice_rolled`, exibindo `lastDiceRoll` apenas a partir do `session:master_state` subsequente (`LiveSessionPage.tsx:59-62,427-432`). 🟢
  4. **Diretriz complementar de evolução (campo próprio de dados — lateral do Mestre e aba própria do Jogador):** além da rolagem autoritativa server-side dos jogadores (`D4..D20`), foi validado um **campo próprio de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20`, `d100`)** com abas separadas **`Mesa`** (grade 4+3 de ícones SVG poliédricos, controles `1d`/`+0` e overlay central de resultado sem animação 3D pesada) e **`Histórico`** (oculto da tela principal de rolagem), usando `crypto.getRandomValues()` (ou `Math.random()` como fallback). Na visão do Mestre, já está implementado na **lateral direita** de `LiveSessionPage`; na visão dos jogadores (`/join/:roomCode`), será disponibilizado em uma **aba própria** (`[Validado pelo stakeholder em 2026-12-04 — questions.md#observacao-1]`). 🟢
- **Units SDD relacionadas:** `sessoes/tabuleiro-e-dados/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz (backend autoritativo): Sorteio criptográfico do dado solicitado
Dado uma sessão ativa (mesmo em LOCKED_NARRATION) com participante P2 tendo canRollDice=true e requestedDice="D20"
Quando P2 emite player:roll_dice { diceType: "D20" } por socket PLAYER autenticado
Então SessionEngine sorteia um inteiro entre 1 e 20 via crypto.randomInt(1, 21), atualiza lastRollMap, grava DICE_ROLL em session_events, emite session:dice_rolled às salas :public e :master, dispara broadcastState (atualizando lastDiceRoll) e responde ack { ok: true, roll, state }

# Cenário de falha: Dado divergente do solicitado ou permissão bloqueada
Dado participante P2 com canRollDice=true e requestedDice="D20"
Quando P2 emite player:roll_dice { diceType: "D6" }
Então o servidor rejeita com ack { ok: false, error: { code: "INVALID_DICE" } } sem emitir session:dice_rolled
E dado um participante com canRollDice=false emitindo player:roll_dice { diceType: "D20" }, o servidor rejeita com ack { ok: false, error: { code: "ACTION_LOCKED" } }

# Cenário de lacuna (ACH-11 / ACH-10): Repetição ilimitada de rolagem e ausência de cliente web
Dado que P2 concluiu com sucesso a rolagem de "D20" solicitada pelo Mestre
Quando P2 emite novamente player:roll_dice { diceType: "D20" } antes de o Mestre alterar suas permissões
Então (comportamento legado ACH-11 🔴) requested_dice e can_roll_dice permanecem inalterados e o servidor aceita nova rolagem indefinidamente
E (lacuna 🔴 ACH-10) não existe tela mobile na SPA para o jogador visualizar o pedido de dado ou rolar
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`handlePlayerRollDice`, `crypto.randomInt`, ausência de reset de `requested_dice`, `L1,L583-L628`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handler `player:roll_dice`, emissão de `session:dice_rolled`, `L249-L268`) 🟢
- `packages/shared/src/schemas.ts` (`DiceTypeSchema`, `DICE_SIDES`, `PlayerRollDiceSchema`, `DiceRollEvent`, `L8,L12-L19,L178-L180,L272-L279`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (exibição de `state.lastDiceRoll` sem listener dedicado de `session:dice_rolled`, `L59-L62,L427-L432`) 🟢
- `apps/server/tests/session-engine.test.ts` (testes de `INVALID_DICE` e sorteio `D20`) 🟢

---

## US-LIVE-10 — Consultar notas privadas e marcos ao vivo com sigilo (`ACH-01`) 🟡

**Como** Mestre de Campanha,
**quero** consultar minhas notas secretas (`privateNotes`) e os marcos narrativos da campanha diretamente no painel ao vivo com garantia técnica de que nenhum jogador nem a tela compartilhada consigam acessá-los,
**para** conduzir reviravoltas e segredos da história sem spoilers na mesa. 🟡

- **Prioridade MoSCoW:** Must 🟢
- **Status no legado:** Parcial 🟡 — A segregação de projeções (`getPublicState` omitindo `privateNotes`, `loreSummary`, `milestones`, `recentEvents` e `player_token`, enquanto `getMasterState` os envia à sala `session:<id>:master`) está implementada e testada 🟢, **porém**:
  1. **`ACH-01` (quebra prática do sigilo — violação de `RN-06`):** `SessionGateway` aceita qualquer socket no namespace `/session` que declare `auth: { role: 'HOST_MASTER', sessionId }` ou `{ role: 'HOST_MASTER', roomCode }` sem validar credencial do Mestre; como `roomCode` e `PublicSessionState.sessionId` são públicos, qualquer cliente na rede pode abrir uma conexão como `HOST_MASTER` e receber `session:master_state` com `privateNotes` (`session.gateway.ts:101-136`). 🔴
  2. **Limitações da UI do Mestre:** `privateNotes` e `milestones` são exibidos apenas em modo somente leitura em `LiveSessionPage` (não permite anotar ou marcar marco concluído ao vivo), e `state.loreSummary` é transmitido mas não renderizado na tela (`LiveSessionPage.tsx:344-L373`). 🟡
- **Units SDD relacionadas:** `sessoes/`, `campanhas/memoria-e-contexto-ia/`, `interface-web/painel-ao-vivo/`

### Critérios de Aceitação

```gherkin
# Cenário feliz: Segregação entre PublicSessionState e MasterSessionState
Dado uma sessão ativa cuja campanha possui privateNotes "O taverneiro é o espião" e 2 marcos narrativos
Quando um cliente TABLETOP_VIEW ou PLAYER recebe session:state (getPublicState)
Então o payload JSON não contém privateNotes, loreSummary, milestones, recentEvents nem player_token
E o painel do Mestre conectado como HOST_MASTER recebe session:master_state (getMasterState) e exibe privateNotes e milestones na seção privada de LiveSessionPage

# Cenário de falha / vulnerabilidade conhecida (ACH-01): Falsificação do papel HOST_MASTER no WebSocket
Dado uma sessão ativa cujo roomCode (ou PublicSessionState.sessionId) é conhecido por um jogador conectado
Quando esse cliente abre uma conexão Socket.IO em /session enviando auth { role: "HOST_MASTER", roomCode } sem qualquer token ou credencial de Mestre
Então (comportamento legado vulnerável — ACH-01 🔴) SessionGateway aceita o handshake, inscreve o socket na sala session:<id>:master e entrega session:master_state contendo privateNotes e milestones (violação de RN-06 pendente de autenticação no handshake)
```

### Rastreabilidade de Código
- `apps/server/src/modules/sessions/session-engine.ts` (`getPublicState`, `getMasterState`, `L668-L752`) 🟢
- `apps/server/src/modules/sessions/session.gateway.ts` (handshake sem credencial para `HOST_MASTER` e salas `:public`/`:master`, `L38-L44,L101-L136`) 🟢
- `apps/web/src/pages/LiveSessionPage.tsx` (renderização somente leitura de `state.privateNotes` e `state.milestones`, omissão de `loreSummary`, `L344-L373`) 🟢
- `apps/web/src/api/socket.ts` (`createMasterSocket` enviando apenas `{ role: 'HOST_MASTER', sessionId }`, `L3-L8`) 🟢
- `apps/server/tests/realtime-session.test.ts` (teste de isolamento de `privateNotes` entre `session:master_state` e `session:state`, `L46-L70`) 🟢

---

## Lacunas Pendentes no Fluxo de Sessão Ao Vivo (🔴)

1. **`ACH-01` (Autenticação de `HOST_MASTER` no WebSocket):** handshake `/session` não autentica o Mestre, permitindo leitura indevida de `privateNotes` e envio de comandos `master:*` por terceiros com `roomCode`/`sessionId` (`US-LIVE-10`). 🔴
2. **`ACH-03` e `ACH-10` (Entrada pública e clientes web de Jogador / Mesa Compartilhada):** rota `/participants` atrás de `masterAuth`, ausência de entrada pública por `roomCode`, ausência de `/join/:roomCode` e ausência das interfaces `PLAYER` e `TABLETOP_VIEW` na SPA (`US-LIVE-02`, `US-LIVE-08`, `US-LIVE-09`). 🔴
3. **`ACH-02` e `ACH-15` (Vazamento de segredos em `PublicSessionState`):** `activeScenario` (com `dynamicElements` ocultos e `spawnPoints`) e `dynamicOverrides.npcs` (com NPCs invisíveis) chegam sem sanitização na sala pública (`US-LIVE-06`). 🔴
4. **`ACH-11` (Limpeza pós-rolagem de `requested_dice`):** `handlePlayerRollDice` não limpa `requested_dice` após rolagem bem-sucedida, permitindo rolagens repetidas indefinidamente (`US-LIVE-09`). 🔴
5. **Resiliência e operação do Painel Ao Vivo:** ausência de listener `session:error` (travamento em loading), `masterConnectedMap` volátil com fallback `?? true` pós-restart e falta de controles de remoção/ocultação/sprite de NPCs (`US-LIVE-05`, `US-LIVE-06`). 🔴
