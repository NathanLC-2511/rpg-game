# Máquinas de Estado — RPG Game

> Gerado pelo Detetive em 2026-12-04. Fonte: `session-engine.ts`, `session.gateway.ts`, `campaign.repository.ts`. 🟢 salvo indicação.

## 1. Modo de controle da sessão (`live_sessions.control_mode`)
Valores: `LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`.

```mermaid
stateDiagram-v2
  [*] --> LOCKED_NARRATION: startSession
  LOCKED_NARRATION --> FREE_EXPLORATION: Mestre
  LOCKED_NARRATION --> PLAYER_TURN: Mestre com jogador alvo
  FREE_EXPLORATION --> LOCKED_NARRATION: Mestre ou queda do Mestre
  FREE_EXPLORATION --> PLAYER_TURN: Mestre com jogador alvo
  PLAYER_TURN --> LOCKED_NARRATION: Mestre ou queda do Mestre
  PLAYER_TURN --> FREE_EXPLORATION: Mestre
  PLAYER_TURN --> PLAYER_TURN: Mestre troca jogador ativo
  LOCKED_NARRATION --> LOCKED_NARRATION: closeSession força travamento
```

| De → Para | Gatilho | Guarda | Efeito |
|---|---|---|---|
| (init) → LOCKED | `startSession` | — | Evento `MODE_CHANGED{reason:SESSION_STARTED}` |
| qualquer → LOCKED | `master:set_control_mode` | sessão não `closed` | `can_move=0, can_roll=0, requested_dice=NULL` para todos |
| qualquer → FREE | idem | idem | `can_move=1, can_roll=1, requested_dice=NULL` para todos |
| qualquer → PLAYER_TURN | idem | `activePlayerId` obrigatório e participante da sessão | zera todos; ativo `can_move=1, can_roll=1` (mantém `requested_dice` do ativo — não limpa 🟡) |
| FREE/PLAYER_TURN → LOCKED | queda do Mestre > `MASTER_HEARTBEAT_TIMEOUT_MS` | modo ≠ LOCKED | ator `SYSTEM`; evento `MASTER_DISCONNECTED` |
| qualquer → LOCKED | `closeSession` | — | junto com `status=closed` |

Observações: o Mestre pode, via `set_player_permissions`, liberar um jogador **fora** do padrão do modo (inclusive em `LOCKED`), mas em `LOCKED` o movimento continua negado (`handlePlayerMove` checa o modo) enquanto a rolagem de dados é liberada (checa só `can_roll_dice`) 🟢 — **assimetria** entre mover e rolar.

## 2. Status da sessão (`live_sessions.status`)
Valores no schema/tipos: `active`, `paused`, `closed`. Usados: `active`, `closed`.
```mermaid
stateDiagram-v2
  [*] --> active: startSession
  active --> closed: closeSession
  closed --> closed: closeSession (idempotente)
  active --> paused: nunca ocorre (valor morto)
```
Sessão `closed` rejeita novas entradas (`SESSION_CLOSED`) e mudanças de modo; **cenário, permissões, dinâmica e movimento do Mestre não bloqueiam em `closed`** 🟡 (`changeScenario`, `updateDynamicScene`, `setPlayerPermissions` só chamam `requireSessionRow`).

## 3. Participante
```mermaid
stateDiagram-v2
  [*] --> online: joinParticipant (token gerado)
  online --> disconnected: disconnect do socket PLAYER
  disconnected --> online: reconexão com playerToken
  disconnected --> online: joinParticipant do mesmo personagem
  online --> [*]: releaseParticipant ou exclusão do personagem
  disconnected --> [*]: releaseParticipant ou exclusão do personagem
```
Permissões (`can_move`, `can_roll_dice`, `requested_dice`) são subestado ortogonal controlado pelo modo e pelo Mestre (§1).

## 4. Conexão do Mestre (volátil, em memória)
```mermaid
stateDiagram-v2
  [*] --> conectado: padrão (?? true)
  conectado --> aguardando: último socket Mestre desconecta (timer 10s)
  aguardando --> conectado: Mestre reconecta (limpa timer)
  aguardando --> desconectado: timer expira (setMasterConnected false)
  desconectado --> conectado: Mestre reconecta
```
Após reinício do servidor o estado volta a `conectado` sem Mestre (🟡) e nenhum timer existe.

## 5. Campanha (`campaigns.status`)
```mermaid
stateDiagram-v2
  [*] --> active: create
  active --> archived: PATCH status
  archived --> active: PATCH status
```
Dados e sessões permanecem. Não há bloqueio de iniciar sessão numa campanha `archived` 🟡 (`startSession` usa só `requireOwned`).

## 6. Marco narrativo (`is_completed`)
```mermaid
stateDiagram-v2
  [*] --> pendente: create (completed_at NULL)
  pendente --> concluido: PATCH isCompleted true (completed_at=agora)
  concluido --> pendente: PATCH isCompleted false (completed_at=NULL)
```
Marcos podem ser concluídos em qualquer ordem — a "ordem obrigatória" é só visual 🟡 (RN-02 sem enforcement).

## 7. Papel do socket (handshake)
```mermaid
stateDiagram-v2
  [*] --> rejeitado: sem sessionId/roomCode ou sem role
  [*] --> HOST_MASTER: role declarada (sem credencial)
  [*] --> TABLETOP_VIEW: role declarada
  [*] --> PLAYER_espectador: role PLAYER sem token válido
  [*] --> PLAYER_identificado: role PLAYER com playerToken válido
```
O papel é **definido pelo cliente** no handshake e fixado pelo tempo de vida do socket (`let role = auth.role`); só PLAYER é validado por token.
