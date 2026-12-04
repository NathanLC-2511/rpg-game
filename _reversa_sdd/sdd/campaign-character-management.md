# Spec: Gestão de Campanhas e Personagens

> Selo 🟡 PLANEJADO em todos os itens. Derivado de `_reversa_sdd/prd.md` e `_reversa_sdd/personas.md`.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-03
**Reviewers:** Nathan

---

## 1. Resumo

🟡 Este componente permite ao Mestre de Campanha criar, organizar, salvar e retomar múltiplas campanhas de RPG independentes (incluindo tema, regras básicas e marcos obrigatórios da história), bem como oferece aos jogadores um fluxo visual guiado para escolher ou montar personagens compatíveis com a campanha ativa.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Mestres que trabalham o dia todo dispõem de poucas noites livres para estruturar campanhas e gerenciar fichas, enquanto jogadores iniciantes ficam travados diante de regras abstratas de criação de personagem. Sem marcos explícitos de história e persistência confiável, campanhas se perdem entre sessões ou quebram quando o grupo pula etapas cruciais.

**Evidências:**
🟡 Levantamento de `ideation.md` e `personas.md`: o Mestre de Campanha tem nível técnico iniciante em computador/web e precisa preparar aventuras em pouco tempo; o Jogador Iniciante não possui experiência prévia em RPG de mesa e exige orientação visual.

**Por que agora:**
🟡 Este componente estabelece as entidades centrais (Campanha, Marcos de Progressão, Personagem) das quais dependem o Assistente de IA, a Mesa Compartilhada 2D, o Controle de Turnos e o Controle Móvel do Jogador.

---

## 3. Goals (Objetivos)

- [ ] 🟡 G-01: Permitir que o Mestre crie uma nova campanha completa (nome, tema, regras básicas e marcos iniciais) em até 5 min sem conhecimento técnico avançado.
- [ ] 🟡 G-02: Garantir persistência e retomada fiel de múltiplas campanhas independentes com 100% de preservação do estado salvo entre sessões.
- [ ] 🟡 G-03: Permitir que um Jogador Iniciante escolha ou monte seu personagem pelo fluxo guiado em até 3 min.
- [ ] 🟡 G-04: Sustentar de 1 a 2 grupos ativos rodando campanhas contínuas no horizonte de 90 dias.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---------|---------------|--------|-------|
| 🟡 Tempo para criar campanha base | 🟡 Sem sistema (manual) | 🟡 ≤ 5 min | 🟡 90 dias |
| 🟡 Tempo para jogador iniciante criar/selecionar personagem | 🟡 Sem sistema (manual) | 🟡 ≤ 3 min | 🟡 90 dias |
| 🟡 Grupos ativos com campanhas persistidas | 🟡 0 grupos | 🟡 ≥ 1 grupo (alvo 1 a 2 grupos) | 🟡 90 dias |
| 🟡 Taxa de integridade ao retomar campanha salva | 🟡 N/A | 🟡 100% | 🟡 90 dias |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Implementação automatizada de livros oficiais completos de sistemas comerciais (ex.: motor de regras completo de D&D 5e ou Tormenta20).
- 🟡 NG-02: Editor gráfico de pixel art para o usuário desenhar sprites personalizados pixel a pixel do zero.
- 🟡 NG-03: Marketplace, compartilhamento público comunitário ou monetização de campanhas e personagens.
- 🟡 NG-04: Gerenciamento de contas corporativas, faturamento ou múltiplos níveis administrativos além de Mestre e Jogador.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 Mestre de Campanha — cria, configura, salva e retoma múltiplas campanhas; nível intermediário em RPG e iniciante em computador/web.
**Usuário secundário:** 🟡 Jogador Iniciante (sem experiência em RPG de mesa, intermediário/avançado em jogos digitais) e Jogador Experiente e Improvisador (intermediário/avançado em RPG de mesa, avançado em jogos digitais).

**Jornada atual (sem a feature):**
1. 🟡 O mestre anota campanhas, regras e progresso em papéis ou documentos soltos, correndo risco de perder continuidade entre sessões.
2. 🟡 O mestre gasta tempo da sessão explicando criação de ficha passo a passo para jogadores novatos.
3. 🟡 Etapas cruciais da campanha ficam apenas na memória do mestre, facilitando que o grupo quebre a sequência da história.

**Jornada futura (com a feature):**
1. 🟡 O mestre cria uma campanha em um formulário guiado definindo tema, regras básicas e marcos de progressão.
2. 🟡 Cada jogador escolhe um personagem pré-montado ou cria o seu em passos visuais claros ao entrar na campanha.
3. 🟡 Ao fim da sessão, o mestre salva o estado da campanha e retoma exatamente do último ponto na sessão seguinte.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| 🟡 RF-01 | 🟡 O sistema deve permitir que o usuário Mestre crie múltiplas campanhas independentes informando título, tema narrativo, resumo inicial e conjunto de regras básicas. | Must | 🟡 Dado um mestre autenticado, quando cria duas campanhas com temas distintos, então ambas aparecem listadas separadamente sem compartilhar estado ou personagens. |
| 🟡 RF-02 | 🟡 O sistema deve permitir que o usuário Mestre cadastre, reordene e marque como concluídos os marcos cruciais de progressão (etapas obrigatórias) de cada campanha. | Must | 🟡 Dado uma campanha com 3 marcos cadastrados, quando o mestre marca o marco 1 como concluído e salva, então o estado de conclusão persiste e fica visível no resumo da campanha. |
| 🟡 RF-03 | 🟡 O sistema deve permitir que o usuário Mestre salve o progresso completo da campanha (cenário ativo, marcos concluídos, estado dos personagens e notas de sessão) e retome a campanha posteriormente. | Must | 🟡 Dado uma campanha salva após alterações em marcos e personagens, quando o mestre reabre a campanha em outro momento, então todos os dados carregam idênticos ao último salvamento. |
| 🟡 RF-04 | 🟡 O sistema deve oferecer ao usuário Jogador um fluxo guiado em etapas visuais para selecionar um personagem pronto ou criar um novo (nome, aparência/sprite pixel art da biblioteca, atributos básicos e traço narrativo). | Must | 🟡 Dado um jogador entrando na campanha, quando conclui as etapas guiadas selecionando nome, sprite e atributos válidos, então o personagem é vinculado à campanha e exibido na lista de personagens ativos. |
| 🟡 RF-05 | 🟡 O sistema deve permitir que o usuário Mestre edite, duplique ou arquive campanhas existentes e ajuste atributos ou status de personagens da sua campanha. | Should | 🟡 Dado uma campanha existente, quando o mestre altera um atributo de um personagem ou arquiva a campanha, então a alteração é persistida e campanhas arquivadas saem da lista ativa sem perda de histórico. |
| 🟡 RF-06 | 🟡 O sistema deve expor um resumo estruturado do contexto da campanha (tema, regras básicas, marcos concluídos/pendentes e personagens) para consumo pelo Assistente de IA e pela Sessão em Tempo Real. | Must | 🟡 Dado uma campanha com marcos e personagens cadastrados, quando outro componente solicita o contexto da campanha, então o sistema retorna todos os campos obrigatórios atualizados em < 300ms. |

### 6.2 Fluxo Principal (Happy Path)

1. 🟡 O usuário Mestre acessa o painel de campanhas e seleciona "Nova Campanha".
2. 🟡 O sistema exibe o assistente de criação em etapas curtas (título/tema, regras básicas, marcos iniciais).
3. 🟡 O usuário Mestre preenche os campos obrigatórios e confirma a criação.
4. 🟡 O sistema persiste a campanha e apresenta a visão geral com opção de abrir sessão ou adicionar personagens.
5. 🟡 O usuário Jogador acessa a campanha, percorre o fluxo guiado de seleção/criação de personagem (nome, sprite pixel art e atributos básicos) e confirma.
6. 🟡 O sistema vincula o personagem à campanha e atualiza a lista visível para o Mestre.
7. 🟡 Ao final da sessão, o usuário Mestre aciona "Salvar Progresso" e o sistema grava o snapshot da campanha para retomada futura.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Retomada de campanha existente:**
1. 🟡 O usuário Mestre seleciona uma campanha já salva na listagem principal.
2. 🟡 O sistema carrega o último snapshot persistido (marcos concluídos, personagens vinculados e cenário atual) pronto para iniciar a sessão.

**Fluxo Alternativo B — Seleção de personagem pronto (Iniciante):**
1. 🟡 O usuário Jogador escolhe a opção "Usar personagem pronto" no início do fluxo guiado.
2. 🟡 O sistema apresenta arquétipos pré-configurados compatíveis com o tema da campanha; o jogador informa apenas o nome (ou aceita o sugerido) e confirma em 2 cliques.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|----|-----------|-----------|------------|
| 🟡 RNF-01 | 🟡 Performance de leitura e salvamento de campanha | 🟡 P95 < 500ms | 🟡 Operações de abrir lista, carregar campanha e salvar progresso |
| 🟡 RNF-02 | 🟡 Durabilidade de dados persistidos | 🟡 0 perda de dados em salvamentos confirmados | 🟡 Confirmação visual apenas após persistência efetiva |
| 🟡 RNF-03 | 🟡 Usabilidade para usuário iniciante em web | 🟡 Máximo 3 campos obrigatórios por etapa do formulário guiado | 🟡 Alinhado ao perfil técnico do Mestre de Campanha |
| 🟡 RNF-04 | 🟡 Responsividade | 🟡 Funcional em telas desktop (≥ 1024px) e mobile (≥ 360px) | 🟡 Criação de personagem ocorre frequentemente no celular |

---

## 8. Design e Interface

**Componentes afetados:** 🟡 Painel de Campanhas do Mestre, Assistente de Criação de Campanha, Gerenciador de Marcos de Progressão, Fluxo Guiado de Criação/Seleção de Personagem (mobile e desktop).

**Comportamento esperado:**
🟡 O sistema apresenta telas com baixa densidade visual, botões rotulados em português claro e barra de progresso nas etapas guiadas. Cada ação destrutiva (arquivar/excluir personagem) exige confirmação explícita em modal.

**Estados da UI:**
- 🟡 Estado vazio: exibe mensagem acolhedora e botão principal destacado "Criar primeira campanha" (para o Mestre) ou "Criar meu personagem" (para o Jogador).
- 🟡 Estado de carregamento: exibe indicador de progresso com texto descritivo ("Carregando campanha..." ou "Salvando progresso...") bloqueando cliques duplicados.
- 🟡 Estado de erro: exibe alerta claro com causa compreensível e botão "Tentar novamente" mantendo os dados digitados no formulário.
- 🟡 Estado de sucesso: exibe confirmação breve com timestamp do último salvamento e direciona para a tela da campanha ou sala ativa.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
Campaign {
  id: string                  // identificador único da campanha
  owner_id: string            // identificador do Mestre dono da campanha
  title: string               // título da campanha (3 a 100 caracteres)
  theme: string               // tema narrativo (ex.: fantasia medieval, cyberpunk)
  basic_rules: string         // resumo textual/estruturado das regras básicas
  status: string              // active | archived
  current_scenario_id: string // referência opcional ao cenário ativo
  updated_at: timestamp       // data/hora do último salvamento
}

StoryMilestone {
  id: string                  // identificador do marco narrativo
  campaign_id: string         // referência à Campaign
  order_index: integer        // ordem sugerida de progressão
  title: string               // título curto da etapa crucial
  description: string         // descrição do objetivo do marco
  is_completed: boolean       // indica se a etapa foi concluída
}

Character {
  id: string                  // identificador único do personagem
  campaign_id: string         // referência à Campaign
  player_token: string        // vínculo com o jogador na sessão
  name: string                // nome do personagem (2 a 50 caracteres)
  archetype: string           // classe ou papel narrativo
  sprite_id: string           // referência ao sprite 2D pixel art da biblioteca
  attributes: object          // atributos básicos configurados pela campanha
  notes: string               // traço narrativo ou observações
}
```

**Migrações necessárias:** 🟡 Sim — criação inicial das coleções/tabelas em projeto greenfield (⚠️ ABERTO: escolha do banco de dados definida na fase de planejamento técnico).

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|-------------|------|------------------------|
| 🟡 Banco de dados persistente (⚠️ ABERTO: stack a definir) | 🟡 Obrigatória | 🟡 Impede criação e salvamento; o sistema exibe alerta de erro preservando rascunho local no navegador até nova tentativa |
| 🟡 Catálogo de sprites 2D pixel art | 🟡 Obrigatória | 🟡 Fallback para sprite padrão genérico de personagem permitindo concluir o cadastro sem travar a sessão |
| 🟡 Assistente de IA para Roteiros e Cenários (consumidor interno) | 🟡 Opcional | 🟡 Gestão manual de campanhas e marcos continua 100% operacional sem depender da IA |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---------|---------|----------------------|
| 🟡 EC-01: Formulário com campos obrigatórios vazios ou fora do limite | 🟡 Mestre tenta criar campanha sem título/tema ou Jogador envia nome de personagem com menos de 2 caracteres | 🟡 O sistema bloqueia o envio, destaca os campos inválidos com instrução específica de correção e mantém os demais valores preenchidos |
| 🟡 EC-02: Nome de personagem duplicado na mesma campanha | 🟡 Dois jogadores escolhem exatamente o mesmo nome de personagem na campanha ativa | 🟡 O sistema alerta o jogador sugerindo diferenciar o nome (ou aceita adicionando diferenciador visual) evitando confusão na mesa compartilhada |
| 🟡 EC-03: Falha ou timeout ao salvar progresso da campanha | 🟡 Queda de conexão ou indisponibilidade do armazenamento (> 5000ms) no momento de salvar | 🟡 O sistema mantém backup temporário no armazenamento local do navegador, informa que o salvamento falhou e oferece botão de retry imediato |
| 🟡 EC-04: Conflito de edição simultânea | 🟡 Mestre edita atributos de um personagem no mesmo instante em que o jogador finaliza edição inicial | 🟡 O sistema aplica precedência da alteração do Mestre, registra timestamp mais recente e atualiza a visualização do jogador com aviso discreto |

---

## 12. Segurança e Privacidade

- 🟡 **Autenticação:** ⚠️ ABERTO: modelo de autenticação do Mestre (login por e-mail/senha, magic link ou sessão local) a confirmar na fase técnica; jogadores entram na campanha por convite/código de sessão sem cadastro burocrático obrigatório.
- 🟡 **Autorização:** Apenas o Mestre proprietário pode criar, editar, arquivar campanhas, alterar marcos e modificar qualquer personagem; cada jogador edita apenas seu próprio personagem antes da trava do Mestre.
- 🟡 **Dados sensíveis:** Apenas nome/apelido de usuário e dados fictícios de campanha/personagem; sem coleta de dados financeiros ou documentos pessoais.
- 🟡 **Auditoria:** Registro de data/hora de criação e último salvamento da campanha e de conclusão de cada marco narrativo.

---

## 13. Plano de Rollout

- 🟡 **Estratégia:** Entrega incremental no MVP validada inicialmente com 1 grupo piloto de amigos (Mestre + jogadores iniciantes e experientes) antes de abrir para o segundo grupo.
- 🟡 **Como reverter (rollback):** Manter snapshots versionados de esquema de campanha; em caso de defeito crítico em uma atualização, reverter o deploy da aplicação e restaurar o backup anterior do banco de dados.
- 🟡 **Monitoramento pós-deploy:** Acompanhar nas primeiras 48h a taxa de sucesso na criação de campanhas, erros de salvamento/carregamento e taxa de conclusão do fluxo guiado de criação de personagem.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---------|---------|------|-------|
| 🟡 OQ-01 | 🟡 ⚠️ ABERTO: Qual banco de dados e stack web serão adotados para persistência das campanhas e personagens? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-02 | 🟡 ⚠️ ABERTO: O Mestre fará login com conta (e-mail/senha ou OAuth) ou acesso simplificado por código/link privado de mestre na v1? | 🟡 Médio | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-03 | 🟡 ⚠️ ABERTO: Quais atributos padrão mínimos devem compor a ficha simplificada (ex.: Vida, Força, Agilidade, Inteligência, Carisma)? | 🟡 Médio | 🟡 Nathan | 🟡 Antes do `/reversa-coding` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---------|--------------------------|---------|
| 🟡 Modelar marcos cruciais de história explicitamente na campanha | 🟡 Manter roteiro apenas como texto livre sem etapas | 🟡 Mitiga diretamente o risco levantado pelo usuário de personagens pularem etapas cruciais e quebrarem a campanha |
| 🟡 Incluir personagens pré-montados no fluxo guiado | 🟡 Exigir preenchimento manual de todos os atributos | 🟡 Reduz a barreira de entrada para o Jogador Iniciante e economiza tempo do Mestre na mesa |

---

## Apêndice

### Referências
- 🟡 [`_reversa_sdd/prd.md`](../prd.md)
- 🟡 [`_reversa_sdd/personas.md`](../personas.md)
- 🟡 [`_reversa_sdd/ideation.md`](../ideation.md)

### Histórico de Revisões
| Versão | Data | Autor | Mudanças |
|--------|------|-------|---------|
| 🟡 1.0 | 🟡 2026-12-03 | 🟡 reversa-spec-sdd | 🟡 Criação inicial da spec SDD |


---

## Relatório de Avaliação Automática (`spec_scorer.py`)

- **Score Total:** 100.0/100 — ⭐ Excelente — Pronta para implementação
- **Iterações:** 1
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 100% (25.0/25) | Clareza 100% (20.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Nenhuma
