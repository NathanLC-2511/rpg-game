# Actions: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Roadmap: `_reversa_forward/002-painel-de-dados-e-historico/roadmap.md`

## Resumo

| Métrica | Valor |
|---------|-------|
| Total de ações | 11 |
| Paralelizáveis (`[//]`) | 7 |
| Maior cadeia de dependência | 5 |

## Fase 1, Preparação

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| T001 | Adicionar `MasterDiceTypeSchema` (`D4..D100`), `ALL_DICE_SIDES`, `MasterRollDiceSchema` e evoluir `DiceRollEvent` de forma retrocompatível com `actorRole`, `count`, `modifier`, `rolls` e `formula` | - | - | `packages/shared/src/schemas.ts` | 🟢 | [X] |

## Fase 2, Testes

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T002 | Adicionar testes unitários no `SessionEngine` cobrindo `handleMasterRollDice` (`D4..D100`, `count` `1..20`, `modifier` `-20..+20`, bloqueio `SESSION_CLOSED` em sessão encerrada, `lastRollMap` e evento `DICE_ROLL` de `HOST_MASTER`) | T001 | `[//]` | `apps/server/tests/session-engine.test.ts` | 🟢 | [X] |
| [//] T003 | Adicionar testes de integração Socket.IO cobrindo `master:roll_dice` para `HOST_MASTER` (broadcast `session:dice_rolled` às salas `:public` e `:master` + `ack`), rejeição `FORBIDDEN` para não-Mestre e rejeição `VALIDATION_ERROR` para payload inválido | T001 | `[//]` | `apps/server/tests/realtime-session.test.ts` | 🟢 | [X] |
| [//] T004 | Expandir testes unitários da camada web cobrindo deduplicação por `id` no histórico unificado, conversão de `DiceRollEvent` para `QuickDiceRoll` (autor e visibilidade) e resolução pura do modo híbrido do jogador (`requestedDice` oficial vs. rolagem local livre) | T001 | `[//]` | `apps/web/tests/quick-dice.test.ts` | 🟢 | [X] |

## Fase 3, Núcleo

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T005 | Implementar `SessionEngine.handleMasterRollDice` com guarda `SESSION_CLOSED`, sorteio criptográfico `crypto.randomInt(1, sides + 1)` por dado, cálculo de fórmula/total, atualização de `lastRollMap` e persistência do evento `DICE_ROLL` (`actor_role='HOST_MASTER'`) em `session_events` | T001 | `[//]` | `apps/server/src/modules/sessions/session-engine.ts` | 🟢 | [X] |
| [//] T006 | Evoluir `apps/web/src/utils/quickDice.ts` com metadados de origem (`authorLabel`, `visibility`), deduplicação por `id` em `appendRollHistory`, conversor `diceRollEventToQuickRoll` e função pura `resolveDiceRollAction` para o modo híbrido do jogador | T001 | `[//]` | `apps/web/src/utils/quickDice.ts` | 🟢 | [X] |
| T007 | Evoluir `QuickDiceRoller.tsx` com alternador `Secreta`/`Pública` no modo Mestre (padrão `Secreta`), exibição de autor/visibilidade na aba `Histórico` unificada, suporte a `externalRolls` e contrato de props do modo `player` híbrido (`requestedDice` destacado, `canRollOfficial`, `onOfficialRoll`, responsivo `≥ 360 px`) | T006 | - | `apps/web/src/components/QuickDiceRoller.tsx` | 🟢 | [X] |

## Fase 4, Integração

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T008 | Registrar handler `master:roll_dice` no `SessionGateway` protegido por `role === 'HOST_MASTER'`, validado por `MasterRollDiceSchema`, emitindo `session:dice_rolled` às salas `:public` e `:master`, disparando `broadcastState` e retornando `{ ok, roll, state }` no `ack` | T005 | `[//]` | `apps/server/src/modules/sessions/session.gateway.ts` | 🟢 | [X] |
| T009 | Integrar `LiveSessionPage.tsx` ao listener `session:dice_rolled` e ao comando `master:roll_dice` via callback `onPublicRoll` de `QuickDiceRoller`, alimentando `externalRolls` no histórico unificado em memória, exibindo fórmula completa em `lastDiceRoll`, tratando falhas no modo `Pública` e garantindo zero envio no modo `Secreta` | T007, T008 | - | `apps/web/src/pages/LiveSessionPage.tsx` | 🟢 | [X] |

## Fase 5, Polimento

| ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status |
|----|-----------|--------------|-------------|--------------|-------------|--------|
| [//] T010 | Emitir log estruturado `session.master_dice_rolled` via `logger.info` em `SessionEngine.handleMasterRollDice` com `sessionId`, `formula` e `result` para observabilidade das rolagens públicas do Mestre | T005 | `[//]` | `apps/server/src/modules/sessions/session-engine.ts` | 🟡 | [X] |
| T011 | Executar `npm run typecheck`, `npm run build`, `npm test` e `npx tsx --test apps/web/tests/quick-dice.test.ts` confirmando 100% de aprovação e validar aderência ao roteiro em `onboarding.md` | T002, T003, T004, T009, T010 | - | `_reversa_forward/002-painel-de-dados-e-historico/onboarding.md` | 🟢 | [X] |

## Notas de execução

> Reservado para `/reversa-coding` registrar avisos ou observações durante a execução.

## Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-04 | Versão inicial gerada por `/reversa-to-do` (11 ações atômicas em 5 fases) | reversa |
