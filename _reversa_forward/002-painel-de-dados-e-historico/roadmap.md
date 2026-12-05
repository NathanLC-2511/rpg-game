# Roadmap: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Requirements: `_reversa_forward/002-painel-de-dados-e-historico/requirements.md`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA

## 1. Resumo da abordagem

🟢 A feature evolui o Painel Ao Vivo do Mestre (`apps/web`) e o protocolo de sessão em tempo real (`packages/shared` + `apps/server`) como um delta incremental sem migração de banco de dados. No frontend, o componente desacoplado `QuickDiceRoller` (apoiado por `DiceIcon` e `quickDice.ts`, já esboçado na coluna lateral direita da `LiveSessionPage`) ganha: (a) alternador `Secreta` (padrão, sorteio 100% local via `crypto.getRandomValues()` + fallback `Math.random()`) vs. `Pública` (envia comando `master:roll_dice` ao servidor); (b) integração ao evento `session:dice_rolled` para alimentar a aba separada `Histórico` com um log unificado da sessão (rolagens secretas/públicas do Mestre + rolagens oficiais dos jogadores, até 30 itens em memória com deduplicação por `id`); e (c) props explícitas para operar em modo híbrido reutilizável (`requestedDice` oficial via callback vs. rolagem local livre) pronto para ser encaixado na futura aba móvel dos jogadores (`≥ 360 px`). No backend, `SessionEngine` e `SessionGateway` recebem o handler `master:roll_dice` exclusivo para `HOST_MASTER` sorteando com `crypto.randomInt` para `D4..D100` (1–20 dados, modificador `-20..+20`), persistindo auditoria `DICE_ROLL` em `session_events` e broadcastando `session:dice_rolled` + estado público atualizado.

## 2. Princípios aplicados

| Princípio | Como a feature se relaciona | Status |
|-----------|------------------------------|--------|
| Princípios do projeto (`.reversa/principles.md`) | Arquivo `.reversa/principles.md` ausente neste repositório; nenhum conflito identificado. | respeita |
| Domínio legado `RN-06`: Isolamento de dados privados do Mestre (`_reversa_sdd/domain.md#2`) | Rolagens em modo `Secreta` permanecem 100% no estado local do navegador do Mestre e jamais trafegam em payloads ou eventos enviados ao servidor ou à sala `:public`. | respeita |
| Domínio legado `RN-07`: Validação autoritativa no servidor (`_reversa_sdd/domain.md#2`) | Rolagens públicas do Mestre (`master:roll_dice`) e rolagens oficiais de jogadores (`player:roll_dice`) são validadas por Zod, autorizadas por papel e sorteadas no servidor via `crypto.randomInt`. | respeita |
| Diretriz `ADR-008`: Validação Zod na borda (`_reversa_sdd/architecture.md#2`) | Novo comando `master:roll_dice` tem schema Zod compartilhado em `@rpg-game/shared` (`MasterRollDiceSchema`). | respeita |

## 3. Decisões técnicas

| ID | Decisão | Justificativa | Alternativas descartadas | Confidência |
|----|---------|----------------|--------------------------|-------------|
| D-01 | Criar `MasterDiceTypeSchema` (`D4..D20` + `D100`) e `MasterRollDiceSchema` (`diceType`, `count: 1..20`, `modifier: -20..20`) em `packages/shared/src/schemas.ts`, preservando `DiceTypeSchema` (`D4..D20`) intacto para `player:roll_dice` e `requestedDice` | Mantém 100% de retrocompatibilidade com contratos e testes existentes de `player:roll_dice`, enquanto habilita `D100`, múltiplos dados e modificadores nas rolagens públicas do Mestre. | Quebrar `DiceTypeSchema` imediatamente; aceitar strings livres sem Zod | 🟢 |
| D-02 | Evoluir `DiceRollEvent` de forma retrocompatível com campos opcionais (`actorRole`, `count`, `modifier`, `rolls`, `formula`) e `diceType: MasterDiceType`, mantendo `characterId`, `characterName`, `result` e `timestamp` obrigatórios | Evita regressão em consumidores e testes existentes que leem `lastDiceRoll.result` e `characterName`, ao mesmo tempo em que permite exibir fórmula completa (`2d6+3`), parcelas e autor (`Mestre` vs. personagem) no histórico unificado e no cartão de resultado. | Criar um segundo evento paralelo `session:master_dice_rolled` fragmentando listeners na mesa | 🟢 |
| D-03 | Manter rolagens `Secreta` do Mestre 100% client-side (zero tráfego de rede) e usar `master:roll_dice` via Socket.IO apenas quando o alternador estiver em `Pública` | Garante sigilo absoluto (`RN-06`) mesmo diante da lacuna conhecida `ACH-01` do legado, mantém latência P95 < 5 ms no modo secreto e reaproveita o canal `/session` já aberto no modo público (P95 ≤ 300 ms). | Enviar rolagens secretas ao servidor marcadas como privadas (aumentaria superfície de vazamento) | 🟢 |
| D-04 | Unificar o histórico em memória no cliente (`LiveSessionPage` + `QuickDiceRoller`) combinando rolagens locais secretas, retorno de `master:roll_dice` e eventos `session:dice_rolled`, com deduplicação por `roll.id` e limite de 30 entradas | Atende exatamente à decisão Q3 (`3c`) sem exigir migração SQLite nem alterar `MasterSessionState` para carregar listas grandes, e resolve o fato de `LiveSessionPage` ainda não ouvir `session:dice_rolled`. | Persistir histórico em `localStorage` ou nova tabela SQLite (fora do escopo escolhido em `3c`) | 🟢 |
| D-05 | Desacoplar `QuickDiceRoller` de Socket.IO via callbacks (`onPublicRoll`, `onOfficialRoll`) e props de modo (`mode: 'master' \| 'player'`, `requestedDice`, `canRollOfficial`, `externalRolls`) | Permite reutilizar o mesmo componente visual (grade 4+3 SVG, abas `Mesa`/`Histórico`, overlay central) tanto na lateral do Mestre agora quanto na aba própria dos jogadores na futura feature `/join/:roomCode` (decisões `1b` e `2b`), além de facilitar testes unitários puros. | Acoplar `Socket` diretamente dentro de `QuickDiceRoller` ou duplicar o componente para jogador | 🟢 |
| D-06 | Bloquear `handleMasterRollDice` quando `live_sessions.status === 'closed'` (retornando `409 SESSION_CLOSED`) | Evita expandir a dívida `ACH-12` do legado para o novo comando do Mestre. | Permitir rolagens públicas em sessões encerradas | 🟢 |

## 4. Premissas

> Nenhuma premissa aberta originada de `[DÚVIDA]`. Todas as 3 lacunas iniciais e a regra de visibilidade do Mestre foram esclarecidas em `requirements.md#9. Esclarecimentos` (`2026-12-04`).

| Premissa | Origem (`requirements.md` seção) | Risco se errada |
|----------|----------------------------------|-----------------|
| O trabalho já adiantado na workspace (`QuickDiceRoller.tsx`, `DiceIcon.tsx`, `quickDice.ts`, `quick-dice.test.ts` e layout de 3 colunas em `LiveSessionPage.tsx`) serve como baseline local desta feature e será evoluído em `/reversa-coding` para cobrir integralmente `RN-02`, `RN-05`, `RN-06` e `RF-04..RF-06`. | Seção 1 (`Resumo executivo`) e Seção 5 (`RF-01..RF-06`) | Baixo — as ações em `actions.md` verificarão e completarão tanto a base visual quanto os deltas de protocolo e integração. |
| A autenticação de handshake `HOST_MASTER` (`ACH-01`) permanece fora do escopo desta feature `002` e segue sendo tratada pela feature dedicada de hardening de segurança; `master:roll_dice` aplica a guarda de papel `role === 'HOST_MASTER'` padronizada em `safeMasterAction`. | Seção 2 (`Contexto a partir do legado`) e Seção 6 (`Segurança e Privacidade`) | Baixo — rolagens secretas nunca trafegam no socket e `master:roll_dice` herdará automaticamente o hardening de `ACH-01` quando aplicado. |

## 5. Delta arquitetural

| Componente | Arquivo de origem no legado | Tipo de mudança | Resumo |
|------------|------------------------------|-----------------|--------|
| Contratos Compartilhados (`@rpg-game/shared`) | `_reversa_sdd/architecture.md#2. Camadas e estilos` (`packages/shared/src/schemas.ts`) | contrato-alterado | Adiciona `MasterDiceTypeSchema` (`D4..D100`), `ALL_DICE_SIDES`, `MasterRollDiceSchema` e campos opcionais retrocompatíveis em `DiceRollEvent`. |
| Motor de Sessão (`SessionEngine`) | `_reversa_sdd/architecture.md#2. Camadas e estilos` (`apps/server/src/modules/sessions/session-engine.ts`) | regra-alterada | Adiciona `handleMasterRollDice(sessionId, diceType, count, modifier)` com bloqueio para sessão `closed`, sorteio `crypto.randomInt`, atualização de `lastRollMap` e auditoria `DICE_ROLL` (`actor_role='HOST_MASTER'`). |
| Gateway Realtime (`SessionGateway`) | `_reversa_sdd/architecture.md#3. Fluxos de ponta a ponta` (`apps/server/src/modules/sessions/session.gateway.ts`) | contrato-novo | Registra listener `master:roll_dice` protegido por papel `HOST_MASTER`, validando `MasterRollDiceSchema`, emitindo `session:dice_rolled` às salas `:public` e `:master`, executando `broadcastState` e devolvendo `{ ok, roll, state }`. |
| Interface Web — Painel Ao Vivo (`LiveSessionPage` + `QuickDiceRoller`) | `_reversa_sdd/architecture.md#2. Camadas e estilos` (`apps/web/src/pages/LiveSessionPage.tsx`, `apps/web/src/components/{QuickDiceRoller,DiceIcon}.tsx`, `apps/web/src/utils/quickDice.ts`) | componente-novo | Consolida o campo lateral de dados com alternador `Secreta`/`Pública`, listener `session:dice_rolled` para histórico unificado na aba `Histórico` e contrato de props reutilizável em modo híbrido para a futura aba dos jogadores. |

## 6. Delta no modelo de dados

- Resumo das mudanças: **Nenhuma alteração de schema SQLite nem migração DDL é necessária.** A tabela `session_events` já persiste `type = 'DICE_ROLL'`, `actor_role = 'HOST_MASTER' | 'PLAYER'`, `actor_id` e `payload_json` livre; o delta concentra-se na evolução retrocompatível do DTO em memória `DiceRollEvent` (`lastRollMap` e payload de `session:dice_rolled`) e no modelo de item do histórico unificado em memória no cliente (`QuickDiceRoll`).
- Detalhe completo em: `_reversa_forward/002-painel-de-dados-e-historico/data-delta.md`

## 7. Delta de contratos externos

| Contrato | Tipo | Arquivo de detalhe |
|----------|------|--------------------|
| Canal Realtime da Sessão (`realtime-session-ws`) | WebSocket (Socket.IO `/session`) | `_reversa_forward/002-painel-de-dados-e-historico/interfaces/realtime-session-ws.md` |

## 8. Plano de migração

n/a — Nenhuma migração de banco de dados, variável de ambiente nova ou alteração de arquivos em `data/` é necessária. A evolução é 100% retrocompatível com sessões e campanhas SQLite existentes.

## 9. Riscos e mitigações

| Risco | Impacto | Probabilidade | Mitigação |
|-------|---------|---------------|-----------|
| Duplicação de rolagem pública do Mestre no histórico unificado (chegando simultaneamente pelo `ack` de `master:roll_dice` e pelo broadcast `session:dice_rolled`) | médio | alto | Deduplicar entradas por `roll.id` em `appendRollHistory` / `mergeSessionRoll`, garantindo idempotência absoluta na lista da aba `Histórico`. |
| Vazamento acidental de rolagem `Secreta` do Mestre para a sala pública | alto | baixo | O caminho `Secreta` executa sorteio puramente local em `quickDice.ts` e jamais chama `onPublicRoll` ou `socket.emit`; cobrir com teste unitário/integração garantindo zero emissão de evento no modo secreto. |
| Desconexão momentânea do Mestre ao tentar uma rolagem em modo `Pública` | médio | médio | Exibir feedback claro de erro via `ack` / estado de conexão (sem travar o painel nem corromper o histórico) e manter o modo `Secreta` operacional mesmo offline. |
| Sobrecarga visual na lateral em telas de 1024–1279 px | médio | baixo | Layout responsivo em 2 colunas (`lg:grid-cols-12`) posicionando o campo de dados abaixo com largura limpa em `1024–1279 px` e como 3ª coluna `sticky` lateral fixa a partir de `1280 px` (`xl:`). |
| Divergência futura ao encaixar o componente na aba dos jogadores (`/join/:roomCode`) | médio | baixo | Definir e testar agora o contrato explícito do modo `player` híbrido (`requestedDice`, `canRollOfficial`, `onOfficialRoll`, layout `≥ 360 px`) com helpers puros testados. |

## 10. Critério de pronto

- [ ] Todas as ações do `actions.md` marcadas `[X]`
- [ ] `npm run typecheck` e `npm run build` passando 100% em `shared`, `server` e `web`
- [ ] Testes automatizados passando 100%: `apps/server/tests/session-engine.test.ts` e `apps/server/tests/realtime-session.test.ts` cobrindo `master:roll_dice` (`D4..D100`, múltiplos dados, modificador, `FORBIDDEN` para não-Mestre, `SESSION_CLOSED` em sessão encerrada e broadcast `session:dice_rolled`) + `apps/web/tests/quick-dice.test.ts` cobrindo sorteio uniforme, histórico unificado com deduplicação e resolução híbrida do modo jogador
- [ ] `onboarding.md` validado ponta a ponta sem erros no console
- [ ] `cross-check.md` (se executado) sem CRITICAL nem HIGH
- [ ] `regression-watch.md` e `legacy-impact.md` gerados pelo `/reversa-coding`

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-04 | Versão inicial gerada por `/reversa-plan` | reversa |
