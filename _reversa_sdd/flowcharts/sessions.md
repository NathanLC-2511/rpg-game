# Fluxogramas — módulo `sessions`

> Arqueólogo · 2026-12-04 · Fonte: `session-engine.ts`, `session.gateway.ts`, `session.routes.ts`. 🟢 salvo indicação.

## 1. Início e entrada na sessão
```mermaid
flowchart TD
  A[POST /campaigns/:id/sessions] --> B{Sessão active existe?}
  B -- sim --> R200[200 + sessão existente]
  B -- não --> C[Escolhe cenário inicial: current_scenario_id válido, senão 1º cenário, senão null]
  C --> D[Gera room_code: 6 chars, até 20 tentativas]
  D --> E{Código único?}
  E -- não, 20x --> X[500 ROOM_CODE_EXHAUSTED]
  E -- sim --> F[INSERT live_sessions LOCKED_NARRATION]
  F --> G[Evento MODE_CHANGED SESSION_STARTED]
  G --> R201[201 + sessão]
  P[POST /sessions/:id/participants] --> P1{Sessão active?}
  P1 -- não --> P409[409 SESSION_CLOSED]
  P1 -- sim --> P2{Participantes >= 8?}
  P2 -- sim --> P409b[409 ROOM_FULL]
  P2 -- não --> P3{Personagem na campanha?}
  P3 -- não --> P404[404 NOT_FOUND]
  P3 -- sim --> P4{Personagem já vinculado?}
  P4 -- sim --> P5[Reaproveita player_token, marca online]
  P4 -- não --> P6[Cria participante, token randomBytes 24, permissões só se FREE_EXPLORATION]
```

## 2. Máquina de estados do modo de controle
```mermaid
stateDiagram-v2
  [*] --> LOCKED_NARRATION: startSession
  LOCKED_NARRATION --> FREE_EXPLORATION: master:set_control_mode
  LOCKED_NARRATION --> PLAYER_TURN: set_control_mode + activePlayerId
  FREE_EXPLORATION --> LOCKED_NARRATION: Mestre ou SYSTEM (queda do Mestre)
  FREE_EXPLORATION --> PLAYER_TURN: Mestre
  PLAYER_TURN --> LOCKED_NARRATION: Mestre ou SYSTEM
  PLAYER_TURN --> FREE_EXPLORATION: Mestre
  PLAYER_TURN --> PLAYER_TURN: troca de jogador ativo
  LOCKED_NARRATION --> [*]: closeSession (status=closed)
  FREE_EXPLORATION --> [*]: closeSession
  PLAYER_TURN --> [*]: closeSession
```
Efeito nas permissões: `LOCKED` zera tudo; `FREE` libera mover+rolar para todos; `PLAYER_TURN` libera só o ativo.

## 3. Movimento do jogador (`handlePlayerMove`)
```mermaid
flowchart TD
  S[player:move direction] --> A{Participante autenticado por token?}
  A -- não --> F[ack FORBIDDEN]
  A -- sim --> B{Modo LOCKED ou can_move != 1?}
  B -- sim --> L[ACTION_LOCKED]
  B -- não --> C[Calcula próxima célula]
  C --> D{Há cenário ativo?}
  D -- não --> D1{x<0 ou y<0?}
  D1 -- sim --> O1[OUT_OF_BOUNDS]
  D1 -- não --> K
  D -- sim --> E{Fora do grid?}
  E -- sim --> O2[OUT_OF_BOUNDS]
  E -- não --> G{Obstáculo lógico?}
  G -- sim --> T1[TILE_BLOCKED]
  G -- não --> H{Modo tilemap e tile sólido?}
  H -- sim --> T2[TILE_BLOCKED]
  H -- não --> K{Outro personagem na célula?}
  K -- sim --> T3[TILE_OCCUPIED]
  K -- não --> M[updatePosition + evento MOVE + broadcast]
```
NPCs não bloqueiam; o Mestre ignora todas as colisões (`moveTokenByMaster` só valida limites).

## 4. Rolagem de dados
```mermaid
flowchart TD
  R[player:roll_dice diceType] --> A{can_roll_dice == 1?}
  A -- não --> L[ACTION_LOCKED]
  A -- sim --> B{requested_dice definido e diferente?}
  B -- sim --> I[INVALID_DICE]
  B -- não --> C["result = crypto.randomInt(1, sides+1)"]
  C --> D[lastRollMap + evento DICE_ROLL]
  D --> E[emit session:dice_rolled para sala pública e master]
  E --> F[broadcastState]
```

## 5. Conexão do Mestre e auto-lock
```mermaid
sequenceDiagram
  participant M as Mestre (socket)
  participant G as Gateway
  participant E as Engine
  participant P as Mesa/Jogadores
  M->>G: connect auth HOST_MASTER + sessionId (sem verificação)
  G->>E: setMasterConnected(true)
  G->>P: session:master_status connected
  M-->>G: master:heartbeat a cada 3s (só limpa timer)
  M--xG: disconnect (último socket)
  G->>G: agenda timer MASTER_HEARTBEAT_TIMEOUT_MS
  G->>E: setMasterConnected(false, HEARTBEAT_TIMEOUT)
  E->>E: se modo != LOCKED então LOCKED_NARRATION + evento MASTER_DISCONNECTED
  G->>P: session:master_status disconnected + session:state
```

## 6. Troca de cenário (`changeScenario`)
```mermaid
flowchart TD
  A[master:change_scenario] --> B{Cenário pertence à campanha?}
  B -- não --> N[404 NOT_FOUND]
  B -- sim --> C[Para cada personagem fora do novo grid: reposiciona em spawn round-robin com clamp]
  C --> D[Recria overrides: visibilidade inicial dos elementos, atmosfera do cenário, npcs vazio]
  D --> E[UPDATE live_sessions.active_scenario_id]
  E --> F[UPDATE campaigns.current_scenario_id]
  F --> G[Evento SCENARIO_CHANGED + broadcast]
```

## 7. Encerramento
```mermaid
flowchart TD
  A[POST /sessions/:id/close] --> B[requireOwned campanha]
  B --> C[saveSnapshot: milestones, memory, characters, currentScenarioId, sessionId]
  C --> D{status != closed?}
  D -- sim --> E[status=closed, modo LOCKED, closed_at; evento SESSION_CLOSED]
  D -- não --> F[idempotente]
  E --> G[gateway.broadcastSessionClosed]
  F --> G
```
