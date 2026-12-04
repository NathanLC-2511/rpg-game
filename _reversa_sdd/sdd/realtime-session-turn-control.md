# Spec: Sessão em Tempo Real e Controle de Turnos

> Selo 🟡 PLANEJADO em todos os itens. Derivado de `_reversa_sdd/prd.md` e `_reversa_sdd/personas.md`.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-03
**Reviewers:** Nathan

---

## 1. Resumo

🟡 Este componente coordena o ciclo de vida das sessões ao vivo em tempo real — abertura de sala com código/link de convite, sincronização de estado entre Painel do Mestre, Mesa Compartilhada e celulares dos jogadores — e centraliza a máquina de estados de turnos e permissões para que o Mestre trave ou libere movimentação e rolagens de dados durante a narração.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Em sessões presenciais ou híbridas com jogadores iniciantes e experientes, a falta de controle claro sobre quem pode agir em cada momento gera caos na mesa: novatos ficam perdidos sobre sua vez, enquanto jogadores experientes podem mover personagens ou avançar eventos antes que o Mestre conclua a narração, pulando etapas cruciais da história.

**Evidências:**
🟡 O brief original destaca o controle em tempo real pelo Mestre para travar ou liberar turnos e ações durante a narração; `ideation.md` aponta o risco crítico de personagens pularem etapas essenciais; `personas.md` confirma a necessidade de sinalização clara de turno para o Jogador Iniciante.

**Por que agora:**
🟡 Sem o motor de sessão e trava autoritativa no servidor, os controles móveis e a mesa compartilhada ficariam dessincronizados e vulneráveis a ações fora de hora.

---

## 3. Goals (Objetivos)

- [ ] 🟡 G-01: Permitir que o Mestre abra uma sessão ao vivo e gere link/código de entrada funcional em até 10 s.
- [ ] 🟡 G-02: Propagar comandos do Mestre (travar mesa, liberar turno individual, liberar movimento livre, solicitar rolagem, trocar cenário) para 100% dos dispositivos conectados em até 300ms.
- [ ] 🟡 G-03: Impor validação autoritativa no servidor rejeitando 100% das tentativas de movimentação ou rolagem enviadas fora de permissão ou com a sessão travada.
- [ ] 🟡 G-04: Restaurar a conexão e o estado exato de um jogador desconectado em até 5 s após retorno da rede sem reiniciar a sessão.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---------|---------------|--------|-------|
| 🟡 Latência de propagação de estado de turno (Mestre → Clientes) | 🟡 N/A | 🟡 ≤ 300ms (P95) | 🟡 90 dias |
| 🟡 Rejeição de comandos fora de turno no servidor | 🟡 N/A | 🟡 100% bloqueados | 🟡 90 dias |
| 🟡 Taxa de sucesso em reconexão automática sem perda de personagem | 🟡 N/A | 🟡 ≥ 99% | 🟡 90 dias |
| 🟡 Jogadores simultâneos por sala suportados | 🟡 0 | 🟡 1 a 8 jogadores + 1 Mestre + 1 Mesa | 🟡 90 dias |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Matchmaking público, busca global de salas abertas ou ranking competitivo entre grupos.
- 🟡 NG-02: Execução de múltiplos Mestres simultâneos editando o estado de turno na mesma sessão.
- 🟡 NG-03: Cálculo automático de combate tático avançado (iniciativa complexa, linha de visão volumétrica ou resolução automática de dano sem confirmação do Mestre).
- 🟡 NG-04: Persistência de histórico completo de cada frame de movimento; apenas snapshots relevantes e log de eventos de sessão são armazenados.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 Mestre de Campanha — abre a sala, gerencia entrada dos jogadores, trava controles durante a narração, libera turnos individuais ou coletivos e solicita rolagens de dados.
**Usuário secundário:** 🟡 Jogador Iniciante e Jogador Experiente e Improvisador — conectam-se via código/link pelo celular e recebem instantaneamente o estado de permissão de suas ações.

**Jornada atual (sem a feature):**
1. 🟡 O mestre tenta controlar turnos apenas na voz, gerando interrupções ou dúvidas sobre de quem é a vez.
2. 🟡 Jogadores mexem peças ou dados fora do momento certo durante momentos narrativos importantes.
3. 🟡 Sem controle centralizado de cenas e permissões, o ritmo da sessão se desorganiza.

**Jornada futura (com a feature):**
1. 🟡 O mestre abre a sessão da campanha e compartilha o código/link com o grupo.
2. 🟡 Durante descrições importantes, o mestre aciona o botão único "Travar Controles (Narração)", bloqueando imediatamente todos os celulares.
3. 🟡 Ao abrir para decisão, o mestre libera o turno de um jogador específico (ou exploração livre do grupo) e, quando necessário, solicita uma rolagem de dado específica.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| 🟡 RF-01 | 🟡 O sistema deve permitir que o usuário Mestre inicie uma sessão ao vivo vinculada a uma campanha salva, gerando um código alfanumérico curto (6 caracteres) e URL de convite únicos. | Must | 🟡 Dado uma campanha ativa, quando o Mestre clica em "Iniciar Sessão", então o sistema cria uma sala ativa com código único de 6 caracteres e link válido de acesso. |
| 🟡 RF-02 | 🟡 O sistema deve permitir que o usuário Jogador entre na sessão informando o código da sala ou abrindo o link de convite no navegador do celular, recebendo um token de reconexão persistido localmente. | Must | 🟡 Dado uma sala ativa com código válido, quando um jogador acessa o link e escolhe seu personagem, então o sistema registra o jogador na lista de conectados e sincroniza seu estado com a Mesa e o Painel do Mestre. |
| 🟡 RF-03 | 🟡 O sistema deve implementar uma máquina de estados de controle da sessão operada pelo usuário Mestre com pelo menos três modos: `LOCKED_NARRATION` (todos os controles travados), `PLAYER_TURN` (apenas o jogador selecionado liberado) e `FREE_EXPLORATION` (movimentação liberada para todos). | Must | 🟡 Dado uma sessão em `LOCKED_NARRATION`, quando o Mestre seleciona `PLAYER_TURN` para o Jogador A, então apenas o Jogador A recebe permissão ativa enquanto os demais permanecem travados. |
| 🟡 RF-04 | 🟡 O sistema deve permitir que o usuário Mestre habilite ou bloqueie granularmente permissões por jogador (movimentação no mapa e rolagem de dados, podendo inclusive solicitar um tipo específico de dado como D20 ou D6). | Must | 🟡 Dado o Jogador B com movimentação travada, quando o Mestre libera apenas "Rolagem de D20" para o Jogador B, então o sistema aceita a rolagem de D20 desse jogador e rejeita qualquer comando de movimento. |
| 🟡 RF-05 | 🟡 O sistema deve validar autoritativamente no servidor todo comando de movimentação (respeitando colisão com obstáculos/limites do mapa e permissão vigente) e toda rolagem de dados (gerando o número aleatório no servidor) antes de transmitir o resultado aos clientes. | Must | 🟡 Dado um comando de movimento enviado para um tile de parede ou com o turno travado, quando chega ao servidor, então o comando é rejeitado com código de erro explícito sem alterar a posição na Mesa Compartilhada. |
| 🟡 RF-06 | 🟡 O sistema deve manter sincronização em tempo real do estado da sessão entre Painel do Mestre, Mesa Compartilhada e celulares conectados, suportando reconexão automática com ressincronização completa (`full state sync`). | Must | 🟡 Dado um jogador que perde sinal de rede por 15 s enquanto o Mestre troca o cenário e muda o turno, quando a conexão retorna, então o celular ressincroniza automaticamente exibindo o estado atual exato em ≤ 5 s. |
| 🟡 RF-07 | 🟡 O sistema deve permitir que o usuário Mestre pause ou encerre a sessão salvando o snapshot atual (cenário ativo, posições dos personagens e marcos atualizados) de volta na campanha. | Must | 🟡 Dado uma sessão em andamento, quando o Mestre aciona "Salvar e Encerrar Sessão", então o estado é persistido na campanha, os clientes recebem aviso de encerramento e a sala é fechada. |

### 6.2 Fluxo Principal (Happy Path)

1. 🟡 O usuário Mestre abre uma campanha e aciona "Iniciar Sessão".
2. 🟡 O sistema cria a sala em modo `LOCKED_NARRATION`, gera o código de 6 caracteres e disponibiliza os acessos do Painel do Mestre e da Mesa Compartilhada.
3. 🟡 Os usuários Jogadores entram pelos celulares usando o link/código e vinculam seus personagens.
4. 🟡 O usuário Mestre conclui a narração inicial e aciona `PLAYER_TURN` para o primeiro jogador (ou `FREE_EXPLORATION` para o grupo).
5. 🟡 O sistema atualiza imediatamente o estado de permissão em todos os clientes conectados.
6. 🟡 Quando o jogador move o personagem ou rola um dado autorizado, o servidor valida o evento, gera o resultado da rolagem e transmite o novo estado para a Mesa Compartilhada, o Painel do Mestre e os celulares.
7. 🟡 O usuário Mestre trava novamente os controles (`LOCKED_NARRATION`) para narrar a consequência, altera o cenário se necessário e, ao final da noite, salva e encerra a sessão.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Remoção ou transferência de personagem desconectado:**
1. 🟡 Um jogador precisa sair da sessão ou troca de aparelho durante o jogo.
2. 🟡 O usuário Mestre visualiza o status "Desconectado" no painel, pode desvincular o token antigo e liberar o personagem para o novo aparelho reconectar na mesma sessão.

**Fluxo Alternativo B — Movimento emergencial pelo Mestre:**
1. 🟡 Um jogador está com dificuldade momentânea no celular ou um NPC precisa ser deslocado durante a cena.
2. 🟡 O usuário Mestre reposiciona o token diretamente pelo Painel do Mestre e o servidor sincroniza a nova coordenada para todos os clientes.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|----|-----------|-----------|------------|
| 🟡 RNF-01 | 🟡 Latência ponta a ponta de eventos em tempo real | 🟡 P95 ≤ 300ms em rede local/banda larga padrão | 🟡 Garante fluidez entre ação no celular e atualização na mesa |
| 🟡 RNF-02 | 🟡 Integridade da aleatoriedade dos dados | 🟡 100% das rolagens calculadas no servidor com gerador criptograficamente seguro | 🟡 Evita manipulação no cliente e garante transparência na mesa |
| 🟡 RNF-03 | 🟡 Tempo de detecção de desconexão (heartbeat) | 🟡 ≤ 10 s | 🟡 Permite ao Mestre ver imediatamente se o celular de um jogador caiu |
| 🟡 RNF-04 | 🟡 Capacidade concorrente no MVP | 🟡 Suporte a ≥ 5 salas simultâneas com até 10 conexões por sala | 🟡 Margem folgada para a meta de 1 a 2 grupos ativos |

---

## 8. Design e Interface

**Componentes afetados:** 🟡 Painel de Controle Ao Vivo do Mestre (barra de modo de sessão, lista de jogadores conectados com status online/offline, controles de travar/liberar turno e solicitar dado, seletor de cenários e marcos).

**Comportamento esperado:**
🟡 O Painel do Mestre prioriza controles grandes e inequívocos (botão de destaque "Travar Tudo / Narração", lista de jogadores com toggles diretos de "Dar Turno", "Liberar Movimento" e "Pedir Dado"), evitando menus aninhados para atender ao perfil iniciante em computador/web.

**Estados da UI:**
- 🟡 Estado vazio: na sala recém-aberta sem jogadores, exibe o código grande, link copiável e contador "0 jogadores conectados — aguardando grupo".
- 🟡 Estado de carregamento: ao iniciar ou encerrar sessão, exibe spinner nos botões de ação evitando abertura duplicada de salas.
- 🟡 Estado de erro: caso a conexão realtime do Mestre oscile, exibe banner vermelho fixo no topo "Conexão perdida — reconectando..." preservando o painel visível.
- 🟡 Estado de sucesso: indica visualmente em verde qual modo está ativo (`Narração Travada`, `Turno de <Nome>` ou `Exploração Livre`) com feedback imediato a cada comando aceito.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
LiveSession {
  id: string                  // identificador único da sessão
  campaign_id: string         // referência à Campaign
  room_code: string           // código curto único de 6 caracteres
  control_mode: string        // LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION
  active_player_id: string    // jogador com turno ativo (quando PLAYER_TURN)
  active_scenario_id: string  // referência ao Scenario2D atual
  status: string              // active | paused | closed
  created_at: timestamp       // abertura da sessão
}

SessionParticipant {
  id: string                  // identificador da participação
  session_id: string          // referência à LiveSession
  character_id: string        // personagem vinculado
  player_token: string        // token de reconexão do celular
  connection_status: string   // online | disconnected
  can_move: boolean           // permissão atual de movimentação
  can_roll_dice: boolean      // permissão atual de rolagem de dados
  requested_dice: string      // tipo de dado solicitado pelo Mestre (opcional, ex.: D20)
  last_seen_at: timestamp     // último heartbeat recebido
}

SessionEvent {
  id: string                  // identificador do evento
  session_id: string          // referência à LiveSession
  type: string                // MODE_CHANGED | MOVE | DICE_ROLL | SCENARIO_CHANGED
  actor_id: string            // quem originou o evento
  payload: object             // detalhes validados do evento
  created_at: timestamp       // timestamp no servidor
}
```

**Migrações necessárias:** 🟡 Sim — criação das estruturas de sessão ativa e log de eventos (⚠️ ABERTO: armazenamento em memória + persistência em banco conforme stack escolhida).

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|-------------|------|------------------------|
| 🟡 Servidor/camada de transporte em tempo real — WebSocket (⚠️ ABERTO: tecnologia a definir) | 🟡 Obrigatória | 🟡 Impede comunicação ao vivo; clientes exibem alerta de reconexão e pausam comandos até restabelecimento do canal |
| 🟡 Gestão de Campanhas e Personagens (interno) | 🟡 Obrigatória | 🟡 Impede carregar campanha inicial ou salvar snapshot ao encerrar a sessão; fallback mantém estado em memória e permite retry de salvamento |
| 🟡 Mesa Compartilhada 2D e Controle Móvel do Jogador (clientes internos) | 🟡 Obrigatória | 🟡 A sessão continua válida no servidor mesmo se a Mesa ou um celular desconectar temporariamente |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---------|---------|----------------------|
| 🟡 EC-01: Jogador envia comando de movimento ou dado com turno travado | 🟡 Latência de rede ou tentativa manual no cliente enquanto `control_mode == LOCKED_NARRATION` | 🟡 O servidor descarta a ação, retorna resposta explícita `ACTION_LOCKED` e força ressincronização do estado de bloqueio no celular do jogador |
| 🟡 EC-02: Dois jogadores tentam mover para a mesma célula simultaneamente | 🟡 Comandos concorrentes em modo `FREE_EXPLORATION` chegando no mesmo milissegundo | 🟡 O servidor processa comandos sequencialmente por sala; o primeiro ocupa o tile válido e o segundo recebe rejeição `TILE_OCCUPIED` permanecendo na posição original |
| 🟡 EC-03: Queda de conexão do Mestre durante a sessão | 🟡 Navegador do Mestre fecha ou perde internet inesperadamente | 🟡 O servidor coloca automaticamente a sessão em modo seguro `LOCKED_NARRATION` após timeout de heartbeat (10 s), informa "Mestre reconectando..." aos clientes e devolve o controle total assim que o Mestre reconecta |
| 🟡 EC-04: Código de sala inválido, expirado ou sala lotada | 🟡 Jogador digita código inexistente, tenta entrar em sessão encerrada ou excede o limite de 8 jogadores | 🟡 O sistema recusa a entrada exibindo mensagem específica ("Código não encontrado", "Sessão já encerrada" ou "Sala cheia") sem expor dados de outras sessões |

---

## 12. Segurança e Privacidade

- 🟡 **Autenticação:** Ações administrativas da sala exigem sessão autenticada do Mestre proprietário; jogadores autenticam-se na sala via código temporário + `player_token` aleatório com alta entropia.
- 🟡 **Autorização:** Separação estrita de papéis no servidor (`HOST_MASTER`, `PLAYER`, `TABLETOP_VIEW`), validada em toda mensagem WebSocket recebida.
- 🟡 **Dados sensíveis:** O código da sala expira ao encerrar a sessão; payloads enviados para `PLAYER` e `TABLETOP_VIEW` filtram completamente campos exclusivos do Mestre.
- 🟡 **Auditoria:** Registro de eventos críticos (`MODE_CHANGED`, `DICE_ROLL`, `SCENARIO_CHANGED`) em `SessionEvent` com timestamp do servidor.

---

## 13. Plano de Rollout

- 🟡 **Estratégia:** Ativação integrada ao fluxo piloto com 1 grupo de teste (Mestre + 3 a 5 celulares + 1 tela compartilhada) simulando travamento, liberação de turnos e reconexão forçada em Wi-Fi e 4G.
- 🟡 **Como reverter (rollback):** Reverter o serviço realtime preservando o formato de snapshot da campanha; sessões ativas durante rollback recebem notificação para reconexão após reinício.
- 🟡 **Monitoramento pós-deploy:** Acompanhar latência P95 de eventos, taxa de reconexões por sessão, rejeições `ACTION_LOCKED` e quedas inesperadas de WebSocket nas primeiras 48h.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---------|---------|------|-------|
| 🟡 OQ-01 | 🟡 ⚠️ ABERTO: Qual tecnologia de tempo real será utilizada (ex.: Socket.IO, WebSockets nativos, Supabase Realtime ou PartyKit)? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-02 | 🟡 ⚠️ ABERTO: O sistema funcionará apenas em rede local (Wi-Fi da sala) ou obrigatoriamente hospedado na internet para permitir jogadores remotos também? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-03 | 🟡 ⚠️ ABERTO: Qual o limite máximo desejado de jogadores simultâneos em uma mesma mesa (padrão proposto: 8)? | 🟡 Baixo | 🟡 Nathan | 🟡 Antes do `/reversa-coding` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---------|--------------------------|---------|
| 🟡 Iniciar toda sessão em `LOCKED_NARRATION` e travar automaticamente se o Mestre cair | 🟡 Iniciar com controles livres para todos | 🟡 Protege o fluxo narrativo e impede que personagens pulem etapas cruciais antes da introdução do Mestre |
| 🟡 Calcular todas as rolagens de dados no servidor | 🟡 Gerar números aleatórios no navegador do celular | 🟡 Garante integridade dos resultados exibidos na Mesa Compartilhada e registro confiável no histórico da sessão |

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
