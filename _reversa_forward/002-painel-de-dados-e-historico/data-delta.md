# Data Delta: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Base no legado: `_reversa_sdd/data-dictionary.md`, `_reversa_sdd/erd-complete.md`, `packages/shared/src/schemas.ts`

## 1. Persistência SQLite (`data/rpg-game.db`)

**Sem alterações de schema (0 novas tabelas, 0 novas colunas, 0 migrações SQL).**

A tabela existente `session_events` (`apps/server/src/db/migrations/001_initial_schema.sql`) já comporta o novo evento de auditoria de rolagem pública do Mestre:

| Coluna | Valor existente (`player:roll_dice`) | Novo valor (`master:roll_dice`) |
|--------|--------------------------------------|---------------------------------|
| `type` | `'DICE_ROLL'` | `'DICE_ROLL'` |
| `actor_role` | `'PLAYER'` | `'HOST_MASTER'` |
| `actor_id` | `<participantId>` | `'HOST_MASTER'` |
| `payload_json` | `{ characterId, characterName, diceType, result }` | `{ actorRole: 'HOST_MASTER', characterId: 'HOST_MASTER', characterName: 'Mestre', diceType, count, modifier, rolls, formula, result }` |

## 2. Delta em contratos compartilhados (`@rpg-game/shared`)

### Novos símbolos em `packages/shared/src/schemas.ts`

```ts
export const MasterDiceTypeSchema = z.enum(['D4', 'D6', 'D8', 'D10', 'D12', 'D20', 'D100']);
export type MasterDiceType = z.infer<typeof MasterDiceTypeSchema>;

export const ALL_DICE_SIDES: Record<MasterDiceType, number> = {
  ...DICE_SIDES,
  D100: 100
};

export const MasterRollDiceSchema = z.object({
  diceType: MasterDiceTypeSchema,
  count: z.number().int().min(1).max(20).optional().default(1),
  modifier: z.number().int().min(-20).max(20).optional().default(0)
});
```

### Evolução retrocompatível de `DiceRollEvent`

| Campo | Antes (`001`) | Depois (`002`) | Observação |
|-------|---------------|----------------|------------|
| `id` | `string` | `string` | Inalterado (UUID do servidor; usado para deduplicação no histórico unificado) |
| `characterId` | `string` | `string` | Participante/personagem em `PLAYER`, `'HOST_MASTER'` quando originado pelo Mestre |
| `characterName` | `string` | `string` | Nome do personagem ou `'Mestre'` |
| `diceType` | `DiceType` (`D4..D20`) | `MasterDiceType` (`D4..D20 \| D100`) | Retrocompatível (`DiceType` é subconjunto de `MasterDiceType`) |
| `result` | `number` | `number` | Total final (`sum(rolls) + modifier`) |
| `timestamp` | `string` | `string` | ISO 8601 do servidor |
| `actorRole` | *(ausente)* | `'HOST_MASTER' \| 'PLAYER'` *(opcional)* | Novo — identifica origem no histórico unificado |
| `count` | *(ausente)* | `number` *(opcional, padrão `1`)* | Novo — quantidade de dados rolados (`1..20`) |
| `modifier` | *(ausente)* | `number` *(opcional, padrão `0`)* | Novo — modificador aplicado (`-20..+20`) |
| `rolls` | *(ausente)* | `number[]` *(opcional)* | Novo — resultados individuais de cada dado |
| `formula` | *(ausente)* | `string` *(opcional)* | Novo — ex.: `'1d20'`, `'2d6+3'` |

## 3. Delta no estado em memória do cliente (`apps/web/src/utils/quickDice.ts`)

Evolução de `QuickDiceRoll` para representar tanto rolagens locais (`Secreta` do Mestre ou `Local` do jogador) quanto rolagens sincronizadas vindas do servidor (`Pública` do Mestre ou `Oficial` de um jogador):

| Campo novo | Tipo | Valores / Descrição |
|------------|------|---------------------|
| `authorLabel` | `string` | `'Mestre'`, `'Você'` ou nome do personagem vindo de `DiceRollEvent.characterName` |
| `visibility` | `'secret' \| 'public' \| 'official' \| 'local'` | `'secret'` (Mestre privado), `'public'` (Mestre compartilhado), `'official'` (jogador via servidor), `'local'` (jogador livre no dispositivo) |

**Retenção:** exclusivamente em memória durante a sessão ativa, limitado a `MAX_QUICK_DICE_HISTORY = 30` entradas ordenadas da mais recente para a mais antiga, com deduplicação por `id` e reinício automático ao trocar `sessionId`.
