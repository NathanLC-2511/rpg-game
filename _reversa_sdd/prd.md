# PRD: RPG Game

> Selo 🟡 PLANEJADO. Documento gerado a partir de ideation + personas.

**Versão:** 1.0
**Data:** 2026-12-03T23:02:17-03:00
**Autor:** reversa-drafter
**Status:** rascunho

---

## 1. Problema

🟡 Mestres de RPG com tempo limitado no dia a dia enfrentam dificuldade para criar cenários, mecânicas e histórias de forma rápida, eficiente e coesa — sem deixar brechas que quebrem a campanha ou permitam que etapas cruciais da narrativa sejam puladas. Ao mesmo tempo, jogadores (especialmente iniciantes acostumados com jogos digitais) vivenciam o RPG de mesa tradicional como algo excessivamente abstrato e difícil de acompanhar em termos de regras, ações possíveis e andamento dos turnos, enquanto o mestre não dispõe de tempo na sessão para longas explicações.

### Quem sente
🟡 **Mestre de Campanha:** sente o problema durante a preparação da campanha (nas poucas noites livres após o trabalho) e durante a condução da sessão ao precisar adaptar cenários e explicar o funcionamento do jogo a novatos.
🟡 **Jogador Iniciante:** sente o problema durante a sessão na roda de amigos ao tentar compreender mecânicas, o que pode fazer e quando é a sua vez de agir.
🟡 **Jogador Experiente e Improvisador:** sente o problema durante a sessão quando o ritmo trava por explicações básicas ou quando ações improvisadas não conseguem ser refletidas rapidamente no cenário e no roteiro sem quebrar a campanha.

---

## 2. Personas-alvo

🟡 Referência completa em [`personas.md`](./personas.md). Resumo:

- **Mestre de Campanha**: 🟡 Mestre que cria, roteiriza e conduz a campanha (intermediário em narrar RPG/criatividade, iniciante em computador/web). Dor principal: dificuldade para criar cenários, mecânicas e histórias rapidamente e sem brechas que quebrem a campanha.
- **Jogador Iniciante**: 🟡 Jogador sem experiência em RPG de mesa, porém intermediário/avançado em jogos digitais. Dor principal: experiência abstrata e pouco interativa, gerando confusão sobre o que fazer e quando é seu turno.
- **Jogador Experiente e Improvisador**: 🟡 Jogador intermediário/avançado em RPG de mesa e avançado em jogos digitais, habituado a improvisar. Dor principal: risco de a improvisação gerar brechas/quebrar o ritmo da campanha ou de a mesa desacelerar com explicações para novatos.

---

## 3. Métricas de sucesso

🟡 Métricas derivadas de `ideation.md`, com prazo de avaliação de 3 meses:

| Métrica | Unidade | Alvo | Prazo |
|---|---|---|---|
| 🟡 Grupos de jogadores ativos na plataforma | 🟡 grupos ativos | 🟡 1 a 2 grupos | 🟡 3 meses |
| 🟡 Frequência de sessões de RPG realizadas | 🟡 sessões por mês (unidade sugerida — validar) | 🟡 [INDEFINIDO, validar com usuário] (aumento percebido) | 🟡 3 meses |
| 🟡 Interesse/adesão de novas pessoas nas mesas | 🟡 novos jogadores (unidade sugerida — validar) | 🟡 [INDEFINIDO, validar com usuário] (aumento percebido) | 🟡 3 meses |

---

## 4. Escopo (in)

🟡 Funcionalidades derivadas do brief original, `ideation.md` e das jornadas confirmadas em `personas.md`:

- 🟡 **Gestão de múltiplas campanhas:** criação de múltiplas campanhas independentes (definindo tema e regras básicas), com salvamento de progresso e retomada em sessões futuras.
- 🟡 **Assistente de IA para roteiros e cenários:** apoio de IA para gerar mapas/cenários 2D em pixel art, roteiros, mecânicas e possibilidades/ramificações de história mais abrangentes, preservando contexto de lore/mecânicas e reduzindo brechas que quebrem a campanha.
- 🟡 **Tela principal compartilhada (Mesa 2D em pixel art):** visualização em tempo real do cenário 2D em pixel art, movimentação do grupo e atualização dinâmica de cenários pelo mestre conforme a narrativa avança.
- 🟡 **Sessão em tempo real com entrada via celular:** abertura de sessão pelo mestre na tela compartilhada e entrada rápida dos jogadores pelo navegador do celular via link ou código da mesa.
- 🟡 **Seleção e criação guiada de personagem:** fluxo visual e intuitivo no celular para que jogadores (especialmente iniciantes) escolham ou montem seu personagem sem fricção.
- 🟡 **Controle de turnos e travamento pelo mestre:** capacidade de o mestre travar e liberar turnos, movimentação e controles/ações dos jogadores nos momentos certos da narração, exibindo sinal visual claro no celular de cada jogador e evitando que etapas cruciais da história sejam puladas.
- 🟡 **Controles individuais no celular (movimentação e dados):** movimentação do personagem quando liberada pelo mestre e rolagem de dados diretamente pelo celular; a declaração da ação narrativa permanece falada ao mestre, com o resultado refletido em tempo real na tela compartilhada.
- 🟡 **Usabilidade acessível para mestre não-técnico:** interface de criação e condução pensada para usuário com nível iniciante em computador/web.

---

## 5. Não-objetivos (out)

🟡 Itens que ficam fora do escopo conforme a dinâmica definida nas jornadas e limites informados:

- 🟡 **Execução automatizada de ações narrativas via menu no celular:** conforme confirmado na jornada do Jogador Iniciante, o jogador comunica verbalmente ao mestre a ação desejada (o celular atua na movimentação, visualização/sinal de turno e rolagem de dados).
- 🟡 **Lista formal adicional de exclusões da v1:** `🟡 [INDEFINIDO, validar com usuário]` — o usuário optou por não fixar outros não-objetivos explícitos neste momento.

---

## 6. Restrições

🟡 Restrições conhecidas a partir do brief e das perguntas de cobertura:

| Tipo | Descrição |
|---|---|
| 🟡 Técnica | 🟡 Aplicação web com visualização 2D em pixel art em tempo real, suportando tela compartilhada (mesa) e controles individuais no navegador de celulares. Stack, linguagem, banco de dados, infraestrutura e provedor de IA deixados em aberto: `🟡 [INDEFINIDO, validar com usuário]`. |
| 🟡 Prazo | 🟡 `[INDEFINIDO, validar com usuário]` |
| 🟡 Compliance | 🟡 `[INDEFINIDO, validar com usuário]` |
| 🟡 Orçamento | 🟡 `[INDEFINIDO, validar com usuário]` |

---

## 7. Dependências externas

🟡 Serviços e integrações implicados pelo escopo (fornecedores específicos ainda em aberto):

- 🟡 **Serviço/API de Inteligência Artificial:** necessário para auxiliar o mestre na geração de roteiros, ramificações de história, mecânicas e/ou mapas/cenários — provedor e modelo específicos `🟡 [INDEFINIDO, validar com usuário]`.
- 🟡 **Comunicação em tempo real (WebSocket / Realtime):** necessária para sincronização instantânea entre a tela principal compartilhada, o painel do mestre e os celulares dos jogadores — stack/serviço `🟡 [INDEFINIDO, validar com usuário]`.
- 🟡 **Acervo/geração de assets 2D em pixel art:** sprites de personagens, tiles e elementos de cenário dinâmico — origem/biblioteca `🟡 [INDEFINIDO, validar com usuário]`.

---

## 8. Riscos

🟡 Riscos derivados das premissas perigosas de `ideation.md`, dos perfis/jornadas de `personas.md` e das indefinições técnicas:

| Risco | Impacto | Probabilidade | Mitigação proposta |
|---|---|---|---|
| 🟡 Resultado final da implementação ficar distante da visão original da ideia | 🟡 Alto | 🟡 Média | 🟡 Validar protótipos visuais e fluxos-chave (mesa + celular + trava de turno) em ciclos curtos antes de expandir recursos. |
| 🟡 IA perder contexto de lore e mecânicas durante a criação e evolução da campanha | 🟡 Alto | 🟡 Alta | 🟡 Manter estado estruturado da campanha (resumo de lore, regras, etapas concluídas e personagens) injetado de forma consistente em cada chamada de IA. |
| 🟡 Jogadores (especialmente improvisadores) pularem etapas cruciais da história e quebrarem a campanha | 🟡 Alto | 🟡 Média | 🟡 Implementar travas explícitas de turno/movimentação controladas pelo mestre e marcos obrigatórios de progressão no roteiro assistido. |
| 🟡 Complexidade da interface afastar o mestre (nível iniciante em computador/web) | 🟡 Alto | 🟡 Média | 🟡 Priorizar fluxos guiados, poucos controles por tela e automações assistidas na criação de campanha e troca de cenários. |
| 🟡 Falhas de sincronização ou desconexão de celulares durante a sessão em tempo real | 🟡 Médio | 🟡 Média | 🟡 Garantir reconexão automática à sala pelo mesmo link/código preservando o estado do personagem e do turno atual. |
| 🟡 Custos ou limites inesperados com chamadas de API de IA (orçamento indefinido) | 🟡 Médio | 🟡 Média | 🟡 Definir limites de uso, cache de roteiros/mapas gerados e escolher provedor compatível com o orçamento antes da implementação. |

---

## 9. Critérios de aceite (alto nível)

🟡 Um critério de aceite por persona confirmada em `personas.md`:

- 🟡 **Mestre de Campanha:** **Dado** um mestre com uma campanha criada e cenários/roteiros preparados com auxílio da IA, **Quando** ele abre uma sessão na tela compartilhada, altera o cenário durante a narração e trava ou libera turnos/controles dos jogadores, **Então** a tela da mesa e os celulares dos jogadores refletem imediatamente a mudança de cenário e o estado de bloqueio/liberação, preservando o progresso da campanha ao salvar.
- 🟡 **Jogador Iniciante:** **Dado** um jogador sem experiência em RPG acessando a sessão pelo celular via link ou código, **Quando** ele seleciona/monta seu personagem de forma guiada, acompanha a mesa compartilhada, aguarda o sinal visual de liberação do seu turno, comunica sua ação ao mestre e rola os dados pelo celular, **Então** o resultado da rolagem e o efeito na cena aparecem em tempo real na tela compartilhada de forma clara e compreensível.
- 🟡 **Jogador Experiente e Improvisador:** **Dado** um jogador experiente conectado à sessão pelo celular em seu turno liberado, **Quando** ele movimenta seu personagem pelo cenário 2D, propõe uma ação improvisada ao mestre e rola os dados solicitados, **Então** o mestre consegue manter o controle do ritmo da narrativa (travando/liberando ações e atualizando o cenário dinamicamente) sem que etapas cruciais da história sejam puladas ou que o jogo quebre.

---

## Pendências de cobertura

🟡 Itens marcados como `[INDEFINIDO, validar com usuário]` que merecem decisão antes ou durante o detalhamento técnico:

1. 🟡 **Alternativas existentes (de `ideation.md`):** benchmark opcional caso o usuário deseje referências de mecânicas ou UX.
2. 🟡 **Métricas secundárias (Seção 3):** definir alvo numérico para frequência de sessões e novos jogadores, se desejado.
3. 🟡 **Não-objetivos adicionais da v1 (Seção 5):** confirmar eventuais cortes explícitos para manter o MVP enxuto.
4. 🟡 **Restrições de stack, infraestrutura, prazo, compliance e orçamento (Seção 6):** definir escolhas técnicas (incluindo provedor de IA e realtime) e limites de prazo/custo antes da fase de planejamento técnico/implementação.
5. 🟡 **Dependências externas específicas (Seção 7):** selecionar provedor de IA, tecnologia de realtime e fonte dos assets pixel art.

---

Gerado por reversa-drafter em 2026-12-03T23:02:17-03:00
Fontes: ideation.md, personas.md
