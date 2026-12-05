# Regression Watch: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04T23:51:40-03:00`
> Cenário: `legado` (âncora: `_reversa_sdd/domain.md` + `_reversa_sdd/code-analysis.md`)

## Watch Principal (Regras 🟢 modificadas ou estendidas)

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|----|-------------------------|-----------------------------|---------------------|-------------------|
| W001 | `_reversa_sdd/domain.md#2` (`RN-07`), `_reversa_sdd/code-analysis.md#3.1` (`SessionEngine`) | `SessionEngine.handleMasterRollDice` e o handler `master:roll_dice` exigem papel `HOST_MASTER`, validam `MasterRollDiceSchema` (`D4..D100`, `count` `1..20`, `modifier` `-20..+20`), bloqueiam sessões `closed` (`SESSION_CLOSED`), sorteiam com `crypto.randomInt`, gravam `DICE_ROLL` (`actor_role='HOST_MASTER'`) em `session_events` e emitem `session:dice_rolled`; `handlePlayerRollDice` permanece autoritativo no servidor para `D4..D20`. | `presença` | `master:roll_dice` aceitar papel ≠ `HOST_MASTER`, aceitar `status='closed'`, sortear fora do servidor ou quebrar `handlePlayerRollDice`. |
| W002 | `_reversa_sdd/code-analysis.md#5.1` (`LiveSessionPage`), `_reversa_sdd/domain.md#2` (`RN-06`) | `LiveSessionPage` mantém `QuickDiceRoller` na coluna lateral direita com abas separadas `Mesa` e `Histórico`, inicia o alternador em `Secreta` (nunca enviando rolagens secretas à rede/sala pública), ouve `session:dice_rolled` para unificar rolagens oficiais e públicas no histórico em memória (deduplicadas por `id`, teto 30) e mantém `QuickDiceRoller` desacoplado de Socket.IO com suporte ao modo `player` híbrido. | `presença` | Rolagem `Secreta` emitir evento no socket, histórico aparecer na aba `Mesa`, duplicação de rolagens públicas no histórico ou acoplamento direto de Socket.IO dentro de `QuickDiceRoller.tsx`. |

## Observações (sem peso de regressão)

- `OBS-01` (origem 🔴 no legado — `_reversa_sdd/code-analysis.md#3.4`, `ACH-01`): a autenticação explícita do handshake `HOST_MASTER` segue pendente para a feature dedicada de hardening de segurança; a rolagem `Secreta` do Mestre foi mantida 100% client-side justamente para não depender do canal WebSocket.
- `OBS-02` (origem 🔴 no legado — `_reversa_sdd/code-analysis.md#5.1`, `ACH-10`): a página completa dos jogadores (`/join/:roomCode`) permanece fora do escopo desta entrega (decisão `1b`), pronta para reutilizar `QuickDiceRoller` em modo `player` híbrido dentro de uma aba própria.
- `OBS-03` (origem 🟡 — `T010`): log estruturado `session.master_dice_rolled` adicionado em `SessionEngine.handleMasterRollDice` para observabilidade das rolagens públicas do Mestre.

## Histórico de re-extrações

> Vazio — será preenchido pelo agente reverso quando `/reversa` rodar novamente sobre o código.

## Arquivadas

> Vazio.
