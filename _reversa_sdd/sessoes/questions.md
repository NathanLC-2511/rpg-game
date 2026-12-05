# Sessões Ao Vivo, Lacunas e Perguntas para Validação Humana

> Consolidação de lacunas (🔴) e inferências críticas (🟡) da unit `sessoes` (`apps/server/src/modules/sessions`) que exigem decisão de produto ou técnica antes de evoluções/reimplementação.
> Escala de confiança: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.

## Perguntas Validadas pelo Stakeholder (🟢)

### Q-SESS-01 — Autenticação de `HOST_MASTER` no handshake WebSocket (ACH-01) 🟢
- **Contexto no código:** Em `session.gateway.ts:101-136`, o namespace `/session` aceita qualquer cliente que envie `auth: { role: 'HOST_MASTER', sessionId }` ou `{ role: 'HOST_MASTER', roomCode }` sem exigir credencial, token assinado ou cookie de sessão. Como `PublicSessionState.sessionId` e `roomCode` são conhecidos por jogadores e pela mesa pública (`session-engine.ts:722-725`), qualquer cliente na rede pode escalar para Mestre, ler `privateNotes` e executar comandos `master:*`.
- **Pergunta:** Qual mecanismo de autenticação deve proteger o handshake `HOST_MASTER` (ex.: token efêmero de sessão retornado no `POST /campaigns/:id/sessions`, JWT/cookie de autenticação do Mestre, ou ambos dependendo de `AUTH_MODE`)?
- **Impacto:** Altera o payload de `socket.handshake.auth`, o retorno de `POST /api/campaigns/:campaignId/sessions` e os testes E2E em `apps/server/tests/realtime-session.test.ts`.
- ✅ Respondida — **Decisão validada para evolução:** Proteger o handshake `HOST_MASTER` por autenticação explícita (token efêmero de sessão do Mestre em modo `local`, e autenticação por cookie `HTTPOnly`/`Secure`/`SameSite` ou JWT Bearer validando posse da campanha em `credentials`, alinhado à Pergunta 4) e remover `sessionId` de `PublicSessionState` caso não seja necessário ao cliente público ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-1]).

### Q-SESS-02 — Sanitização de elementos ocultos e NPCs invisíveis em `getPublicState` (ACH-02 / ACH-15) 🟢
- **Contexto no código:** `SessionEngine.getPublicState()` filtra NPCs com `visible: false` apenas no array `tokens` (`session-engine.ts:707-718`), mas envia `activeScenario` integral (incluindo `layers.dynamicElements` com `visible: false` e `spawnPoints`) e `dynamicOverrides.npcs` sem filtragem (`session-engine.ts:730-731`). Qualquer jogador inspecionando o WebSocket vê segredos do mapa (armadilhas, portas secretas, NPCs escondidos).
- **Pergunta:** `getPublicState` deve remover de `activeScenario.layers.dynamicElements` e de `dynamicOverrides.npcs` todos os itens cujo estado efetivo seja oculto (e omitir `spawnPoints`), mantendo o payload completo apenas em `getMasterState`?
- **Impacto:** Contrato de `PublicSessionState` (`packages/shared/src/schemas.ts:292-311`), renderização do canvas público e compatibilidade com a UI do Mestre (que deve ler sempre de `session:master_state`).
- ✅ Respondida — **Decisão validada para evolução:** Sim — filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]).

### Q-SESS-03 — Fluxo público de entrada de jogadores e proteção anti-sequestro (ACH-03 / ACH-10 / IR-01) 🟢
- **Contexto no código:** A única rota de entrada (`POST /api/sessions/:sessionId/participants`) está atrás de `masterAuth` (`app.ts:63,75`), recebe `sessionId` (não `roomCode`), e em caso de reentrada para um `characterId` já vinculado devolve o **mesmo `playerToken`** sem exigir prova de posse (`session-engine.ts:256-268`). Além disso, ainda não existem rotas/telas públicas para `/join/:roomCode` (jogador mobile) nem para `TABLETOP_VIEW`.
- **Pergunta:** Como deve funcionar a entrada de jogadores via `inviteUrl` (`/join/:roomCode`)?
  1. Endpoint público separado de `masterAuth` (`GET /api/public/rooms/:roomCode` + `POST /api/public/rooms/:roomCode/join`), permitindo escolha de personagem disponível?
  2. Se um personagem já está vinculado a outro dispositivo, a entrada deve ser bloqueada até o Mestre acionar `releaseParticipant` (evitando sequestro do `playerToken` em `IR-01`), ou permitir reconexão mediante PIN/aprovação do Mestre?
- **Impacto:** Segurança de posse de personagem, superfície HTTP pública fora de `masterAuth` e implementação das futuras features de controlador mobile e mesa compartilhada.
- ✅ Respondida — **Decisão validada para evolução:** (a) Sim — criar endpoints públicos por `roomCode` fora de `masterAuth`, incorporando as telas de Jogador Mobile (`/join/:roomCode`) e Mesa Compartilhada (`TABLETOP_VIEW`) na mesma SPA `apps/web` (substituindo o simulador). (b) Sim — bloquear reentrada em personagem já vinculado até `releaseParticipant` pelo Mestre ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-3]).

### Q-SESS-04 — Reentrada de participante quando a sala já está lotada (IR-09) 🟢
- **Contexto no código:** Em `session-engine.ts:246-256`, a checagem `participants.length >= 8` (`409 ROOM_FULL`) ocorre **antes** de verificar se `characterId` já está vinculado à sessão. Com 8 jogadores na sala, um jogador que perca o `playerToken` no navegador não consegue reentrar via REST sem o Mestre liberar a vaga antes (apenas reconexão WS com o token salvo continua funcionando).
- **Pergunta:** Quando a sala tem 8 participantes, um personagem já vinculado deve poder reentrar (invertendo a ordem da verificação) ou o bloqueio atual é desejado (combinado com `releaseParticipant` pelo Mestre)?
- **Impacto:** Ordem das validações em `SessionEngine.joinParticipant()` e caso de teste correspondente.
- ✅ Respondida — **Decisão validada para evolução:** Permitir a reentrada de personagem já vinculado quando a solicitação apresentar um `playerToken` válido correspondente ao vínculo existente, realizando a verificação de identidade **antes** da validação do limite de 8 participantes (sem ocupar nova vaga). Não permitir que outro dispositivo assuma o personagem automaticamente; para transferir o vínculo, exigir `releaseParticipant` pelo Mestre ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-6]).

### Q-SESS-05 — Comportamento de `masterConnected` após reinício do servidor 🟢
- **Contexto no código:** `SessionEngine.masterConnectedMap` é um `Map` em memória (`session-engine.ts:83`) e `getPublicState` usa fallback `masterConnectedMap.get(sessionId) ?? true` (`session-engine.ts:734`). Se o servidor reiniciar com uma sessão `active` no SQLite, o sistema reporta `masterConnected: true` mesmo sem nenhum socket `HOST_MASTER` conectado e sem timer de auto-lock agendado.
- **Pergunta:** Ao subir o servidor com sessões `active` persistidas, o estado inicial deve assumir `masterConnected = false` e forçar `LOCKED_NARRATION` imediatamente (ou agendar o timer de `MASTER_HEARTBEAT_TIMEOUT_MS`), em vez do fallback `true`?
- **Impacto:** Garantia de segurança/consistência do auto-lock (ADR-010) após crash ou restart do processo Node.
- ✅ Respondida — **Decisão validada para evolução:** (a) Sim — assumir `masterConnected = false` e forçar `LOCKED_NARRATION` após reinício do servidor com sessões `active` persistidas. (b) Sim — transformar `master:heartbeat` em watchdog contínuo no servidor para acionar auto-lock também em travamento de aba sem `disconnect` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-7]).

### Q-SESS-06 — Limpeza automática de `requested_dice` após rolagem (ACH-11) 🟢
- **Contexto no código:** Quando o Mestre define `requestedDice` em `setPlayerPermissions`, `handlePlayerRollDice` valida o tipo de dado (`INVALID_DICE` se divergir), mas **não limpa** `requested_dice` após a rolagem bem-sucedida (`session-engine.ts:599-627`). Além disso, em `setControlMode('PLAYER_TURN', activePlayerId)`, todos os jogadores têm `requested_dice = NULL` zerado antes de liberar o turno ativo (`session-engine.ts:348-355`).
- **Pergunta:** Após um jogador concluir a rolagem do dado solicitado (`requested_dice`), o servidor deve limpar `requested_dice` automaticamente (ou revogar `can_roll_dice` até novo comando do Mestre), ou permitir múltiplas rolagens daquele mesmo dado?
- **Impacto:** UX do controlador mobile de dados e testes de `SessionEngine.handlePlayerRollDice`.
- ✅ Respondida — **Decisão validada para evolução:** Sim — após rolagem bem-sucedida de um dado solicitado (`requested_dice`), limpar `requested_dice` automaticamente (e revogar `can_roll_dice` quando em `LOCKED_NARRATION`) ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-8]).

### Q-SESS-07 — Mutações e conexões WebSocket em sessões com `status = 'closed'` (ACH-12) 🟢
- **Contexto no código:** Apenas `setControlMode` (`session-engine.ts:318`), `joinParticipant` (`:242`) e `setMasterConnected` (`:225`) verificam `status === 'closed'`. Os métodos `setPlayerPermissions`, `changeScenario`, `updateDynamicScene`, `moveTokenByMaster`, `handlePlayerMove`, `handlePlayerRollDice` e o handshake WebSocket (`session.gateway.ts:111-151`) não verificam `row.status === 'closed'` (e `closeSession:649` não zera `session_participants.can_roll_dice`, permitindo que `handlePlayerRollDice` continue aceito se `can_roll_dice = 1`). Adicionalmente, `startSession` não impede iniciar sessão em campanha `archived`, e `status = 'paused'` existe no tipo mas nunca é usado.
- **Pergunta:** Devemos bloquear todas as mutações e conexões WS em sessões `closed` (e impedir `startSession` em campanhas `archived`), além de remover ou especificar formalmente o estado `paused`?
- ✅ Respondida — **Decisão validada para evolução:** (a) Remover `'paused'` dos contratos enquanto não existir funcionalidade definida para esse estado (caso seja necessário futuramente, criar máquina de estados explícita com transições e permissões bem definidas). (b) Sim — bloquear uniformemente todas as mutações e conexões WS em sessões `'closed'` (com `closeSession` zerando permissões) e impedir `startSession` em campanhas `'archived'` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]).

---

## Pontos Inferidos para Confirmação (🟡)

### Q-SESS-08 — Verificação de posse (`owner_id`) em rotas de participantes e controle de modo após `releaseParticipant` 🟡
- **Contexto no código:** `POST /api/sessions/:sessionId/participants` e `POST /api/sessions/:sessionId/participants/:participantId/release` (`session.routes.ts:40-67`) não validam se `req.master.id` é dono da campanha da sessão. Além disso, quando o participante liberado era o `active_player_id` em `PLAYER_TURN`, `releaseParticipant` zera `active_player_id` mas mantém `control_mode = 'PLAYER_TURN'` sem jogador ativo (`session-engine.ts:305-308`).
- **Pergunta:**
  1. `releaseParticipant` (e a gestão de participantes pelo Mestre) deve exigir `campaigns.requireOwned(row.campaign_id, req.master.id)`?
  2. Ao liberar o jogador cujo turno está ativo, a sessão deve transicionar automaticamente para `LOCKED_NARRATION`?

### Q-SESS-09 — Rate limiting e observabilidade de eventos WebSocket (ACH-04) 🟡
- **Contexto no código:** Cada `player:move` e `player:roll_dice` dispara `broadcastState` completo (`PublicSessionState` + `MasterSessionState`, incluindo `activeScenario` com matriz `ground` e 25 eventos recentes) sem throttling ou rate limit (`session.gateway.ts:229-268`), e `POST /participants` / reconexões de jogador / erros de comando WS não geram logs estruturados nem eventos em `session_events`.
- **Pergunta:** Devemos introduzir rate limiting por participante em `player:move`/`player:roll_dice` (ex.: máx. N ações/segundo) e padronizar logs/auditoria para entrada e desconexão de jogadores?
