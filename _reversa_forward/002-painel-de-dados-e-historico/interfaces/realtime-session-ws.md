# Contrato Externo: Canal Realtime da Sessão (`/session` — Delta de Rolagem de Dados)

> Identificador da feature: `002-painel-de-dados-e-historico`
> Transporte: WebSocket (Socket.IO namespace `/session`)
> Referência no legado: `_reversa_sdd/sessoes/contracts.md`, `_reversa_sdd/sessoes/tabuleiro-e-dados/design.md`

## 1. Resumo do delta

Esta feature adiciona **1 novo comando** exclusivo do Mestre (`master:roll_dice`) para rolagens em modo `Pública` e evolui de forma **100% retrocompatível** o payload do evento já existente `session:dice_rolled` (e de `PublicSessionState.lastDiceRoll`), que passa também a ser escutado por `LiveSessionPage.tsx` para compor o histórico unificado da sessão.

Rolagens em modo `Secreta` do Mestre e rolagens locais livres de jogadores **não** utilizam este contrato (permanecem 100% no cliente).

## 2. Novo comando Cliente → Servidor: `master:roll_dice`

- **Autorização:** exige socket autenticado no namespace `/session` com `role === 'HOST_MASTER'`. Qualquer outro papel (`PLAYER`, `TABLETOP_VIEW`) recebe erro imediato `FORBIDDEN`.
- **Guarda de estado:** rejeita sessões com `status === 'closed'` (`SESSION_CLOSED`).
- **Idempotência:** não idempotente (cada chamada válida gera um novo sorteio criptográfico `crypto.randomInt` e um novo `roll.id` UUID).
- **Timeout sugerido no cliente:** `5000 ms` (ou tratamento de desconexão imediata quando `!socket.connected`).

### Request (`MasterRollDiceSchema`)

```json
{
  "diceType": "D20",
  "count": 1,
  "modifier": 0
}
```

| Campo | Tipo | Obrigatório | Limites / Padrão |
|-------|------|-------------|------------------|
| `diceType` | `'D4' \| 'D6' \| 'D8' \| 'D10' \| 'D12' \| 'D20' \| 'D100'` | Sim | Apenas os 7 tipos canônicos (`MasterDiceTypeSchema`) |
| `count` | `integer` | Não (padrão `1`) | `1 <= count <= 20` |
| `modifier` | `integer` | Não (padrão `0`) | `-20 <= modifier <= 20` |

### Response (`ack` de sucesso)

```json
{
  "ok": true,
  "roll": {
    "id": "8e8a4e32-0c5b-42fa-8fb8-4fa0c8122f10",
    "actorRole": "HOST_MASTER",
    "characterId": "HOST_MASTER",
    "characterName": "Mestre",
    "diceType": "D6",
    "count": 2,
    "modifier": 3,
    "rolls": [4, 5],
    "formula": "2d6+3",
    "result": 12,
    "timestamp": "2026-12-04T23:45:00.000Z"
  },
  "state": { "...MasterSessionState..." }
}
```

### Respostas de erro (`ack` de falha)

| Código | Cenário | Efeito colateral |
|--------|---------|------------------|
| `FORBIDDEN` | Cliente sem papel `HOST_MASTER` tenta emitir `master:roll_dice` | Nenhum; não gera evento nem broadcast |
| `VALIDATION_ERROR` | Payload viola `MasterRollDiceSchema` (ex.: `count: 25`, `diceType: 'D13'`, `modifier: 99`) | Nenhum |
| `SESSION_CLOSED` | Sessão já está com `status === 'closed'` | Nenhum |
| `COMMAND_FAILED` | Falha inesperada de estado/sessão inexistente | Nenhum |

## 3. Evento Servidor → Clientes: `session:dice_rolled` (evolução retrocompatível)

Emitido para ambas as salas `session:<sessionId>:public` e `session:<sessionId>:master`, seguido por `broadcastState(sessionId)` (`session:state` para `:public` e `session:master_state` para `:master`).

### Payload (`DiceRollEvent`)

- **Quando originado por `player:roll_dice` (`actorRole: 'PLAYER'`):**
  ```json
  {
    "id": "c1f40f92-3b7e-4b3b-8c1e-35c68b2a22a1",
    "actorRole": "PLAYER",
    "characterId": "char-123",
    "characterName": "Lyra",
    "diceType": "D20",
    "count": 1,
    "modifier": 0,
    "rolls": [17],
    "formula": "1d20",
    "result": 17,
    "timestamp": "2026-12-04T23:46:12.000Z"
  }
  ```
- **Quando originado por `master:roll_dice` (`actorRole: 'HOST_MASTER'`):**
  ```json
  {
    "id": "8e8a4e32-0c5b-42fa-8fb8-4fa0c8122f10",
    "actorRole": "HOST_MASTER",
    "characterId": "HOST_MASTER",
    "characterName": "Mestre",
    "diceType": "D100",
    "count": 1,
    "modifier": 0,
    "rolls": [74],
    "formula": "1d100",
    "result": 74,
    "timestamp": "2026-12-04T23:46:30.000Z"
  }
  ```

### Regra de consumo no cliente (`LiveSessionPage.tsx`)
- O painel do Mestre passa a registrar `socket.on('session:dice_rolled', ...)` para inserir o evento convertido em `QuickDiceRoll` no histórico unificado da aba `Histórico`, deduplicando por `roll.id`.
- A presença dos novos campos opcionais (`actorRole`, `count`, `modifier`, `rolls`, `formula`) é 100% retrocompatível com consumidores antigos que leiam apenas `id`, `characterId`, `characterName`, `diceType`, `result` e `timestamp`.
