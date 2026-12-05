# Legacy Impact: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04T23:51:40-03:00`
> Cenário: `legado` (âncora: `_reversa_sdd/architecture.md` + `_reversa_sdd/domain.md`)
> Política de edição do legado (`.reversa/reversa-config.json`): `allowLegacyEdits: true`, `allowedPaths: []` (liberação irrestrita)

## 1. Mapa de arquivos afetados

| Arquivo afetado | Componente (`_reversa_sdd/architecture.md`) | Tipo | Severidade | Justificativa |
|-----------------|---------------------------------------------|------|------------|---------------|
| `packages/shared/src/schemas.ts` | Contratos (`@rpg-game/shared`) | `delta-de-contrato-externo` | MEDIUM | Adiciona `MasterDiceTypeSchema` (`D4..D100`), `ALL_DICE_SIDES`, `MasterRollDiceSchema` e campos opcionais retrocompatíveis em `DiceRollEvent`. |
| `apps/server/src/modules/sessions/session-engine.ts` | Domínio (`SessionEngine`) | `regra-alterada` | MEDIUM | Adiciona `handleMasterRollDice` (com guarda `SESSION_CLOSED`, sorteio `crypto.randomInt`, auditoria `DICE_ROLL` e log `session.master_dice_rolled`) e enriquece `handlePlayerRollDice` com `actorRole`, `count`, `modifier`, `rolls` e `formula`. |
| `apps/server/src/modules/sessions/session.gateway.ts` | Transporte (`SessionGateway` Socket.IO) | `delta-de-contrato-externo` | MEDIUM | Registra novo comando `master:roll_dice` exclusivo de `HOST_MASTER` emitindo `session:dice_rolled` às salas `:public` e `:master` + `broadcastState`. |
| `apps/web/src/utils/quickDice.ts` | Apresentação (`web`) | `componente-novo` | LOW | Implementa sorteio local uniforme (`crypto.getRandomValues()` + fallback `Math.random()`), formatação `Nd±M`, deduplicação do histórico unificado, conversor de `DiceRollEvent` e resolução pura do modo híbrido do jogador. |
| `apps/web/src/components/DiceIcon.tsx` | Apresentação (`web`) | `componente-novo` | LOW | Ilustrações SVG geométricas leves dos 7 poliedros (`d4..d100`), sem motor 3D. |
| `apps/web/src/components/QuickDiceRoller.tsx` | Apresentação (`web`) | `componente-novo` | MEDIUM | Campo próprio de dados reutilizável com abas `Mesa` e `Histórico`, grade 4+3, controles `1d`/`+0`, overlay de resultado, alternador `Secreta`/`Pública` (Mestre) e props do modo `player` híbrido (≥ 360 px). |
| `apps/web/src/pages/LiveSessionPage.tsx` | Apresentação (`web` — Painel Ao Vivo) | `regra-nova` | MEDIUM | Layout em 3 colunas no `xl:` com `QuickDiceRoller` na coluna lateral direita, listener `session:dice_rolled` alimentando o histórico unificado em memória e callback `onPublicRoll` via `master:roll_dice`. |
| `apps/server/tests/session-engine.test.ts` | Testes (`sessions`) | `regra-nova` | LOW | Cobre `handleMasterRollDice` (`D100`, múltiplos dados, modificador, auditoria `HOST_MASTER` e `SESSION_CLOSED`). |
| `apps/server/tests/realtime-session.test.ts` | Testes (`sessions` WS) | `regra-nova` | LOW | Cobre `master:roll_dice` via Socket.IO (`FORBIDDEN` para não-Mestre, `VALIDATION_ERROR` e broadcast `session:dice_rolled` às salas pública e master). |
| `apps/web/tests/quick-dice.test.ts` | Testes (`web`) | `componente-novo` | LOW | Introduz 10 testes unitários na camada web cobrindo `d4..d100`, *rejection sampling*, fallback `Math.random()`, deduplicação de histórico e modo híbrido do jogador. |

## 2. Diff conceitual por componente

- **Contratos Compartilhados (`@rpg-game/shared`):** manteve `DiceTypeSchema` (`D4..D20`) intacto para `player:roll_dice` e `requestedDice`, adicionando `MasterDiceTypeSchema` (`D4..D100`) e `MasterRollDiceSchema` (`count: 1..20`, `modifier: -20..+20`). `DiceRollEvent` recebeu campos opcionais (`actorRole`, `count`, `modifier`, `rolls`, `formula`) mantendo retrocompatibilidade com consumidores legados.
- **Domínio e Transporte (`SessionEngine` + `SessionGateway`):** o servidor passou a suportar rolagens públicas do Mestre (`master:roll_dice`) com sorteio criptográfico `crypto.randomInt`, rejeição para sessões encerradas (`SESSION_CLOSED`), auditoria em `session_events` (`DICE_ROLL`, `actor_role='HOST_MASTER'`) e log estruturado `session.master_dice_rolled`, mantendo zero migração SQLite.
- **Interface Web (`LiveSessionPage` + `QuickDiceRoller`):** o Painel Ao Vivo foi reorganizado para `max-w-[1600px]` com uma 3ª coluna lateral fixa (`xl:sticky`) dedicada ao campo de dados. O histórico de rolagens deixou de aparecer na tela principal (`Mesa`) e passou a viver na aba separada `Histórico`, unificando rolagens secretas/públicas do Mestre e rolagens oficiais de jogadores recebidas por `session:dice_rolled`. Rolagens marcadas como `Secreta` nunca trafegam pela rede. O componente `QuickDiceRoller` já expõe o contrato de modo `player` híbrido para a futura aba dos jogadores (`/join/:roomCode`).

## 3. Preservadas

Regras 🟢 de `_reversa_sdd/domain.md` que permaneceram 100% intactas:

- **RN-01** (`_reversa_sdd/domain.md#2`): isolamento de dados por campanha e `owner_id` — nenhuma rota ou repositório de campanha/personagem/cenário foi alterado.
- **RN-03** (`_reversa_sdd/domain.md#2`): contrato `GET /campaigns/:id/context` — intacto.
- **RN-05** (`_reversa_sdd/domain.md#2`): inicialização em `LOCKED_NARRATION` e auto-lock por timeout do Mestre — intactos e confirmados em `realtime-session.test.ts`.
- **RN-06 (isolamento de notas privadas + sigilo de rolagens secretas)** (`_reversa_sdd/domain.md#2`): projeção `getPublicState` continua filtrando `privateNotes`, `loreSummary`, `milestones` e `recentEvents`; rolagens `Secreta` do Mestre jamais trafegam pelo servidor ou sala `:public`.
- **RN-08** (`_reversa_sdd/domain.md#2`): cenários 2D híbridos (`tilemap` e `image_grid`) — intactos.
- **IR-01 a IR-15** (`_reversa_sdd/domain.md#3`): comportamento de `joinParticipant`, `startSession`, `closeSession`, colisões, realocação em spawns e `requestedDice` em `handlePlayerRollDice` — preservados integralmente.

## 4. Modificadas

Regras 🟢 de `_reversa_sdd/domain.md` (e comportamento confirmado em `_reversa_sdd/code-analysis.md`) alteradas ou estendidas por esta entrega:

- **RN-07 (`_reversa_sdd/domain.md#2` — validação autoritativa de rolagens de dados no servidor):** estendida para cobrir também rolagens públicas do Mestre via `master:roll_dice` (`D4..D100`, `1..20` dados, modificador `-20..+20`, bloqueio `SESSION_CLOSED` e `FORBIDDEN` para não-Mestre), enquanto `player:roll_dice` permanece 100% autoritativo no servidor e rolagens `Secreta` do Mestre (e livres do jogador fora de pedidos oficiais) executam localmente sem afetar o estado oficial da mesa.
- **Consumo de `session:dice_rolled` e layout do Painel Ao Vivo (`_reversa_sdd/code-analysis.md#5.1`):** `LiveSessionPage` passou a ouvir `session:dice_rolled` (antes ignorado) para alimentar o histórico unificado na aba `Histórico` do campo lateral `QuickDiceRoller`, e o contrato `DiceRollEvent` passou a incluir `actorRole`, `count`, `modifier`, `rolls` e `formula`.
