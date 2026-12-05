# Onboarding: Testando o Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Público: humano executando e validando a feature pela primeira vez

## 1. Pré-requisitos

- **Node.js** `>= 24.0.0` e **npm** `>= 10`.
- Navegador desktop moderno em largura `>= 1280px` (para validar o layout em 3 colunas com o campo lateral de dados) e ferramenta de inspeção responsiva (para validar `1024px` e `360px`).

## 2. Inicialização

1. Na raiz do projeto, execute build e testes automatizados para confirmar que tudo está íntegro:
   ```bash
   npm run typecheck && npm run build && npm test && npx tsx --test apps/web/tests/quick-dice.test.ts
   ```
2. Suba o ambiente de desenvolvimento (ou `npm start` após o build):
   ```bash
   npm run dev
   ```
3. Acesse `http://localhost:5173` (em dev) ou `http://localhost:3000` (em produção), abra uma campanha existente (ou crie uma) e clique em **"Iniciar Sessão Ao Vivo"**.

## 3. Roteiro passo a passo de validação

### Passo 1 — Verificar layout lateral limpo e ausência de histórico na aba `Mesa` (`RF-01`, `RF-05`)
1. Com a janela do navegador em largura `>= 1280px`, observe a coluna lateral direita da **Sessão Ao Vivo**.
2. **Resultado esperado:**
   - O campo **"Rolador de Dados"** aparece na lateral direita (sem faixa de dados no cabeçalho superior) e sem gerar rolagem horizontal na página.
   - A aba **`Mesa`** inicia selecionada, exibindo `d4`, `d6`, `d8` e `d10` na primeira linha e `d12`, `d20` e `d100` na segunda linha com ícones geométricos dos poliedros.
   - O alternador de visibilidade inicia em **`Secreta`**.
   - Os controles na base iniciam em **`1d`** e **`+0`**.
   - Nenhum histórico aparece visível na aba `Mesa`.

### Passo 2 — Testar rolagem secreta do Mestre e sobreposição de resultado (`RF-02`, `RF-03`, `RF-05`)
1. Mantendo o alternador em **`Secreta`**, clique em **`d20`**.
2. **Resultado esperado:**
   - Um cartão central aparece instantaneamente sobre a área de dados exibindo `1d20`, o número sorteado (entre `1` e `20`) em destaque e o detalhamento abaixo, sem animação 3D pesada.
   - O badge público de última rolagem na lista de jogadores (`lastDiceRoll`) **não** muda e nenhum evento `DICE_ROLL` é adicionado aos eventos públicos da sessão.
3. Clique fora do cartão (ou pressione `Esc`) para fechar o resultado.
4. Ajuste os controles inferiores para **`3d`** e **`+2`** e clique em **`d6`**. Confirme que o cartão exibe `3d6+2`, o total correto e as 3 parcelas com `(+2)`.
5. Tente diminuir a quantidade abaixo de `1d` ou o modificador abaixo de `-20` e confirme que os botões ficam desabilitados nos limites.

### Passo 3 — Testar rolagem pública do Mestre (`RF-05`)
1. Alterne o seletor de visibilidade de **`Secreta`** para **`Pública`**.
2. Ajuste para **`1d`** e **`+0`** (ou teste também `d100` com modificador) e clique em **`d100`**.
3. **Resultado esperado:**
   - O resultado é sorteado no servidor e exibido imediatamente no cartão central.
   - O indicador público de última rolagem (`lastDiceRoll`) no topo da lista de jogadores e o log **"Eventos Recentes da Sessão"** (`DICE_ROLL`) são atualizados em tempo real.

### Passo 4 — Validar a aba separada `Histórico` unificada (`RF-04`)
1. Clique na aba **`Histórico`** no campo de dados.
2. **Resultado esperado:**
   - A grade de dados dá lugar à lista das rolagens realizadas, ordenadas da mais recente para a mais antiga, com fórmula, horário, resultado total e indicação explícita de quem rolou e da visibilidade (`Mestre · Secreta`, `Mestre · Pública`, e nome do personagem caso um jogador role oficialmente na sessão).
   - Nenhuma rolagem pública aparece duplicada.
3. Clique em **"Limpar"** e confirme que a lista zera exibindo o estado vazio.
4. Volte à aba **`Mesa`** e confirme que a tela principal permanece limpa.

### Passo 5 — Responsividade e reinício entre sessões (`RF-05`, `RF-06`)
1. Reduza a largura da janela para `1024px` e confirme que o campo de dados se reorganiza abaixo sem quebrar ou gerar barra horizontal.
2. Encerre a sessão e abra uma nova sessão: confirme que o histórico inicia vazio e o alternador retorna para **`Secreta`**.

## 4. Testes automatizados

```bash
npm test
npx tsx --test apps/web/tests/quick-dice.test.ts
```

Confirme 100% de aprovação nas suítes do servidor (incluindo `master:roll_dice`, rejeição `FORBIDDEN` por não-Mestre, `SESSION_CLOSED` em sessão encerrada e broadcast `session:dice_rolled`) e nos testes unitários da camada web (sorteio uniforme, fallback `Math.random()`, deduplicação do histórico unificado e modo híbrido do jogador).
