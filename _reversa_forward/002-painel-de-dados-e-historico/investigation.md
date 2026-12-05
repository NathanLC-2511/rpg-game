# Investigation: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Base de análise: `_reversa_sdd/{architecture,domain,state-machines,dependencies,code-analysis}.md` e código atual (`packages/shared`, `apps/server`, `apps/web`)

## 1. Diagnóstico do estado atual no legado

1. **Protocolo de dados existente no servidor (`session-engine.ts:583-628`, `session.gateway.ts:249-268`):**
   - Apenas jogadores possuem evento de rolagem (`player:roll_dice`), restrito a 1 dado por vez nos 6 tipos `D4..D20` (`DiceTypeSchema`), sorteado via `crypto.randomInt(1, sides + 1)`.
   - `SessionGateway` já emite `session:dice_rolled` tanto para `session:<id>:public` quanto para `session:<id>:master`, seguido de `broadcastState(sessionId)`.
   - `LiveSessionPage.tsx` **não escuta** `session:dice_rolled` — apenas exibe o badge único `state.lastDiceRoll` vindo de `session:master_state`.
2. **Baseline local já criado na conversa anterior (`apps/web/src/`):**
   - Já existem `apps/web/src/utils/quickDice.ts`, `apps/web/src/components/DiceIcon.tsx`, `apps/web/src/components/QuickDiceRoller.tsx` e `apps/web/tests/quick-dice.test.ts`, com a grade 4+3 SVG (`d4..d100`), controles `1d`/`+0`, overlay central de resultado e abas `Mesa` / `Histórico`, posicionados na coluna lateral de `LiveSessionPage.tsx`.
   - **Gaps ainda pendentes em relação ao `requirements.md` esclarecido (`2026-12-04`):**
     - Falta o alternador `Secreta` / `Pública` na lateral do Mestre (`RN-06` / `RF-05`) e o comando `master:roll_dice` no backend/shared para publicar rolagens públicas do Mestre na mesa;
     - Falta escutar `session:dice_rolled` em `LiveSessionPage.tsx` e unificar rolagens oficiais de jogadores + rolagens do Mestre na aba `Histórico` com indicação de autor e visibilidade (`RN-02` / `RF-04`);
     - Falta expor o contrato reutilizável completo de `QuickDiceRoller` para o modo `player` híbrido (`requestedDice`, `canRollOfficial`, `onOfficialRoll`, destaque visual do dado pedido e garantia responsiva em `360 px`, `RN-04` / `RN-05` / `RF-06`).

## 2. Alternativas avaliadas

### A. Transporte para rolagens públicas do Mestre (`RN-06`)
- **Opção 1 (escolhida) — Novo evento WebSocket `master:roll_dice` no namespace `/session`:**
  - Segue exatamente o padrão `safeMasterAction` dos demais comandos ao vivo (`master:set_control_mode`, `master:move_token`, etc.), com validação Zod em `@rpg-game/shared`, sorteio criptográfico no servidor (`crypto.randomInt`) e latência sub-10 ms em LAN.
  - Emite o mesmo evento `session:dice_rolled` já ouvido por clientes públicos e mestres, atualizando `lastDiceRoll` e gravando `DICE_ROLL` (`actor_role: 'HOST_MASTER'`) em `session_events`.
- **Opção 2 (descartada) — Endpoint HTTP `POST /api/sessions/:id/roll`:**
  - Introduziria latência extra e quebra de simetria com os outros 5 comandos em tempo real do Mestre que trafegam exclusivamente por Socket.IO com `ack`.
- **Opção 3 (descartada) — Sortear no cliente e enviar o resultado pronto para o servidor apenas retransmitir:**
  - Quebraria o princípio `RN-07` de integridade server-side das rolagens oficiais exibidas na mesa pública.

### B. Aleatoriedade local sem viés no cliente (`RF-03`)
- **Padrão adotado — `crypto.getRandomValues(new Uint32Array(1))` com *rejection sampling*:**
  - Calcula `limit = 2^32 - (2^32 % sides)` e descarta amostras `>= limit` antes de aplicar `(sample % sides) + 1`, garantindo distribuição matemática perfeitamente uniforme para qualquer `sides` (inclusive `d6`, `d10`, `d12`, `d20`, `d100`, que não são potências de 2).
  - Fallback automático para `Math.floor(Math.random() * sides) + 1` caso `globalThis.crypto?.getRandomValues` esteja indisponível.

### C. Deduplicação e ordenação do histórico unificado (`RN-02` / `RF-04`)
- **Padrão adotado — Lista em memória com chave `id` única e `appendRollHistory` idempotente:**
  - Rolagens secretas geram `id` local (`secret-...`); rolagens públicas do Mestre e rolagens oficiais dos jogadores chegam com `UUID` gerado pelo servidor (`DiceRollEvent.id`).
  - Se `LiveSessionPage` receber a rolagem pública tanto no `ack` de `master:roll_dice` (para abrir o overlay imediatamente) quanto no broadcast `session:dice_rolled`, a deduplicação por `id` evita qualquer duplicata na aba `Histórico`.
  - Mantém o teto fixo de `30` registros mais recentes em memória durante a sessão, resetando automaticamente quando `sessionId` muda.

### D. Contrato híbrido reutilizável para a futura aba dos jogadores (`RN-05` / `RF-06`)
- **Padrão adotado — Função pura `resolveDiceRollAction(mode, dice, state)` + props opcionais em `QuickDiceRoller`:**
  - Quando `mode === 'player'` e `requestedDice === dice` e `canRollOfficial === true`: destaca o poliedro correspondente na aba `Mesa` (ex.: borda/selo âmbar `"Pedido"`) e ao clicar chama `onOfficialRoll(dice)` (fluxo servidor com `1d` e modificador `+0`, sem depender de `count`/`modifier` locais).
  - Quando `mode === 'player'` e **não** é um pedido oficial ativo: executa sorteio local no dispositivo com origem `'local'` (`"Você — Local"`), permitindo ao jogador testar qualquer dado (`d4..d100`) livremente sem interferir no servidor nem na trava de turno.
  - Por ser uma função pura testável em `quickDice.ts`, toda a matriz de decisão do modo híbrido pode ser verificada automaticamente mesmo antes de a página `/join/:roomCode` existir.

## 3. Padrões arquiteturais aplicáveis

- **Validação na borda com Zod (`ADR-008`):** todo novo payload WebSocket (`master:roll_dice`) validado via `@rpg-game/shared`.
- **Projeção pública vs. privada (`ADR-005` / `RN-06`):** rolagens `Secreta` nunca saem do navegador do Mestre; apenas `Pública` e rolagens oficiais de jogadores atingem `session:<id>:public`.
- **Separação lógica pura vs. UI:** toda regra de sorteio, formatação, deduplicação de histórico e resolução de modo híbrido vive em `apps/web/src/utils/quickDice.ts` (coberta por testes `node:test` via `tsx`), mantendo `QuickDiceRoller.tsx` enxuto e declarativo.
- **Zero dependências externas novas:** tudo construído com `lucide-react`, SVG inline leve, Tailwind CSS v4, Zod e `node:crypto` já presentes no monorepo (`_reversa_sdd/dependencies.md`).
