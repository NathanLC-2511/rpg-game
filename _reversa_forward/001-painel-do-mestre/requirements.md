# Requirements: Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Pasta da extração reversa: `_reversa_sdd/`
> Confidência: 🟢 CONFIRMADO, 🟡 INFERIDO, 🔴 LACUNA / DÚVIDA

## 1. Resumo executivo

🟡 Esta feature entrega a base operacional da área do Mestre de Campanha no sistema web de Jogo de Interpretação de Papéis (RPG) 2D em pixel art: criação, salvamento e retomada de múltiplas campanhas com marcos obrigatórios de história e memória narrativa estruturada, criação/edição híbrida de cenários 2D (grade de peças pixel art pré-definidas ou imagem de fundo personalizada), e o painel ao vivo para abrir sessões, alterar cenários dinamicamente e travar ou liberar turnos e controles dos jogadores durante a narração. O Assistente de Inteligência Artificial (IA) fica reservado para a feature `002`, consumindo a estrutura de contexto e memória já preparada nesta entrega.

## 2. Contexto a partir do legado

🟡 Projeto greenfield ancorado nos artefatos gerados pelo fluxo `/reversa-new` em `_reversa_sdd/` (todos os itens herdam confidência 🟡 PLANEJADO):

| Fonte | Trecho relevante | Confidência |
|-------|------------------|-------------|
| `_reversa_sdd/ideation.md#Problema` | Mestre enfrenta dificuldade para criar cenários, mecânicas e histórias com rapidez e sem brechas que quebrem a campanha. | 🟡 |
| `_reversa_sdd/personas.md#Persona 1: Mestre de Campanha` | Mestre trabalha o dia todo, tem nível intermediário em narrar RPG e iniciante em computador/web; jornada de 6 passos cobrindo criação, abertura de mesa, troca de cenário, trava de turnos e salvamento. | 🟡 |
| `_reversa_sdd/prd.md#4. Escopo (in)` | Define gestão de múltiplas campanhas, cenários dinâmicos 2D, abertura de sessão em tempo real com código/link e controle de travamento/liberação de turnos pelo mestre. | 🟡 |
| `_reversa_sdd/sdd/campaign-character-management.md#6. Requisitos Funcionais` | Especifica criação/salvamento/retomada de campanhas, marcos cruciais de progressão e exposição do contexto estruturado da campanha. | 🟡 |
| `_reversa_sdd/sdd/ai-story-scenario-assistant.md#9. Modelo de Dados` | Define a estrutura de memória narrativa consolidada (`CampaignMemory`) e `Scenario2D`, cuja base persistida já nasce preparada nesta feature para o Assistente de IA na feature `002`. | 🟡 |
| `_reversa_sdd/sdd/realtime-session-turn-control.md#6. Requisitos Funcionais` | Especifica abertura de sessão com código de 6 caracteres, máquina de estados (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`), permissões granulares por jogador e encerramento com salvamento de snapshot. | 🟡 |

## 3. Personas e cenários de uso

| Persona | Objetivo | Cenário-chave |
|---------|----------|---------------|
| 🟡 Mestre de Campanha (usuário primário) | Criar, organizar e conduzir campanhas acessíveis para novatos e veteranos nas noites livres após o trabalho. | O mestre acessa o sistema localmente, cria uma campanha em etapas guiadas, prepara cenários 2D em grade ou com imagem de fundo personalizada, abre a sessão ao vivo, alterna cenários dinamicamente e trava/libera turnos durante a narração. |
| 🟡 Jogador Iniciante (beneficiário indireto) | Entender com clareza quando pode agir e acompanhar a história sem confusão de regras. | O jogador recebe imediatamente o reflexo das travas de narração, liberações de turno e pedidos de rolagem de dados comandados pelo mestre. |
| 🟡 Jogador Experiente e Improvisador (beneficiário indireto) | Improvisar ações criativas mantendo a nostalgia e o ritmo da mesa sem quebrar a campanha. | O mestre mantém o ritmo da sessão alterando cenários dinamicamente, acompanhando marcos obrigatórios e controlando liberações de turno sem deixar etapas cruciais serem puladas. |

## 4. Regras de negócio novas ou alteradas

1. **RN-01:** O sistema deve isolar completamente os dados (marcos, cenas, cenários, memória narrativa e personagens) de cada campanha criada pelo mestre. 🟡
   - Origem no legado: `_reversa_sdd/sdd/campaign-character-management.md#6.1 Requisitos Principais` (projeto greenfield)
   - Tipo: nova
2. **RN-02:** O sistema deve permitir que toda campanha possua uma lista ordenada de marcos obrigatórios de progressão para sinalizar etapas cruciais que não devem ser puladas durante a narrativa. 🟡
   - Origem no legado: `_reversa_sdd/ideation.md#Premissas a validar`
   - Tipo: nova
3. **RN-03:** O sistema deve persistir um resumo estruturado de contexto e memória narrativa da campanha (tema, regras básicas, lore resumido, personagens ativos e status dos marcos) pronto para ser consumido pelo Assistente de IA na feature `002`. 🟡
   - Origem no legado: `_reversa_sdd/sdd/ai-story-scenario-assistant.md#9. Modelo de Dados`
   - Tipo: nova
4. **RN-04:** O sistema deve operar em modo de acesso livre local para o mestre na v1, mantendo o campo de identificador de proprietário (`owner_id`) e a separação de papéis estruturados para habilitar autenticação por e-mail e senha sem quebra de dados em versão futura. 🟡
   - Origem no legado: Esclarecimento da sessão `2026-12-03` (Q2)
   - Tipo: nova
5. **RN-05:** O sistema deve iniciar toda sessão ao vivo no modo travado de narração (`LOCKED_NARRATION`), bloqueando movimentação e rolagem de dados até liberação explícita do mestre, e retornar automaticamente a esse modo caso a conexão do mestre caia por mais de 10 segundos. 🟡
   - Origem no legado: `_reversa_sdd/sdd/realtime-session-turn-control.md#15. Decisões Tomadas (Decision Log)`
   - Tipo: nova
6. **RN-06:** O sistema deve impedir que notas privadas do mestre, ramificações futuras e marcos ocultos sejam expostos na visão pública da mesa ou nos celulares dos jogadores. 🟡
   - Origem no legado: `_reversa_sdd/sdd/shared-tabletop-2d.md#6.1 Requisitos Principais`
   - Tipo: nova
7. **RN-07:** O sistema deve processar validações de permissão de turno e rolagem de dados de forma autoritativa no servidor, garantindo precedência das alterações do mestre em caso de conflito simultâneo. 🟡
   - Origem no legado: `_reversa_sdd/sdd/realtime-session-turn-control.md#6.1 Requisitos Principais`
   - Tipo: nova
8. **RN-08:** O sistema deve suportar cenários 2D em formato híbrido: mapas em grade compostos por peças visuais pixel art pré-definidas e mapas com imagem de fundo personalizada enviada pelo mestre com grade lógica sobreposta para posicionamento e colisão. 🟡
   - Origem no legado: Esclarecimento da sessão `2026-12-03` (Q3)
   - Tipo: nova

## 5. Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de aceite | Confidência |
|----|-----------|------------|--------------------|-------------|
| RF-01 | O sistema deve permitir que o mestre crie, liste, edite e arquive múltiplas campanhas independentes informando título (3 a 100 caracteres), tema narrativo, resumo inicial e regras básicas, em etapas guiadas com no máximo 3 campos obrigatórios por passo, com acesso local imediato preparado para autenticação futura por e-mail e senha. | Must | O mestre cria duas campanhas distintas sem bloqueio de login local, visualiza ambas isoladas na lista ativa com vínculo a um identificador de proprietário padrão e consegue arquivar uma sem apagar seus dados históricos. | 🟡 |
| RF-02 | O sistema deve permitir que o mestre cadastre, reordene e marque como concluídos os marcos obrigatórios de progressão de cada campanha. | Must | O mestre adiciona 3 marcos, reordena a sequência, marca o primeiro como concluído e confirma que o status persiste após recarregar a campanha. | 🟡 |
| RF-03 | O sistema deve permitir que o mestre salve um retrato completo do progresso da campanha (cenário ativo, marcos, personagens vinculados e notas) e retome a campanha do ponto salvo em sessões futuras. | Must | O mestre salva o estado da campanha, fecha o navegador, reabre a campanha posteriormente e encontra 100% dos dados idênticos ao último salvamento. | 🟡 |
| RF-04 | O sistema deve permitir que o mestre crie, edite e gerencie cenários 2D híbridos da campanha escolhendo entre mapa em grade com peças pixel art pré-definidas ou upload de imagem de fundo personalizada (formatos de imagem web padrão, até 5 megabytes) com grade configurável de posicionamento e obstáculos. | Must | O mestre cria um cenário em grade usando peças pré-definidas e outro subindo uma imagem de fundo personalizada com marcação de obstáculos e pontos iniciais, salvando ambos na campanha. | 🟡 |
| RF-05 | O sistema deve manter e exibir ao mestre uma memória narrativa consolidada e notas privadas da campanha ("Bíblia da Campanha"), editáveis manualmente e expostas em contrato estruturado pronto para consumo pelo Assistente de IA na feature `002`. | Should | O mestre edita o resumo de lore e notas privadas da campanha, salva e confirma que o payload de contexto da campanha retorna tema, regras, memória, marcos e personagens atualizados em até 300 milissegundos. | 🟡 |
| RF-06 | O sistema deve permitir que o mestre abra uma sessão ao vivo a partir de uma campanha salva, gerando um código alfanumérico único de 6 caracteres e um link de convite para entrada dos jogadores (acessível na rede local e pronto para hospedagem web), além de encerrar a sessão salvando o progresso atualizado. | Must | O mestre inicia uma sessão em modo travado, visualiza o código único de 6 caracteres, link copiável e lista de participantes conectados, e ao encerrar a sessão confirma o salvamento do progresso na campanha. | 🟡 |
| RF-07 | O sistema deve permitir que o mestre controle turnos e permissões ao vivo alternando entre narração travada (`LOCKED_NARRATION`), turno individual (`PLAYER_TURN`) e exploração livre (`FREE_EXPLORATION`), podendo liberar separadamente movimentação ou solicitar rolagem de um tipo específico de dado (D4, D6, D8, D10, D12, D20) para um jogador. | Must | O mestre trava toda a mesa em um clique, depois libera turno individual com pedido de dado de 20 lados (D20) para um jogador específico, e o estado sincroniza com a sessão rejeitando ações de jogadores não autorizados. | 🟡 |
| RF-08 | O sistema deve permitir que o mestre troque o cenário 2D ativo e aplique alterações dinâmicas na cena durante a narração (como revelar ou ocultar elementos, alternar atmosfera/iluminação de cena e reposicionar personagens ou Personagens Não Jogáveis — NPCs — manualmente). | Must | O mestre seleciona outro cenário salvo ou revela um elemento da cena no painel ao vivo e a alteração é aplicada ao estado público da sessão em até 300 milissegundos sem expor notas privadas. | 🟡 |
| RF-09 | O sistema deve permitir que o mestre visualize e ajuste atributos ou status básicos dos personagens vinculados à sua campanha e gerencie jogadores desconectados (como liberar um personagem para reconexão em novo aparelho). | Should | O mestre altera um atributo de personagem no painel, a alteração persiste com precedência do mestre e o mestre consegue desvincular um aparelho desconectado para permitir nova entrada. | 🟡 |

## 6. Requisitos Não Funcionais

| Tipo | Requisito | Evidência ou justificativa | Confidência |
|------|-----------|----------------------------|-------------|
| Desempenho | O sistema deve concluir operações de leitura e salvamento de campanha em até 500 milissegundos (percentil 95 — P95) e propagar comandos de turno e cenário do mestre em até 300 milissegundos (P95). | Derivado de `_reversa_sdd/sdd/campaign-character-management.md#7. Requisitos Não-Funcionais` e `_reversa_sdd/sdd/realtime-session-turn-control.md#7. Requisitos Não-Funcionais`. | 🟡 |
| Portabilidade e Implantação | O sistema deve executar integralmente em ambiente local no computador do mestre (acessível na rede local pelos celulares) e possuir configuração externa por variáveis de ambiente pronta para implantação em hospedagem web sem reescrita arquitetural. | Esclarecimento da sessão `2026-12-03` (Q4). | 🟡 |
| Usabilidade | O sistema deve apresentar interface guiada em português com no máximo 3 campos obrigatórios por etapa de criação e controles ao vivo de um clique sem menus aninhados complexos, funcionando em telas desktop a partir de 1024 pixels de largura. | Mestre de Campanha possui nível técnico iniciante em computador/web (`_reversa_sdd/personas.md#Persona 1: Mestre de Campanha`). | 🟡 |
| Confiabilidade | O sistema deve preservar rascunhos locais em caso de falha de salvamento (> 5 segundos de timeout) e detectar queda de conexão do mestre em até 10 segundos colocando a sessão em modo seguro travado. | Derivado dos edge cases de persistência e sessão em tempo real nas specs SDD. | 🟡 |
| Segurança | O sistema deve isolar permissões do papel de mestre em toda ação administrativa de sessão, validar tipos e limites de upload de imagens de cenário (até 5 megabytes) e filtrar 100% das notas privadas nos canais públicos da mesa e dos jogadores, mantendo estrutura preparada para login por e-mail e senha. | Esclarecimentos Q2/Q3 e `_reversa_sdd/sdd/realtime-session-turn-control.md#12. Segurança e Privacidade`. | 🟡 |
| Observabilidade | O sistema deve registrar data e hora de salvamentos de campanha e eventos críticos da sessão (mudança de modo de turno, troca de cenário, rolagens) para diagnóstico e continuidade. | Derivado das seções de auditoria das specs SDD. | 🟡 |

## 7. Critérios de Aceitação

```gherkin
Cenário: Criação de campanha guiada e isolamento entre campanhas (RF-01)
  Dado que o mestre acessa o painel inicial localmente sem campanhas cadastradas
  Quando o mestre aciona "Criar primeira campanha" e preenche título, tema e regras básicas nas etapas guiadas
  Então o sistema cria a campanha associada ao identificador de proprietário e a exibe na lista ativa de forma isolada de outras campanhas

Cenário: Bloqueio de criação de campanha com dados inválidos (RF-01 - negativo)
  Dado que o mestre está no assistente de criação de campanha
  Quando tenta confirmar a etapa deixando o título vazio ou com menos de 3 caracteres
  Então o sistema bloqueia o envio, exibe mensagem específica no campo inválido e preserva os demais campos preenchidos

Cenário: Gestão e conclusão de marcos obrigatórios (RF-02)
  Dado que o mestre possui uma campanha aberta com 2 marcos cadastrados
  Quando adiciona um terceiro marco, altera a ordem e marca o primeiro marco como concluído
  Então o sistema persiste a nova ordem e o status concluído para todas as consultas seguintes

Cenário: Salvamento e retomada fiel da campanha (RF-03)
  Dado que o mestre alterou marcos e cenário ativo durante a sessão
  Quando aciona "Salvar Progresso" com conexão ativa
  Então o sistema confirma o salvamento com data e hora e carrega o estado idêntico ao reabrir a campanha

Cenário: Fallback local em falha ou timeout de salvamento (RF-03 - negativo)
  Dado que o mestre aciona "Salvar Progresso" durante uma indisponibilidade do armazenamento superior a 5 segundos
  Quando a tentativa de salvamento expira
  Então o sistema preserva um backup temporário local no navegador, exibe alerta de erro e oferece botão para tentar novamente

Cenário: Criação de cenários 2D híbridos — grade pixel art e imagem personalizada (RF-04)
  Dado que o mestre acessa o editor de cenários de uma campanha ativa
  Quando cria um cenário em grade usando peças pixel art pré-definidas e cria um segundo cenário enviando uma imagem de fundo válida (até 5 megabytes) com grade e obstáculos definidos
  Então o sistema valida e salva ambos os cenários prontos para uso ao vivo na sessão

Cenário: Rejeição de arquivo inválido no upload de imagem de cenário (RF-04 - negativo)
  Dado que o mestre tenta subir uma imagem de fundo personalizada para um cenário
  Quando envia um arquivo que excede 5 megabytes ou não corresponde a um formato de imagem web suportado
  Então o sistema recusa o arquivo, informa o motivo claro ao mestre e mantém o estado anterior do cenário inalterado

Cenário: Edição manual e exposição estruturada da memória narrativa (RF-05)
  Dado que o mestre possui uma campanha com personagens e marcos cadastrados
  Quando edita o resumo de lore e notas privadas na "Bíblia da Campanha" e salva
  Então o sistema persiste a memória narrativa e expõe o pacote de contexto completo atualizado em até 300 milissegundos

Cenário: Abertura de sessão ao vivo em modo travado e encerramento com salvamento (RF-06)
  Dado que o mestre seleciona uma campanha salva
  Quando aciona "Iniciar Sessão"
  Então o sistema cria a sala em modo LOCKED_NARRATION, exibe código único de 6 caracteres e link de convite, e salva o progresso atualizado na campanha ao encerrar

Cenário: Alternância de turnos e permissões granulares pelo mestre (RF-07)
  Dado que há uma sessão ativa com 2 jogadores conectados em modo LOCKED_NARRATION
  Quando o mestre seleciona PLAYER_TURN para o Jogador A solicitando rolagem de D20
  Então o servidor autoriza apenas o Jogador A a rolar D20 e rejeita comandos de movimentação ou ações enviadas pelo Jogador B

Cenário: Trava de segurança automática em queda de conexão do mestre (RF-07 - negativo)
  Dado que a sessão está em modo FREE_EXPLORATION com jogadores conectados
  Quando a conexão do mestre cai por mais de 10 segundos
  Então o servidor altera automaticamente a sessão para LOCKED_NARRATION, exibe aviso de reconexão e devolve o controle ao mestre quando ele reconectar

Cenário: Troca dinâmica de cenário sem vazamento de notas privadas (RF-08)
  Dado que o mestre conduz uma sessão ao vivo com notas privadas e marcos ocultos cadastrados
  Quando seleciona um novo cenário 2D (em grade ou com imagem personalizada) e revela um objeto interativo da cena
  Então o sistema atualiza o estado público da sessão em até 300 milissegundos mantendo 100% das notas privadas restritas ao painel do mestre

Cenário: Ajuste de personagem e recuperação de jogador desconectado pelo mestre (RF-09)
  Dado que um jogador aparece como desconectado na lista da sessão ativa
  Quando o mestre ajusta um atributo do personagem e libera o vínculo do aparelho antigo
  Então a alteração do mestre prevalece sobre edições concorrentes e o jogador consegue reconectar ao personagem em outro aparelho
```

## 8. Prioridade MoSCoW

| Item | MoSCoW | Justificativa |
|------|--------|---------------|
| RF-01 | Must | Sem criação e isolamento de múltiplas campanhas o mestre não inicia o fluxo principal do produto. |
| RF-02 | Must | Marcos obrigatórios mitigam diretamente o risco crítico de a história quebrar ou pular etapas essenciais. |
| RF-03 | Must | Salvamento e retomada são indispensáveis para campanhas contínuas em noites separadas. |
| RF-04 | Must | Cenários 2D híbridos (grade pixel art + imagem personalizada) são a base visual manipulada pelo mestre na preparação e na sessão. |
| RF-06 | Must | Abertura de sessão com código/link é pré-requisito para conectar a mesa compartilhada e os celulares. |
| RF-07 | Must | Travar e liberar turnos e ações durante a narração é o diferencial central da dinâmica de sessão descrita no brief. |
| RF-08 | Must | Alteração dinâmica de cenários viabiliza a experiência visual 2D viva durante a condução da narrativa. |
| RF-05 | Should | Memória narrativa editável prepara o contrato de contexto para o Assistente de IA na feature `002`. |
| RF-09 | Should | Ajustes manuais de ficha e desvinculação de aparelho desconectado reduzem atritos operacionais durante a sessão. |
| Assistente de IA ativo (geração via API em nuvem com chave por variável de ambiente) | Won't (nesta feature — planejado para feature `002`) | Conforme decisão Q1 (`1b`) e Q5 (`5a`), fica para a próxima entrega sobre a base de campanhas e memória criada nesta feature. |
| RNF de Desempenho, Portabilidade e Segurança | Must | Execução local pronta para web, latência previsível e isolamento de notas privadas são obrigatórios desde a v1. |
| RNF de Observabilidade | Should | Logs estruturados de sessão e salvamentos facilitam suporte durante o piloto. |

## 9. Esclarecimentos

### Sessão 2026-12-03

- **Q:** Escopo desta primeira entrega (`001-painel-do-mestre`): o que deve entrar já nesta primeira feature da parte do mestre?
  **R:** Opção b — Primeiro Gestão de Campanhas/Marcos + Painel Ao Vivo de Sessão e Turnos, deixando o Assistente de IA para a feature `002`.
- **Q:** Acesso e autenticação do Mestre na v1: como o mestre deve acessar suas campanhas e o painel administrativo?
  **R:** Opção d — Acesso livre local agora, com estrutura já preparada para login por e-mail/senha depois.
- **Q:** Formato dos cenários 2D em pixel art criados/editados pelo Mestre na v1: como os mapas 2D devem funcionar inicialmente?
  **R:** Opção c — Híbrido: mapas em grade com tilesets pré-definidos + opção de subir uma imagem de fundo personalizada.
- **Q:** Onde o sistema vai rodar nas sessões do seu grupo?
  **R:** Opção c — Desenvolvido para rodar localmente no computador primeiro, mas já pronto para subir em hospedagem web depois.
- **Q:** Como prefere lidar com o provedor de IA para o Assistente de Roteiros e Cenários?
  **R:** Opção a — Integração com API em nuvem usando chave própria configurável via variável de ambiente (registrado como diretriz para a feature `002`).

## 10. Lacunas

> Nenhuma lacuna `[DÚVIDA]` em aberto para a feature `001-painel-do-mestre`. Todas as dúvidas iniciais foram resolvidas na sessão de esclarecimentos de `2026-12-03`.

## 11. Histórico de alterações

| Data | Alteração | Autor |
|------|-----------|-------|
| 2026-12-03 | Versão inicial gerada por `/reversa-requirements` | reversa |
| 2026-12-03 | Esclarecimentos integrados por `/reversa-clarify` (5 respostas incorporadas; 3 `[DÚVIDA]` resolvidas) | reversa |
