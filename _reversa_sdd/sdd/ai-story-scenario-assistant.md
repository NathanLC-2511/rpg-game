# Spec: Assistente de IA para Roteiros e Cenários

> Selo 🟡 PLANEJADO em todos os itens. Derivado de `_reversa_sdd/prd.md` e `_reversa_sdd/personas.md`.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-03
**Reviewers:** Nathan

---

## 1. Resumo

🟡 Este componente oferece ao Mestre de Campanha um assistente de Inteligência Artificial integrado ao contexto estruturado da campanha para gerar roteiros, ramificações de história, mecânicas sugeridas e cenários 2D em pixel art, preservando coerência de lore e marcos obrigatórios mesmo diante de improvisações dos jogadores.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Criar cenários, histórias abrangentes e adaptações para improvisações exige horas de preparação que o Mestre não possui nos dias úteis. Quando ferramentas genéricas de IA são usadas isoladamente, elas perdem o contexto do lore, contradizem mecânicas definidas e geram brechas que quebram a campanha.

**Evidências:**
🟡 Em `ideation.md`, o usuário apontou como duas das três premissas críticas do projeto: a perda de contexto pela IA na criação de mecânicas/lore e o risco de personagens pularem etapas cruciais da narrativa.

**Por que agora:**
🟡 O auxílio de IA contextualizado é o principal acelerador de criação para o Mestre com rotina corrida e o diferencial que viabiliza cenários dinâmicos com menos brechas narrativas.

---

## 3. Goals (Objetivos)

- [ ] 🟡 G-01: Gerar propostas de roteiro, ramificações e cenários 2D coerentes com o tema, regras e marcos da campanha em até 30 s por solicitação.
- [ ] 🟡 G-02: Injetar 100% do estado estruturado da campanha (resumo de lore, regras básicas, personagens e marcos concluídos/pendentes) em toda chamada ao modelo de IA.
- [ ] 🟡 G-03: Permitir que o Mestre revise, edite e aprove cada sugestão da IA antes de aplicá-la à campanha ou à mesa ativa.
- [ ] 🟡 G-04: Gerar caminhos alternativos de convergência quando um jogador improvisa, preservando os marcos obrigatórios da história.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---------|---------------|--------|-------|
| 🟡 Tempo de resposta para geração de roteiro/ramificação | 🟡 Preparação manual (horas) | 🟡 ≤ 30 s (P95) | 🟡 90 dias |
| 🟡 Taxa de aproveitamento das sugestões da IA pelo Mestre | 🟡 N/A | 🟡 ≥ 70% das gerações aceitas (com ou sem edição leve) | 🟡 90 dias |
| 🟡 Cobertura de injeção de contexto estruturado | 🟡 0% | 🟡 100% das chamadas com memória de campanha anexada | 🟡 90 dias |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Substituir o Mestre humano por um "Mestre 100% autônomo" narrando por voz ou decidindo sozinho o destino dos jogadores sem aprovação.
- 🟡 NG-02: Treinamento ou fine-tuning de modelos proprietários de IA do zero com datasets privados.
- 🟡 NG-03: Geração de vídeo animado em tempo real ou áudio dublado por IA durante a narração.
- 🟡 NG-04: Alteração silenciosa do estado da campanha ou troca automática do mapa da mesa sem confirmação explícita do Mestre.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 Mestre de Campanha — utiliza o assistente antes da sessão (preparação de roteiro, mecânicas e cenários) e durante a sessão (adaptação a improvisações sem quebrar a história).
**Usuário secundário:** 🟡 Indiretamente, Jogador Iniciante e Jogador Experiente e Improvisador, que percebem cenários coerentes e respostas ágeis às suas escolhas.

**Jornada atual (sem a feature):**
1. 🟡 O mestre escreve todo o roteiro e desenha/procura mapas manualmente nas noites livres.
2. 🟡 Se recorre a um chat de IA externo, precisa copiar e colar todo o histórico de lore a cada nova pergunta.
3. 🟡 Quando um jogador experiente improvisa fora do roteiro, o mestre pausa a mesa para improvisar consequências sem quebrar o restante da história.

**Jornada futura (com a feature):**
1. 🟡 O mestre pede ao assistente um roteiro, ramificação ou cenário 2D a partir da campanha aberta, sem reexplicar o lore.
2. 🟡 O sistema retorna sugestões estruturadas respeitando os marcos obrigatórios e a lista de personagens.
3. 🟡 O mestre ajusta o que desejar, aprova em um clique e o conteúdo fica pronto para uso imediato na mesa compartilhada.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| 🟡 RF-01 | 🟡 O sistema deve montar automaticamente um pacote de contexto estruturado da campanha (tema, regras básicas, lore resumido, personagens e status dos marcos) em toda solicitação enviada ao serviço de IA. | Must | 🟡 Dado uma campanha com 2 marcos concluídos e 1 pendente, quando o mestre solicita uma nova cena à IA, então o payload de contexto enviado inclui explicitamente o tema, os personagens e o status dos 3 marcos. |
| 🟡 RF-02 | 🟡 O sistema deve permitir que o usuário Mestre gere um roteiro inicial ou novos capítulos contendo cenas, objetivos, ganchos de ramificação e vinculação explícita aos marcos obrigatórios da campanha. | Must | 🟡 Dado uma campanha ativa, quando o mestre solicita geração de capítulo, então o sistema retorna pelo menos 1 cena estruturada com título, descrição narrativa, ramificações sugeridas e referência aos marcos da campanha. |
| 🟡 RF-03 | 🟡 O sistema deve permitir que o usuário Mestre gere propostas de cenários 2D estruturados (layout de mapa/grade compatível com tiles pixel art, pontos de interesse e transições) vinculadas a uma cena da campanha. | Must | 🟡 Dado uma descrição de ambiente fornecida pelo mestre ou derivada do roteiro, quando a geração de cenário é concluída, então o sistema produz um objeto de cenário validado por schema e renderizável na Mesa Compartilhada 2D. |
| 🟡 RF-04 | 🟡 O sistema deve oferecer ao usuário Mestre um modo de adaptação de improvisação durante a sessão, sugerindo 2 a 3 desdobramentos que acolhem a ação inesperada do jogador e reconduzem a narrativa sem pular marcos obrigatórios pendentes. | Must | 🟡 Dado um marco obrigatório pendente e uma descrição de ação improvisada digitada pelo mestre, quando aciona o assistente de improvisação, então o sistema devolve 2 a 3 opções de continuidade indicando como cada uma preserva o marco pendente. |
| 🟡 RF-05 | 🟡 O sistema deve apresentar toda saída gerada pela IA em modo de pré-visualização editável, aplicando-a à campanha somente após confirmação explícita do usuário Mestre. | Must | 🟡 Dado uma sugestão gerada pela IA, quando o mestre edita o texto e clica em "Aprovar e Salvar", então a versão editada é persistida; quando clica em "Descartar", o estado anterior da campanha permanece inalterado. |
| 🟡 RF-06 | 🟡 O sistema deve manter e atualizar um resumo consolidado de memória narrativa ("Bíblia da Campanha") a cada aprovação de cena ou conclusão de marco, evitando perda de contexto em campanhas longas. | Should | 🟡 Dado uma campanha com 5 cenas aprovadas, quando o mestre aprova a sexta cena, então o resumo de memória é atualizado e fica visível para revisão e edição manual pelo mestre. |

### 6.2 Fluxo Principal (Happy Path)

1. 🟡 O usuário Mestre abre a aba "Assistente de IA" dentro de uma campanha ativa.
2. 🟡 O usuário Mestre escolhe o tipo de criação (Roteiro/Capítulo, Cenário 2D ou Adaptação de Improvisação) e informa uma instrução curta.
3. 🟡 O sistema coleta automaticamente o contexto estruturado da campanha (lore, regras, personagens e marcos) e envia ao serviço de IA.
4. 🟡 O sistema valida a estrutura da resposta recebida e exibe a pré-visualização editável para o Mestre.
5. 🟡 O usuário Mestre revisa, realiza eventuais ajustes manuais e clica em "Aprovar e Salvar".
6. 🟡 O sistema grava o roteiro ou cenário na campanha e atualiza a memória narrativa consolidada.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Regeneração com ajuste de tom:**
1. 🟡 O usuário Mestre rejeita a pré-visualização e informa uma correção curta (ex.: "deixe mais misterioso" ou "reduza dificuldade para iniciantes").
2. 🟡 O sistema reenvia a solicitação preservando o contexto anterior e a correção solicitada, apresentando uma nova pré-visualização.

**Fluxo Alternativo B — Uso manual sem IA:**
1. 🟡 O usuário Mestre opta por escrever o roteiro ou montar o cenário manualmente usando os modelos prontos do sistema.
2. 🟡 O sistema permite salvar o conteúdo diretamente na campanha com a mesma estrutura de dados produzida pelo assistente.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|----|-----------|-----------|------------|
| 🟡 RNF-01 | 🟡 Latência de geração textual (roteiro/improvisação) | 🟡 P95 ≤ 15 s (timeout máximo 30 s) | 🟡 Exibição de feedback progressivo enquanto aguarda a API |
| 🟡 RNF-02 | 🟡 Validação de saída estruturada | 🟡 100% dos cenários validados contra schema antes da pré-visualização | 🟡 Evita dados corrompidos chegarem à Mesa Compartilhada 2D |
| 🟡 RNF-03 | 🟡 Controle de custo e abuso | 🟡 Limite configurável de gerações por campanha/sessão | 🟡 Mitiga risco de custos inesperados de API de IA |
| 🟡 RNF-04 | 🟡 Transparência de memória | 🟡 100% do resumo de memória visível e editável pelo Mestre | 🟡 Garante correção humana caso a IA infira algo incorreto |

---

## 8. Design e Interface

**Componentes afetados:** 🟡 Painel do Assistente de IA na Preparação de Campanha, Atalho de Adaptação de Improvisação no Painel do Mestre, Editor de Memória Narrativa ("Bíblia da Campanha"), Pré-visualização de Cenário 2D.

**Comportamento esperado:**
🟡 O sistema exibe prompts prontos em botões de um clique (ex.: "Gerar próxima cena", "Criar mapa da cena", "Adaptar improvisação") adequados ao perfil iniciante em computador/web, acompanhados de campo opcional de texto livre.

**Estados da UI:**
- 🟡 Estado vazio: mostra sugestões de primeiro passo ("Comece gerando a introdução da sua campanha") com exemplos curtos.
- 🟡 Estado de carregamento: mostra indicador de geração ativa com mensagem de progresso e botão "Cancelar solicitação".
- 🟡 Estado de erro: informa falha de geração sem apagar o pedido digitado e oferece "Tentar novamente" ou "Criar manualmente".
- 🟡 Estado de sucesso: destaca os itens novos em pré-visualização clara com botões "Aprovar e Salvar", "Regenerar" e "Descartar".

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
CampaignMemory {
  campaign_id: string         // referência à Campaign
  lore_summary: string        // resumo consolidado do universo e eventos passados
  active_rules: string        // mecânicas e combinados vigentes da campanha
  pending_milestones: array   // lista de IDs e descrições de marcos pendentes
  updated_at: timestamp       // última atualização da memória
}

StoryScene {
  id: string                  // identificador da cena
  campaign_id: string         // referência à Campaign
  title: string               // título da cena
  narration_guide: string     // guia de narração para o Mestre
  branches: array             // ramificações possíveis com consequências
  linked_milestone_id: string // marco narrativo associado (opcional)
  scenario_id: string         // referência ao Scenario2D associado
  source: string              // ai_generated | manual
}

Scenario2D {
  id: string                  // identificador do cenário 2D
  campaign_id: string         // referência à Campaign
  name: string                // nome do local/mapa
  grid_width: integer         // largura da grade em tiles
  grid_height: integer        // altura da grade em tiles
  tileset_theme: string       // conjunto visual pixel art (ex.: floresta, masmorra, taverna)
  layers: object              // camadas estruturadas (chão, obstáculos, objetos interativos)
  spawn_points: array         // posições iniciais de personagens e NPCs
}
```

**Migrações necessárias:** 🟡 Sim — criação das entidades de memória, cenas e cenários estruturados no banco inicial do projeto.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|-------------|------|------------------------|
| 🟡 Serviço/API externa de LLM (⚠️ ABERTO: provedor e modelo a definir) | 🟡 Obrigatória para geração assistida | 🟡 Geração por IA fica temporariamente bloqueada; o sistema exibe aviso e libera edição/criação manual usando templates de cenários prontos |
| 🟡 Gestão de Campanhas e Personagens (interno) | 🟡 Obrigatória | 🟡 Sem contexto da campanha a geração contextualizada não é iniciada |
| 🟡 Catálogo de tilesets pixel art (interno) | 🟡 Obrigatória para cenários 2D | 🟡 Cenários gerados usam tileset padrão de fallback garantindo renderização válida |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---------|---------|----------------------|
| 🟡 EC-01: Timeout ou indisponibilidade da API de IA | 🟡 Provedor externo retorna erro 5xx, 429 ou excede 30 s sem resposta | 🟡 O sistema interrompe a espera, preserva o texto do pedido do Mestre, registra o erro e oferece opção de retry ou uso de template manual |
| 🟡 EC-02: Resposta malformada para cenário 2D | 🟡 Modelo de IA devolve JSON inválido, tiles inexistentes ou grade fora dos limites | 🟡 O sistema executa até 1 tentativa automática de reparo de schema; persistindo a falha, descarta a saída corrompida e informa o Mestre para tentar novamente |
| 🟡 EC-03: Inconsistência de lore ou salto de marco detectado | 🟡 Sugestão da IA contradiz um marco ainda não concluído ou ignora um personagem ativo | 🟡 O sistema sinaliza aviso visual na pré-visualização destacando os marcos pendentes e permite ao Mestre editar ou regenerar antes de salvar |
| 🟡 EC-04: Limite de cota/uso de IA atingido | 🟡 Campanha ou conta atinge o limite configurado de gerações no período | 🟡 O sistema bloqueia novas chamadas externas com mensagem explicativa sobre o limite atingido e mantém todas as cenas já geradas e edição manual acessíveis |

---

## 12. Segurança e Privacidade

- 🟡 **Autenticação:** Acesso restrito ao usuário Mestre autenticado dono da campanha.
- 🟡 **Autorização:** Jogadores não têm permissão para invocar o assistente de roteiro nem visualizar spoilers/ramificações futuras geradas para o Mestre.
- 🟡 **Dados sensíveis:** Chaves de API de IA devem permanecer exclusivamente no servidor (nunca expostas no navegador); prompts devem conter apenas dados da campanha fictícia sem dados pessoais identificáveis.
- 🟡 **Auditoria:** Registro de data/hora, tipo de solicitação, consumo aproximado de tokens e status (sucesso/erro) por campanha para controle de custos e diagnóstico.

---

## 13. Plano de Rollout

- 🟡 **Estratégia:** Lançamento em modo assistido com aprovação humana obrigatória (human-in-the-loop) para o grupo piloto, habilitando primeiro geração de roteiro/improvisação e mapas baseados em catálogo fixo de tilesets pixel art.
- 🟡 **Como reverter (rollback):** Desabilitar a feature flag do Assistente de IA mantendo intactas todas as cenas e cenários já salvos e a criação manual de campanhas.
- 🟡 **Monitoramento pós-deploy:** Monitorar taxa de erro/timeout da API de IA, tempo médio de resposta, falhas de validação de schema de mapas 2D e consumo de tokens nas primeiras 48h.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---------|---------|------|-------|
| 🟡 OQ-01 | 🟡 ⚠️ ABERTO: Qual provedor e modelo de IA será adotado (ex.: Gemini, OpenAI, Anthropic ou modelo local) considerando custo e qualidade em português? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-02 | 🟡 ⚠️ ABERTO: Os mapas 2D gerados pela IA na v1 serão exclusivamente baseados em matrizes de tileset pixel art pré-definidos (mais rápido e barato) ou também incluirão geração de imagens por IA? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-03 | 🟡 ⚠️ ABERTO: Qual o limite máximo de gerações de IA por sessão/mês adequado ao orçamento do projeto? | 🟡 Médio | 🟡 Nathan | 🟡 Antes do `/reversa-coding` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---------|--------------------------|---------|
| 🟡 Injeção obrigatória de memória estruturada (`CampaignMemory`) em toda chamada | 🟡 Enviar apenas histórico bruto de chat longo | 🟡 Combate diretamente o risco apontado pelo usuário de a IA perder contexto de lore e mecânicas |
| 🟡 Aprovação manual obrigatória antes de aplicar qualquer geração à campanha | 🟡 Aplicação automática pela IA | 🟡 Preserva o controle criativo do Mestre e evita alterações indesejadas durante a sessão ao vivo |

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
