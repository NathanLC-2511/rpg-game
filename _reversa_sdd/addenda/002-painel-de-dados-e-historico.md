# Adendo de Convergência: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador da feature: `002-painel-de-dados-e-historico`
> Data: `2026-12-04T23:53:00-03:00`
> Cenário: `legado`

## Vigência

Vigente desde 2026-12-04.

## Resumo da entrega

Entrega do campo próprio de dados (`d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`) com visual poliédrico em grade 4+3, ajustes de quantidade (`1d..20d`) e modificador (`-20..+20`), cartão central de resultado em sobreposição sem animação 3D pesada e aba separada `Histórico` unificando em memória as rolagens da sessão. Na visão do Mestre de Campanha (`LiveSessionPage`), o campo ocupa uma coluna lateral direita dedicada com alternador `Secreta` (padrão local, sem envio de rede) vs. `Pública` (novo comando `master:roll_dice` validado por Zod e sorteado no servidor com `crypto.randomInt`). O componente `QuickDiceRoller` foi entregue desacoplado e testado com contrato de modo híbrido (`requestedDice` oficial via servidor vs. rolagem local livre) pronto para encaixe como aba própria na futura visão dos jogadores (`/join/:roomCode`).

- **Ações concluídas:** 11 de 11 (`T001`–`T011`), com `build`, `typecheck`, 3/3 suítes do servidor e 10/10 testes unitários da camada web aprovados.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/architecture.md` | `#2. Camadas e estilos` | `delta-de-contrato-externo` | `@rpg-game/shared` passou a exportar `MasterDiceTypeSchema` (`D4..D100`), `ALL_DICE_SIDES`, `MasterRollDiceSchema` e campos opcionais retrocompatíveis (`actorRole`, `count`, `modifier`, `rolls`, `formula`) em `DiceRollEvent` (ver `legacy-impact.md` da feature `002`). |
| `_reversa_sdd/architecture.md` | `#3. Fluxos de ponta a ponta` | `delta-de-contrato-externo` | `SessionGateway` (`/session`) passou a expor o comando `master:roll_dice` exclusivo de `HOST_MASTER` emitindo `session:dice_rolled` às salas `:public` e `:master` + `broadcastState`, e `LiveSessionPage` passou a escutar `session:dice_rolled` (ver `interfaces/realtime-session-ws.md`). |
| `_reversa_sdd/architecture.md` | `#2. Camadas e estilos` | `componente-novo` | Camada `web` recebeu `QuickDiceRoller.tsx`, `DiceIcon.tsx`, `quickDice.ts` e a primeira suíte unitária web `apps/web/tests/quick-dice.test.ts` (10 testes), com o painel de dados na 3ª coluna lateral (`xl:`) de `LiveSessionPage` e pronto para reuso em modo híbrido na aba dos jogadores. |
| `_reversa_sdd/domain.md` | `#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` | `regra-alterada` | `RN-07` foi estendida para cobrir rolagens públicas do Mestre no servidor (`SessionEngine.handleMasterRollDice`, bloqueando sessões `closed` com `SESSION_CLOSED` e gravando auditoria `DICE_ROLL` + log `session.master_dice_rolled`), mantendo `player:roll_dice` autoritativo no servidor. |
| `_reversa_sdd/domain.md` | `#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` | `regra-nova` | Rolagens do Mestre iniciam em modo `Secreta` (100% locais no navegador, respeitando `RN-06` sem trafegar para o servidor/sala pública) com alternador explícito para `Pública`, e o histórico unificado da sessão (Mestre + rolagens oficiais de jogadores, até 30 itens em memória) fica isolado exclusivamente na aba separada `Histórico`. |

## Regras sob vigilância

- Watch items registrados para auditoria na próxima re-extração: `W001`, `W002` — ver `_reversa_forward/002-painel-de-dados-e-historico/regression-watch.md`.

## Fontes

- `_reversa_forward/002-painel-de-dados-e-historico/requirements.md`
- `_reversa_forward/002-painel-de-dados-e-historico/roadmap.md`
- `_reversa_forward/002-painel-de-dados-e-historico/data-delta.md`
- `_reversa_forward/002-painel-de-dados-e-historico/interfaces/realtime-session-ws.md`
- `_reversa_forward/002-painel-de-dados-e-historico/actions.md`
- `_reversa_forward/002-painel-de-dados-e-historico/progress.jsonl`
- `_reversa_forward/002-painel-de-dados-e-historico/legacy-impact.md`
- `_reversa_forward/002-painel-de-dados-e-historico/regression-watch.md`
