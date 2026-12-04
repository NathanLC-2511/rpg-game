# Interface: Canal Realtime da Sessão (`realtime-session-ws`)

> Identificador: `001-painel-do-mestre`
> Tipo: WebSocket / Socket.IO (namespace `/session`)
> Latência alvo (P95): `<= 300ms`
> Heartbeat / timeout de desconexão do mestre: `10000ms` (10 s)

## 1. Conexão, papéis e isolamento de dados

Cada conexão informa no handshake (`socket.handshake.auth`):
- **Mestre (`role: 'HOST_MASTER'`):** `{ role: 'HOST_MASTER', sessionId, masterAuthToken? }` → entra nas salas `session:<id>:public` e `session:<id>:master`.
- **Mesa Compartilhada (`role: 'TABLETOP_VIEW'` — contrato já exposto para feature futura):** `{ role: 'TABLETOP_VIEW', roomCode }` → entra exclusivamente em `session:<id>:public`.
- **Jogador (`role: 'PLAYER'` — contrato já exposto para feature futura):** `{ role: 'PLAYER', roomCode, playerToken? }` → entra exclusivamente em `session:<id>:public` e na sala individual `session:<id>:player:<participantId>`.

**Regra crítica de isolamento (`RN-06`):**
- O servidor usa `toPublicSessionState(session)` para qualquer emissão em `session:<id>:public` e `session:<id>:player:*`.
- Notas privadas (`privateNotes`), resumo de memória (`loreSummary`) e marcos ocultos são enviados **apenas** em `session:<id>:master`.

---

## 2. Eventos enviados pelo Painel do Mestre (`client → server`)

Todos os eventos abaixo exigem papel `HOST_MASTER` validado no servidor; caso contrário, o servidor responde com callback `{ ok: false, error: { code: 'FORBIDDEN', message: '...' } }`.

### `master:set_control_mode` (`RF-07`)
- **Payload:**
  ```json
  {
    "mode": "LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION",
    "activePlayerId": "participant-id-ou-null"
  }
  ```
- **Comportamento:**
  - `LOCKED_NARRATION`: define `canMove = false`, `canRollDice = false`, `requestedDice = null` para todos.
  - `PLAYER_TURN`: exige `activePlayerId` válido; libera `canMove = true` e `canRollDice = true` apenas para esse participante e trava todos os demais.
  - `FREE_EXPLORATION`: libera `canMove = true` e `canRollDice = true` para todos os participantes online.
- **Ack:** `{ ok: true, state }` ou `{ ok: false, error }`.

### `master:set_player_permissions` (`RF-07`)
- **Payload:**
  ```json
  {
    "participantId": "uuid",
    "canMove": false,
    "canRollDice": true,
    "requestedDice": "D20"
  }
  ```
- **Validação:** `requestedDice` opcional em `['D4', 'D6', 'D8', 'D10', 'D12', 'D20', null]`.
- **Comportamento:** Atualiza permissões granulares do participante, registra `PERMISSIONS_CHANGED` e sincroniza estado.

### `master:change_scenario` (`RF-08`)
- **Payload:** `{ "scenarioId": "uuid" }`
- **Comportamento:** Troca o `activeScenarioId` da sessão, reposiciona automaticamente quaisquer tokens fora dos limites do novo mapa para os `spawnPoints` válidos (edge case `EC-04`), registra `SCENARIO_CHANGED` e transmite `session:state` atualizado.

### `master:update_dynamic_scene` (`RF-08`)
- **Payload:**
  ```json
  {
    "elementVisibility": { "el-1": true },
    "atmosphere": "default | night | fog | tension",
    "npcs": [{ "id": "npc-1", "name": "Guarda", "spriteId": "npc-guard", "x": 6, "y": 4, "visible": true }]
  }
  ```
- **Comportamento:** Mescla alterações dinâmicas ao vivo em `dynamic_overrides_json`, registra `DYNAMIC_UPDATE` e transmite atualização pública.

### `master:move_token` (`RF-08` — movimento emergencial / NPC)
- **Payload:** `{ "tokenId": "character-or-npc-id", "tokenType": "character | npc", "x": 5, "y": 3 }`
- **Validação:** Coordenadas dentro de `[0, gridWidth - 1]` e `[0, gridHeight - 1]`.
- **Comportamento:** Move token diretamente pelo mestre (precedência do mestre), persiste nova coordenada no personagem se `tokenType === 'character'` e transmite `session:state`.

### `master:heartbeat` (`RF-07` — detecção de queda)
- **Frequência:** Enviado pelo cliente do mestre a cada `3000ms` (complementando ping nativo do Socket.IO).
- **Comportamento em falha:** Se o servidor ficar `> 10000ms` sem resposta/conexão do mestre enquanto a sessão não estiver em `LOCKED_NARRATION`, força transição imediata para `LOCKED_NARRATION`, registra `MASTER_DISCONNECTED`, emite `session:master_status` (`{ connected: false }`) e restaura controle assim que o mestre reconectar.

---

## 3. Eventos de validação autoritativa de jogadores (contrato base do servidor)

Mesmo com a UI mobile sendo construída em feature própria, o `SessionEngine` desta feature já implementa e testa as validações autoritativas (`RN-07`):

### `player:move`
- **Payload:** `{ "direction": "up | down | left | right" }`
- **Validação autoritativa:** Rejeita com `ACTION_LOCKED` se `controlMode === 'LOCKED_NARRATION'` ou `!participant.canMove`; rejeita com `OUT_OF_BOUNDS` ou `TILE_BLOCKED` se colidir com obstáculo/parede; rejeita com `TILE_OCCUPIED` se outro personagem ocupar a célula.

### `player:roll_dice`
- **Payload:** `{ "diceType": "D4 | D6 | D8 | D10 | D12 | D20" }`
- **Validação autoritativa:** Rejeita com `ACTION_LOCKED` se `!participant.canRollDice`; rejeita com `INVALID_DICE` se `requestedDice` estiver definido e diferir de `diceType`; gera resultado com `crypto.randomInt(1, max + 1)` no servidor, grava `DICE_ROLL` e emite `session:dice_rolled`.

---

## 4. Eventos emitidos pelo servidor (`server → client`)

| Evento | Destinatários | Payload resumido |
|--------|---------------|------------------|
| `session:state` | `session:<id>:public` | Estado público (`PublicSessionState`): `sessionId`, `roomCode`, `controlMode`, `activePlayerId`, `activeScenario`, `dynamicOverrides`, `tokens`, `participants` (sem tokens secretos), `masterConnected`, `lastDiceRoll` |
| `session:master_state` | `session:<id>:master` | Estado completo exclusivo do mestre: `PublicSessionState` + `privateNotes`, `milestones`, `recentEvents`, `participantsWithMeta` |
| `session:dice_rolled` | `session:<id>:public` | `{ "id", "characterId", "characterName", "diceType", "result", "timestamp" }` |
| `session:master_status` | `session:<id>:public` | `{ "connected": true \| false, "reason"?: "HEARTBEAT_TIMEOUT" }` |
| `session:closed` | `session:<id>:public` | `{ "sessionId", "savedAt", "message": "Sessão salva e encerrada pelo Mestre." }` |

## 5. Idempotência e reconexão

- Ao reconectar (`connect` após queda de rede), o servidor envia imediatamente um `session:state` (e `session:master_state` para o mestre) realizando `full state sync`.
- Comandos `master:set_control_mode`, `master:set_player_permissions` e `master:change_scenario` são idempotentes por estado final: repetir o mesmo comando mantém o estado consistente sem duplicar efeitos colaterais.
