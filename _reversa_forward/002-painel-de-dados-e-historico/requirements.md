# Requirements: Campo Próprio de Dados e Histórico em Aba Separada

> Identificador: `002-painel-de-dados-e-historico`
> Data: `2026-12-04`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

🟢 Esta feature entrega um campo próprio dedicado à rolagem de dados de Jogo de Interpretação de Papéis (RPG) — cobrindo os 7 formatos tradicionais (`d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`) com visual poliédrico organizado, ajustes de quantidade e modificador, sobreposição limpa de resultado e histórico unificado da sessão isolado em aba separada. Na visão do Mestre de Campanha, o campo ocupa uma coluna lateral própria durante a Sessão Ao Vivo com alternador de visibilidade (`Secreta` por padrão ou `Pública`) para aproveitar melhor o espaço horizontal da página sem vazar rolagens secretas. Para a visão dos jogadores, esta entrega fornece o componente reutilizável pronto e testado (preparado para operar em modo híbrido dentro da aba própria de dados), deixando a criação da página completa de entrada e controle dos jogadores para uma feature dedicada seguinte.

## 2. Contexto a partir do legado

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/architecture.md#1. Visão` | O sistema executa como processo único servindo o lado do Mestre de Campanha, enquanto a visão pública da mesa e o controle móvel dos jogadores existem hoje apenas como protocolo no servidor, sem interface de cliente. | 🟢 |
| `_reversa_sdd/architecture.md#7. Estado da implementação vs. escopo do PRD` | Confirma que o Painel do Mestre ao vivo está implementado, enquanto a entrada e o controle dos jogadores pelo celular ainda estão pendentes de interface. | 🟢 |
| `_reversa_sdd/domain.md#1. Glossário` | Define os conceitos de Mestre, Sessão Ao Vivo, Participante, Modo de Controle (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`) e Permissões Granulares (`canMove`, `canRollDice`, `requestedDice`). | 🟢 |
| `_reversa_sdd/domain.md#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` | Confirma `RN-06` (isolamento de informações privadas do Mestre) e `RN-07` (validação autoritativa no servidor com sorteio criptográfico seguro para rolagens oficiais de jogadores). | 🟢 |
| `_reversa_sdd/domain.md#3. Regras implícitas descobertas no código (não declaradas em requisitos)` | Registra `IR-12` (`requestedDice` restringe o tipo de dado aceito do jogador, sem limitar repetições no legado). | 🟢 |
| `_reversa_sdd/code-analysis.md#3.1 SessionEngine` | Documenta `handlePlayerRollDice`, que no legado aceita apenas `D4` a `D20`, sorteia no servidor e registra eventos `DICE_ROLL` em `session_events`. | 🟢 |
| `_reversa_sdd/code-analysis.md#5.1 Estrutura` | Confirma que a interface atual não possui rota pública nem telas de jogador (`ACH-10`) e que o Painel Ao Vivo do Mestre concentra mapa, cena dinâmica, turnos, participantes e notas em duas colunas. | 🟢 |
| `_reversa_sdd/inventory.md#10. Testes` | Registra que a camada web do legado não possuía suíte automatizada de testes, reforçando a necessidade de critérios objetivos de verificação. | 🟢 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| 🟢 Mestre de Campanha | Realizar rolagens rápidas de testes, danos e tabelas percentuais (`d100`) durante a narração — escolhendo se cada rolagem é secreta ou pública — sem disputar espaço com o mapa ou os controles de turno e sem poluir a tela com histórico permanente. | Durante uma Sessão Ao Vivo em computador desktop, o Mestre utiliza o campo próprio de dados na coluna lateral direita, define se a rolagem será `Secreta` (padrão) ou `Pública`, toca no ícone do poliedro desejado, lê o resultado em destaque na sobreposição central e alterna para a aba `Histórico` quando deseja consultar tanto suas rolagens quanto as rolagens oficiais feitas pelos jogadores na sessão. |
| 🟢 Jogador (Iniciante ou Experiente — consumidor futuro da aba dedicada) | Rolar dados pelo celular de forma visual, intuitiva e sem distrações durante a partida, cumprindo pedidos oficiais do Mestre pelo servidor e podendo testar rolagens livres localmente fora de pedidos oficiais. | Quando a página dos jogadores for montada na feature dedicada da jornada do jogador, o componente reutilizável entregue nesta feature operará dentro da aba própria de dados com a mesma grade organizada na aba `Mesa`, modo híbrido (oficial no servidor para pedidos do Mestre e local livre fora de pedidos) e consulta separada na aba `Histórico`. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** O campo próprio de dados deve oferecer exclusivamente os 7 formatos padrão de RPG (`d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`), organizados em grade visual de 4 dados na primeira linha (`d4`, `d6`, `d8`, `d10`) e 3 dados na segunda linha (`d12`, `d20`, `d100`), cada qual representado por ícone geométrico do respectivo poliedro e rótulo legível abaixo, seguindo as referências visuais `Dados Organizados` e `Resultado do Dado`. 🟢
   - Origem no legado: `_reversa_sdd/code-analysis.md#3.1 SessionEngine` (complementa os 6 formatos `D4..D20` do servidor adicionando `d100` no campo de dados)
   - Tipo: nova
2. **RN-02:** O histórico de rolagens de dados deve ser unificado para a sessão atual — reunindo as rolagens feitas pelo Mestre e as rolagens oficiais feitas pelos jogadores com identificação clara de quem rolou — mantido em memória durante a sessão e permanecendo oculto da tela principal (`Mesa`), acessível exclusivamente pela aba separada `Histórico`. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#1. Glossário` (Sessão Ao Vivo) e Esclarecimento da sessão `2026-12-04` (Q3)
   - Tipo: nova
3. **RN-03:** O resultado de uma rolagem deve ser apresentado imediatamente sobre a área de dados em um cartão central com escurecimento suave do fundo, exibindo a fórmula rolada (por exemplo, `1d20` ou `2d6+3`), o número total em destaque e o detalhamento das parcelas abaixo, sem animações tridimensionais pesadas, permitindo fechamento em um clique ou pela tecla `Esc`. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#1. Glossário` (Sessão Ao Vivo)
   - Tipo: nova
4. **RN-04:** Na visão do Mestre de Campanha, o campo próprio de dados deve ser exibido em uma coluna lateral dedicada da Sessão Ao Vivo para otimizar o aproveitamento horizontal da tela sem deslocar o cabeçalho nem sobrepor o mapa. Nesta feature `002`, a visão dos jogadores é atendida pela entrega do componente reutilizável pronto e testado para encaixe em aba própria, ficando a construção da página completa de acesso dos jogadores para uma feature dedicada seguinte. 🟢
   - Origem no legado: `_reversa_sdd/architecture.md#1. Visão`, `_reversa_sdd/code-analysis.md#5.1 Estrutura` (`ACH-10`) e Esclarecimento da sessão `2026-12-04` (Q1)
   - Tipo: nova
5. **RN-05:** Na visão dos jogadores, o campo próprio de dados opera em modelo híbrido: quando o Mestre solicita um dado específico (`requestedDice`), a rolagem oficial é executada de forma autoritativa no servidor (respeitando permissões de turno e publicando o resultado para a mesa); fora de pedidos oficiais do Mestre, o jogador pode realizar rolagens livres localmente no próprio dispositivo, sem enviar esses resultados à mesa nem interferir no estado oficial da sessão. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` (`RN-07`) e Esclarecimento da sessão `2026-12-04` (Q2)
   - Tipo: alterada
6. **RN-06:** As rolagens realizadas pelo Mestre de Campanha no campo lateral são privadas por padrão (`Secreta`), visíveis apenas na tela do Mestre sem transmissão aos canais públicos da mesa ou dos jogadores; o Mestre pode alternar explicitamente o modo para `Pública` quando desejar compartilhar o resultado da rolagem com a mesa e os jogadores em tempo real. 🟢
   - Origem no legado: `_reversa_sdd/domain.md#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` (`RN-06`) e Esclarecimento da sessão `2026-12-04` (Q4)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve exibir na aba `Mesa` do campo próprio de dados os 7 formatos (`d4`, `d6`, `d8`, `d10`, `d12`, `d20` e `d100`) em grade 4+3 com ilustração geométrica de cada poliedro, rótulo abaixo do ícone e subtítulo orientador, sem exibir o histórico nessa aba. | Must | Ao abrir o campo de dados, a aba `Mesa` está ativa por padrão, exibe `d4`, `d6`, `d8` e `d10` na primeira linha e `d12`, `d20` e `d100` na segunda linha, e não exibe lista de histórico visível na tela principal. | 🟢 |
| RF-02 | O sistema deve permitir ajustar antes da rolagem a quantidade de dados entre `1` e `20` (padrão inicial `1d`) e o modificador numérico entre `-20` e `+20` (padrão inicial `+0`) por meio de controles diretos de incremento e decremento na base do campo de dados. | Must | O usuário aumenta a quantidade para `3d`, ajusta o modificador para `+2`, toca em `d6` e recebe o total equivalente à soma dos 3 valores sorteados somada a `2`; os botões bloqueiam reduções abaixo de `1d` ou `-20` e aumentos acima de `20d` ou `+20`. | 🟢 |
| RF-03 | O sistema deve sortear cada dado de forma uniforme dentro do intervalo fechado de `1` até o número de faces usando gerador aleatório criptograficamente seguro do navegador (com alternativa padrão caso indisponível) — ou usar o resultado oficial do servidor quando operando em rolagem pública do Mestre ou pedido oficial ao jogador — e abrir imediatamente o cartão central de resultado sobre a área de dados, mostrando fórmula, valor total em destaque e detalhamento das parcelas, fechável por clique ou tecla `Esc`. | Must | Ao tocar em `d20` com `1d` e `+0` no modo local/secreto, o sistema abre o cartão central exibindo `1d20`, um número inteiro entre `1` e `20` em destaque e o detalhamento abaixo em até 50 milissegundos, sem animação tridimensional; clicar fora, no botão fechar ou pressionar `Esc` fecha o cartão imediatamente. | 🟢 |
| RF-04 | O sistema deve disponibilizar a aba separada `Histórico` dentro do campo de dados listando em memória o histórico unificado da sessão atual (rolagens do Mestre marcadas como `Secreta` ou `Pública` e rolagens oficiais feitas pelos jogadores com identificação do autor) em ordem da mais nova para a mais antiga, com fórmula, horário, detalhamento quando houver múltiplos dados ou modificador, resultado total, contador na aba, estado vazio informativo e ação para limpar o histórico local da visualização. | Must | Após o Mestre realizar 2 rolagens (1 secreta e 1 pública) e um jogador concluir 1 rolagem oficial na sessão, a aba `Mesa` não exibe histórico; ao alternar para a aba `Histórico`, os 3 registros aparecem ordenados do mais recente ao mais antigo indicando quem rolou e a visibilidade; clicar em limpar esvazia a lista exibindo o estado vazio. | 🟢 |
| RF-05 | O sistema deve posicionar o campo próprio de dados em uma coluna lateral dedicada na visão do Mestre durante a Sessão Ao Vivo, oferecendo um alternador simples `Secreta` / `Pública` (iniciando sempre em `Secreta`), mantendo a coluna fixa à vista em telas desktop (largura igual ou superior a 1280 pixels), reorganizando-a sem rolagem horizontal em telas intermediárias (a partir de 1024 pixels) e reiniciando o histórico em memória ao trocar de sessão. | Must | Em tela desktop de 1280 pixels ou mais, o Painel Ao Vivo exibe o mapa/cena, os controles de turno/participantes e o campo de dados na coluna lateral direita; rolagens em modo `Secreta` nunca são enviadas ao canal público da sessão, enquanto rolagens em modo `Pública` são transmitidas para a mesa e jogadores em até 300 milissegundos com identificação do Mestre; ao iniciar outra sessão, o histórico inicia vazio e o modo retorna para `Secreta`. | 🟢 |
| RF-06 | O sistema deve entregar o componente do campo próprio de dados de forma reutilizável, desacoplada e coberta por testes automatizados, já preparado para encaixe como aba própria na futura visão dos jogadores (adaptado a telas móveis a partir de 360 pixels de largura) com suporte explícito ao modo híbrido: destaque e disparo de rolagem oficial no servidor quando houver dado solicitado (`requestedDice`) e rolagem local livre fora de pedidos oficiais. | Must | O componente reutilizável aceita configuração para o papel do jogador com suporte a `requestedDice`, dispara callback oficial de servidor exclusivamente para pedidos oficiais e executa sorteio local isolado fora desses pedidos, sem cortar os 4 dados da primeira linha em largura de 360 pixels e com testes automatizados aprovados. | 🟢 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | O sistema deve concluir sorteios locais e exibir o cartão de resultado em até 50 milissegundos (Percentil 95 — P95) e propagar rolagens públicas do Mestre para o estado público da sessão em até 300 milissegundos (P95), sem carregamento de motor gráfico tridimensional (3D) nem degradação perceptível de quadros no mapa bidimensional (2D) ativo. | Diretriz explícita do usuário por leveza e resposta imediata durante a narração, alinhada à meta de latência da sessão em tempo real (`_reversa_sdd/architecture.md#4. Atributos de qualidade`). | 🟢 |
| Qualidade Estatística | O sorteio de cada dado deve garantir distribuição uniforme sem viés de resto de divisão no intervalo de `1` até o número de faces do poliedro selecionado. | Necessário para confiança dos jogadores e do Mestre nos resultados de `d4` a `d100`, especialmente em `d20` e `d100`. | 🟢 |
| Usabilidade e Responsividade | A coluna lateral do Mestre deve operar sem corte ou rolagem horizontal em larguras a partir de 1024 pixels (com 3 colunas simultâneas a partir de 1280 pixels) e o componente reutilizável para a aba dos jogadores deve manter alvos de toque confortáveis em telas móveis a partir de 360 pixels de largura. | Alinhado ao perfil não técnico do Mestre e ao uso em celulares pelos jogadores (`_reversa_sdd/architecture.md#1. Visão`). | 🟢 |
| Acessibilidade | As abas `Mesa` e `Histórico`, o alternador `Secreta`/`Pública`, os botões de cada dado, os controles de quantidade/modificador e o cartão de resultado devem possuir rótulos acessíveis claros, anúncio de resultado atualizado e suporte a fechamento pelo teclado (`Esc`). | Garante navegação previsível tanto por toque em celular quanto por teclado/mouse no computador do Mestre. | 🟡 |
| Segurança e Privacidade | Rolagens do Mestre em modo `Secreta` jamais podem ser transmitidas para o servidor ou canais públicos da mesa e dos jogadores (`RN-06`); rolagens públicas do Mestre exigem papel autenticado de Mestre no canal em tempo real, e rolagens oficiais solicitadas a jogadores permanecem validadas autoritativamente no servidor (`RN-07`). | Derivado de `_reversa_sdd/domain.md#2. Regras de negócio declaradas (RN-01…RN-08) × realidade do código` e Esclarecimentos Q2 e Q4 (`2026-12-04`). | 🟢 |
| Observabilidade | O histórico unificado em memória da sessão deve reter até 30 rolagens recentes com registro de autor, visibilidade e horário local (horas, minutos e segundos), descartando automaticamente as mais antigas acima desse teto; rolagens públicas do Mestre devem gerar evento auditável na sessão. | Limite concreto para evitar crescimento ilimitado de memória em sessões longas e manter trilha consistente de eventos públicos. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Exibição inicial limpa da aba Mesa sem histórico na tela principal (RF-01)
  Dado que o Mestre de Campanha abre uma Sessão Ao Vivo
  Quando visualiza o campo próprio de dados na coluna lateral direita
  Então a aba "Mesa" está selecionada por padrão exibindo d4, d6, d8 e d10 na primeira linha e d12, d20 e d100 na segunda linha com seus ícones geométricos
  E o alternador de visibilidade inicia em "Secreta"
  E os controles inferiores iniciam em "1d" e "+0"
  E nenhuma lista de histórico aparece visível na aba "Mesa"

Cenário: Rolagem simples secreta do Mestre com sobreposição e sigilo garantido (RF-03, RF-05)
  Dado que o campo próprio de dados do Mestre está na aba "Mesa" em modo "Secreta" com "1d" e "+0"
  Quando o Mestre toca no dado "d20"
  Então o sistema sorteia um número inteiro entre 1 e 20 em até 50 milissegundos sem animação tridimensional
  E exibe o cartão central de resultado sobre a área dos dados contendo "1d20", o número sorteado em destaque e o detalhamento abaixo
  E nenhum evento com esse resultado é enviado para os canais públicos da mesa ou dos jogadores
  E ao clicar fora do cartão ou pressionar a tecla "Esc", o cartão fecha imediatamente retornando à grade de dados

Cenário: Rolagem pública do Mestre compartilhada com a mesa em tempo real (RF-05)
  Dado que o Mestre altera o alternador do campo lateral de "Secreta" para "Pública" com "2d" e "+3"
  Quando o Mestre toca no dado "d6"
  Então o resultado é publicado na sessão em tempo real em até 300 milissegundos identificado como rolagem do Mestre
  E o cartão central de resultado exibe "2d6+3", o total calculado e o detalhamento das parcelas

Cenário: Bloqueio de envio de rolagem pública do Mestre por cliente sem papel de Mestre (RF-05 - negativo)
  Dado um cliente conectado à sessão sem papel de Mestre
  Quando tenta emitir um comando de rolagem pública do Mestre
  Então o servidor rejeita o comando com erro de permissão negada sem publicar resultado nem alterar o estado da sessão

Cenário: Rolagem com múltiplos dados e modificador respeitando limites numéricos (RF-02)
  Dado que o campo próprio de dados está aberto na aba "Mesa"
  Quando o usuário incrementa a quantidade para "3d", ajusta o modificador para "+2" e toca no dado "d6"
  Então o cartão de resultado exibe a fórmula "3d6+2", a soma dos 3 valores sorteados acrescida de 2 e o detalhamento individual das 3 parcelas com "(+2)"

Cenário: Bloqueio dos limites mínimo e máximo de quantidade e modificador (RF-02 - negativo)
  Dado que o campo próprio de dados está com quantidade "1d" e modificador "-20"
  Quando o usuário tenta acionar novamente os botões de decremento de quantidade ou de modificador
  Então os controles permanecem desabilitados mantendo os valores em "1d" e "-20" sem produzir fórmulas inválidas

Cenário: Consulta e limpeza do histórico unificado da sessão em aba separada (RF-04)
  Dado que durante a sessão o Mestre realizou 1 rolagem secreta ("1d100") e 1 rolagem pública ("1d20") e o personagem "Lyra" concluiu 1 rolagem oficial ("1d20")
  Quando o Mestre alterna para a aba "Histórico"
  Então o sistema oculta a grade de dados e exibe as 3 rolagens em ordem da mais recente para a mais antiga identificando o autor ("Mestre — Secreta", "Mestre — Pública" e "Lyra"), fórmula, horário e resultado total
  E ao acionar "Limpar", todas as entradas são removidas da visualização atual e o sistema exibe o estado vazio informativo

Cenário: Limite máximo de 30 entradas no histórico unificado da sessão (RF-04 - negativo / borda)
  Dado que já existem 30 rolagens registradas na aba "Histórico" da sessão atual
  Quando ocorre uma 31ª rolagem (do Mestre ou oficial de um jogador)
  Então a nova rolagem aparece no topo da aba "Histórico" e a entrada mais antiga é descartada mantendo exatamente 30 registros

Cenário: Fallback seguro quando o gerador criptográfico do navegador está indisponível (RF-03 - negativo)
  Dado um ambiente de navegador sem acesso ao gerador aleatório criptográfico
  Quando o usuário toca no dado "d100" em modo local
  Então o sistema recorre automaticamente à geração aleatória padrão retornando um inteiro válido entre 1 e 100 sem apresentar erro nem travar a interface

Cenário: Modo híbrido do componente reutilizável preparado para a aba dos jogadores (RF-06)
  Dado o componente de campo de dados configurado para a visão do jogador em largura de 360 pixels com pedido oficial ativo "d20"
  Quando o jogador toca no dado destacado "d20"
  Então o componente aciona o fluxo de rolagem oficial no servidor em vez de sortear localmente
  E quando não houver pedido oficial ativo, tocar em qualquer dado (incluindo "d100") executa sorteio local apenas para o dispositivo do jogador sem enviar evento à mesa
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Entrega a organização visual em grade 4+3 com os 7 poliedros solicitados (`d4..d100`) e mantém a tela principal limpa sem histórico. |
| RF-02 | Must | Permite rolagens compostas (`Nd ± M`) conforme as referências visuais fornecidas pelo usuário. |
| RF-03 | Must | Garante sorteio uniforme, resposta imediata sem animação 3D pesada e exibição clara do resultado em sobreposição. |
| RF-04 | Must | Entrega o histórico unificado da sessão (Mestre + rolagens oficiais dos jogadores) isolado em aba separada, oculto da tela principal. |
| RF-05 | Must | Posiciona o campo de dados na lateral da visão do Mestre com alternador `Secreta`/`Pública`, liberando o cabeçalho e aproveitando melhor o espaço da página. |
| RF-06 | Must | Garante que o componente entregue já seja reutilizável, responsivo para 360 pixels e pronto para o modo híbrido na aba própria dos jogadores da próxima feature. |
| Tela completa dos jogadores (`/join/:roomCode` com entrada, mapa/D-pad e ficha) | Won't (nesta feature — reservada para feature dedicada da jornada do jogador) | Conforme decisão Q1 (`1b`) da sessão `2026-12-04`, esta entrega prepara o componente reutilizável para a aba dos jogadores sem misturar o escopo completo da tela `/join/:roomCode`. |
| RNF de Desempenho, Qualidade Estatística e Segurança/Privacidade | Must | Sorteio sem viés, resposta instantânea, sigilo das rolagens secretas do Mestre e preservação da autoridade do servidor são obrigatórios desde esta entrega. |
| RNF de Acessibilidade e Observabilidade | Should | Melhora usabilidade por teclado/leitor de tela e mantém consumo de memória previsível com limite de 30 itens e auditoria das rolagens públicas. |

## 9. Esclarecimentos

### Sessão 2026-12-04

- **Q:** Como a tela web dos jogadores (`/join/:roomCode`) ainda não existe no código atual, qual escopo você quer para a visão dos jogadores dentro desta feature `002`?
  **R:** Opção b — Entregar a lateral do Mestre + o componente reutilizável pronto e testado, deixando a criação da tela `/join/:roomCode` para uma feature dedicada seguinte.
- **Q:** Na aba própria de dados dos jogadores, como devem funcionar as rolagens em relação às travas de turno e pedidos de dado do Mestre (`canRollDice` / `requestedDice`)?
  **R:** Opção b — Híbrido: quando o Mestre pede um dado (`requestedDice`), o sorteio oficial acontece no servidor e aparece na mesa; fora de pedidos oficiais, o jogador pode rolar localmente apenas para si.
- **Q:** O que deve aparecer na aba separada `Histórico` e como ela deve persistir os registros?
  **R:** Opção c — Histórico unificado da sessão (rolagens do Mestre + rolagens oficiais dos jogadores com indicação de quem rolou), mantido em memória durante a sessão.
- **Q:** Quando o Mestre rola um dado no campo lateral da Sessão Ao Vivo, esse resultado deve ser privado ou visível para a mesa/jogadores?
  **R:** Opção b — Privado por padrão, com um alternador simples ("Secreta / Pública") para o Mestre escolher quando compartilhar na mesa.

## 10. Lacunas

> Nenhuma lacuna em aberto para a feature `002-painel-de-dados-e-historico`. Todas as 3 lacunas iniciais e a diretriz de visibilidade do Mestre foram resolvidas na sessão de esclarecimentos de `2026-12-04`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-04 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-04 | Esclarecimentos integrados por `/reversa-clarify` (4 respostas incorporadas; 3 lacunas resolvidas) | reversa |
