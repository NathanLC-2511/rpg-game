# Spec: Controle Móvel do Jogador

> Selo 🟡 PLANEJADO em todos os itens. Derivado de `_reversa_sdd/prd.md` e `_reversa_sdd/personas.md`.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-03
**Reviewers:** Nathan

---

## 1. Resumo

🟡 Este componente oferece a interface web responsiva acessada no navegador do celular de cada jogador durante a sessão, exibindo com clareza o status do turno (travado ou liberado), a ficha resumida do personagem, o controle direcional de movimentação (quando autorizado) e o módulo de rolagem de dados — mantendo a comunicação das ações narrativas falada diretamente ao Mestre.

---

## 2. Contexto e Motivação

**Problema:**
🟡 Jogadores iniciantes acostumados com jogos digitais sentem dificuldade para acompanhar quando é sua vez de agir e como interagir no RPG de mesa, enquanto controles excessivamente complexos no celular roubam a atenção da mesa compartilhada e tiram a magia da conversa presencial com o Mestre.

**Evidências:**
🟡 Nas jornadas confirmadas em `personas.md`, o usuário deixou explícito que no turno o jogador **fala ao Mestre o que deseja fazer** (preservando improviso e conversa de mesa), utilizando o celular para entrar na sessão, acompanhar o sinal de turno, movimentar o personagem quando liberado e rolar os dados.

**Por que agora:**
🟡 O controle no celular é o ponto de contato direto das duas personas de jogadores (Iniciante e Experiente) e precisa ser imediato, sem exigir instalação de aplicativo nativo.

---

## 3. Goals (Objetivos)

- [ ] 🟡 G-01: Permitir que um jogador entre na sessão pelo navegador do celular via link/QR ou código em até 30 s, sem instalação de aplicativo.
- [ ] 🟡 G-02: Tornar inequívoco o estado do turno (travado vs. liberado) em menos de 1 s de leitura visual na tela do celular.
- [ ] 🟡 G-03: Permitir movimentação do personagem no mapa 2D e rolagem de dados padrão (D4, D6, D8, D10, D12, D20) com resposta tátil/visual em até 200ms após o toque.
- [ ] 🟡 G-04: Manter 100% da interface utilizável com uma mão em telas de smartphones a partir de 360px de largura.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---------|---------------|--------|-------|
| 🟡 Tempo para entrar na sala pelo celular via link/código | 🟡 N/A | 🟡 ≤ 30 s | 🟡 90 dias |
| 🟡 Tempo de resposta visual ao toque no D-pad ou dado | 🟡 N/A | 🟡 ≤ 200ms | 🟡 90 dias |
| 🟡 Taxa de jogadores que conseguem usar o controle sem ajuda técnica | 🟡 N/A | 🟡 ≥ 95% na primeira sessão | 🟡 90 dias |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Menu de seleção automática de ações narrativas (como árvore de diálogos ou botões de habilidades complexas que substituam falar com o Mestre).
- 🟡 NG-02: Aplicativo nativo publicado na App Store ou Google Play na v1 (acesso estritamente via navegador móvel).
- 🟡 NG-03: Espelhamento completo do mapa 2D em alta resolução no celular competindo com a Mesa Compartilhada.
- 🟡 NG-04: Chat privado de texto entre jogadores ou envio de mensagens secretas durante a sessão na v1.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 Jogador Iniciante — sem experiência em RPG de mesa, intermediário/avançado em jogos digitais; precisa de clareza absoluta sobre quando agir e como rolar dados.
**Usuário secundário:** 🟡 Jogador Experiente e Improvisador — intermediário/avançado em RPG e avançado em jogos digitais; usa o controle para posicionar o personagem e rolar dados solicitados sem perder ritmo da improvisação.

**Jornada atual (sem a feature):**
1. 🟡 O jogador iniciante depende de fichas em papel cheias de números e fica inseguro sobre qual dado pegar ou quando é sua vez.
2. 🟡 A falta de retorno visual imediato desconecta o jogador acostumado com controles de jogos digitais.

**Jornada futura (com a feature):**
1. 🟡 O jogador aponta a câmera para o QR Code na Mesa Compartilhada (ou digita o código no navegador) e entra em segundos.
2. 🟡 Durante a narração do Mestre, a tela do celular mostra claramente o cadeado "Aguarde — Narração do Mestre".
3. 🟡 Quando o Mestre libera o turno, o celular destaca "É a sua vez! Fale sua ação ao Mestre", libera o direcional de movimento (se permitido) e destaca o botão de rolagem de dados.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| 🟡 RF-01 | 🟡 O sistema deve permitir que o usuário Jogador acesse a sessão pelo navegador móvel via URL direta (QR Code) ou inserindo o código de 6 caracteres na tela inicial, selecionando ou criando seu personagem antes de abrir o controle. | Must | 🟡 Dado um celular com navegador moderno (Chrome/Safari mobile), quando o jogador abre o link da sessão e confirma seu personagem, então o controle móvel carrega conectado à sala em ≤ 30 s. |
| 🟡 RF-02 | 🟡 O sistema deve exibir no topo da tela móvel um indicador visual de alto contraste refletindo em tempo real o estado do turno: travado (`Narração do Mestre`), aguardando outro jogador (`Turno de <Outro>`) ou ativo (`Sua vez — Fale sua ação ao Mestre`). | Must | 🟡 Dado o Mestre alterando o turno para o Jogador A, quando o evento é recebido, então a tela do Jogador A exibe o estado ativo em destaque enquanto a tela do Jogador B exibe `Turno de <Jogador A>` com controles bloqueados. |
| 🟡 RF-03 | 🟡 O sistema deve disponibilizar controles direcionais de movimentação (cima, baixo, esquerda, direita) ativos somente quando a permissão `can_move` estiver liberada pelo Mestre, desabilitando visualmente os botões quando bloqueados. | Must | 🟡 Dado `can_move == true`, quando o jogador toca na seta "Direita", então o sistema envia o comando de movimento para o servidor e reflete a movimentação na Mesa Compartilhada; dado `can_move == false`, toques no direcional não disparam comandos. |
| 🟡 RF-04 | 🟡 O sistema deve disponibilizar um seletor e botão de rolagem de dados (D4, D6, D8, D10, D12, D20) ativo somente quando `can_roll_dice` estiver liberado, destacando automaticamente o tipo de dado quando o Mestre enviar uma solicitação específica (`requested_dice`). | Must | 🟡 Dado o Mestre solicitando um D20 para o jogador, quando o evento chega ao celular, então o botão "Rolar D20" é destacado; ao tocar, o resultado calculado pelo servidor é exibido no celular e na Mesa Compartilhada. |
| 🟡 RF-05 | 🟡 O sistema deve exibir um cartão compacto e consultável com o sprite, nome, arquétipo, atributos básicos e traço narrativo do personagem do usuário Jogador. | Must | 🟡 Dado um jogador conectado ao controle móvel, quando consulta o resumo da ficha na mesma tela ou aba inferior, então visualiza nome, sprite e todos os atributos atualizados do seu personagem. |
| 🟡 RF-06 | 🟡 O sistema deve apresentar um lembrete curto contextualizado para iniciantes quando o turno é liberado ("Conte ao Mestre o que seu personagem faz e role o dado se ele pedir"), sem bloquear o acesso ao direcional ou aos dados. | Should | 🟡 Dado um jogador recebendo o turno ativo, quando a tela transita para o estado liberado, então a dica contextual aparece legível sem exigir clique extra para fechar. |
| 🟡 RF-07 | 🟡 O sistema deve impedir o envio duplicado de rolagens de dados ou comandos repetidos por toque acidental aplicando cooldown visual curto (ex.: 1000ms para dados, 150ms para passos). | Must | 🟡 Dado um jogador tocando duas vezes seguidas em "Rolar D20" em 300ms, então o sistema envia apenas 1 solicitação de rolagem ao servidor e exibe o resultado correspondente. |

### 6.2 Fluxo Principal (Happy Path)

1. 🟡 O usuário Jogador escaneia o QR Code na Mesa Compartilhada ou acessa a URL e digita o código da sala no navegador do celular.
2. 🟡 O sistema solicita seleção/criação guiada do personagem e conecta o celular ao canal em tempo real da sessão.
3. 🟡 O sistema apresenta o controle móvel em estado travado enquanto o Mestre narra a abertura da cena.
4. 🟡 O Mestre libera o turno e/ou a movimentação do jogador; o celular atualiza o banner de estado e ativa os botões autorizados.
5. 🟡 O usuário Jogador movimenta seu personagem com o D-pad (quando liberado), comunica verbalmente ao Mestre a ação que deseja realizar e toca no botão do dado solicitado.
6. 🟡 O sistema exibe o valor retornado pelo servidor no celular em sincronia com a Mesa Compartilhada.
7. 🟡 O Mestre conclui o turno e trava os controles; a tela móvel retorna imediatamente ao estado de espera.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Tela do celular apagada (bloqueio de tela durante a sessão):**
1. 🟡 O jogador bloqueia a tela do smartphone por alguns minutos enquanto outros jogadores agem e depois desbloqueia.
2. 🟡 O sistema detecta o retorno do foco da aba (`visibilitychange`), reconecta automaticamente usando o `player_token` salvo e ressincroniza o estado exato do turno e da ficha.

**Fluxo Alternativo B — Uso em orientação paisagem ou tablet:**
1. 🟡 O jogador gira o smartphone ou acessa por um tablet.
2. 🟡 O sistema reorganiza o layout colocando o D-pad à esquerda e os controles de dados/ficha à direita preservando áreas de toque mínimas de 48x48px.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|----|-----------|-----------|------------|
| 🟡 RNF-01 | 🟡 Responsividade e área de toque mobile | 🟡 Botões interativos ≥ 48x48px em telas a partir de 360x640px | 🟡 Conforto para uso com o polegar e prevenção de toques errados |
| 🟡 RNF-02 | 🟡 Tempo de carregamento inicial no celular | 🟡 First Contentful Paint ≤ 2000ms em conexão 4G | 🟡 Entrada sem fricção pelo navegador móvel |
| 🟡 RNF-03 | 🟡 Compatibilidade de navegadores móveis | 🟡 100% funcional nas últimas 2 versões de Chrome (Android) e Safari (iOS) | 🟡 Cobre a ampla maioria dos smartphones usados na mesa |
| 🟡 RNF-04 | 🟡 Economia de bateria e prevenção de zoom acidental | 🟡 Desabilitar double-tap zoom nos botões do D-pad e manter consumo reduzido quando em espera | 🟡 Sessões de RPG duram 2 a 4 horas contínuas |

---

## 8. Design e Interface

**Componentes afetados:** 🟡 Tela de Entrada na Sala (Mobile), Barra de Status do Turno, Controle Direcional (D-pad 4 direções), **Aba Própria de Dados** (com abas internas `Mesa` — grade 4+3 de ícones SVG poliédricos `d4..d100`, controles `1d`/`+0` e overlay central de resultado sem animação 3D pesada — e `Histórico` separado da tela principal, conforme `questions.md#observacao-1` validada em 2026-12-04), Cartão/Gaveta de Ficha do Personagem.

**Comportamento esperado:**
🟡 A interface segue estética alinhada ao pixel art com alto contraste. Quando bloqueada pelo Mestre, os botões de movimento e dados ficam visualmente escurecidos com ícone de cadeado, deixando impossível confundir estado travado com liberado. Quando o turno é liberado, opcionalmente aciona feedback leve (vibração curta se suportado pelo dispositivo).

**Estados da UI:**
- 🟡 Estado vazio: tela limpa com campo de código de 6 dígitos e botão "Entrar na Mesa".
- 🟡 Estado de carregamento: exibe "Conectando à mesa..." ou animação curta enquanto aguarda resultado da rolagem de dado do servidor.
- 🟡 Estado de erro: exibe faixa no topo "Sem conexão — reconectando..." desabilitando ações até restabelecer o canal, sem redirecionar o usuário para fora da tela.
- 🟡 Estado de sucesso: exibe resultado destacado da rolagem de dado (ex.: `D20 → 18`) e confirmação imediata de estado do turno.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
MobileControllerState {
  session_id: string          // referência à LiveSession
  player_token: string        // token salvo no localStorage para reconexão
  character_summary: object   // { id, name, archetype, sprite_id, attributes, notes }
  turn_status: string         // LOCKED | WAITING_OTHER | MY_TURN | FREE_EXPLORATION
  active_turn_label: string   // texto descritivo do turno atual
  can_move: boolean           // habilita D-pad
  can_roll_dice: boolean      // habilita botões de dados
  requested_dice: string      // tipo de dado destacado (opcional)
  last_roll_result: object    // último resultado retornado pelo servidor
  connection_state: string    // connected | reconnecting | disconnected
}
```

**Migrações necessárias:** 🟡 Não — estado de apresentação no cliente hidratado pela Sessão em Tempo Real, com apenas `player_token` e `session_id` persistidos no armazenamento local do navegador.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|-------------|------|------------------------|
| 🟡 Sessão em Tempo Real e Controle de Turnos (interno) | 🟡 Obrigatória | 🟡 Controle entra em modo somente visualização com aviso de reconexão e bloqueia envio de comandos até reconectar |
| 🟡 Gestão de Campanhas e Personagens (interno) | 🟡 Obrigatória | 🟡 Impede criar novo personagem no momento da entrada; personagens já vinculados continuam exibindo o snapshot em cache da sessão |
| 🟡 API de vibração do navegador (`navigator.vibrate`) | 🟡 Opcional | 🟡 Degradação silenciosa mantendo 100% da sinalização visual (iOS Safari não suporta vibração web) |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---------|---------|----------------------|
| 🟡 EC-01: Perda de foco ou suspensão da aba pelo sistema operacional do celular | 🟡 Jogador recebe ligação, troca de app ou tela apaga por vários minutos | 🟡 Ao retornar à aba, o cliente valida a conexão, executa reconexão automática usando o `player_token` e atualiza toda a UI com o estado corrente da sessão |
| 🟡 EC-02: Toque repetido frenético no D-pad ou no botão de dado | 🟡 Jogador toca várias vezes no botão durante oscilação de rede | 🟡 O sistema aplica debounce/cooldown local (150ms movimento, 1000ms rolagem) e aguarda confirmação do servidor antes de liberar nova rolagem |
| 🟡 EC-03: Comando rejeitado pelo servidor por colisão ou trava simultânea | 🟡 Jogador toca para mover exatamente no instante em que o Mestre trava a mesa ou tenta entrar em parede | 🟡 O sistema exibe feedback discreto de bloqueio ("Movimento bloqueado" ou "Controles travados pelo Mestre") e sincroniza o estado dos botões sem erro fatal |
| 🟡 EC-04: Timeout de comunicação ou servidor indisponível ao rolar dado | 🟡 Servidor não responde em > 5000ms após o toque no botão de rolagem | 🟡 O sistema cancela o estado de carregamento infinito, exibe "Falha ao enviar rolagem — tente novamente" e restaura o botão caso o turno ainda esteja liberado |

---

## 12. Segurança e Privacidade

- 🟡 **Autenticação:** Acesso via código de sessão + `player_token` gerado pelo servidor; não exige criação de conta ou senha para jogar na mesa.
- 🟡 **Autorização:** O controle móvel pode enviar comandos exclusivamente para o `character_id` associado ao seu `player_token` e somente quando autorizado pelo servidor.
- 🟡 **Dados sensíveis:** Nenhum dado pessoal sensível é coletado no celular; o `player_token` é limitado à sessão e descartável ao encerrar a sala.
- 🟡 **Auditoria:** Comandos enviados pelo controle móvel são registrados no log da sessão pelo servidor (não no cliente).

---

## 13. Plano de Rollout

- 🟡 **Estratégia:** Testar inicialmente com 3 a 5 smartphones reais (Android e iOS) no grupo piloto, avaliando legibilidade do estado travado/liberado, ergonomia do D-pad e comportamento após bloqueio de tela.
- 🟡 **Como reverter (rollback):** Reverter o bundle web mobile mantendo compatibilidade com os eventos da Sessão em Tempo Real; jogadores apenas recarregam a página mantendo a reconexão pelo `player_token`.
- 🟡 **Monitoramento pós-deploy:** Observar taxa de erros em navegadores Safari/Chrome mobile, frequência de reconexões após suspensão de tela e tempo de resposta dos comandos nas primeiras 48h.

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---------|---------|------|-------|
| 🟡 OQ-01 | 🟡 ⚠️ ABERTO: Além dos dados poliédricos padrão (D4, D6, D8, D10, D12, D20), o jogador poderá rolar múltiplos dados de uma vez (ex.: 2D6) com modificador na v1? | 🟡 Médio | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-02 | 🟡 ⚠️ ABERTO: O controle móvel deve usar Wake Lock (manter a tela do celular acesa durante a sessão) opcionalmente ou respeitar o bloqueio normal do aparelho? | 🟡 Baixo | 🟡 Nathan | 🟡 Antes do `/reversa-coding` |
| 🟡 OQ-03 | 🟡 ⚠️ ABERTO: Quando o Mestre liberar movimentação, o movimento no D-pad será passo a passo em grade (tile por tile) ou contínuo (segurar botão)? | 🟡 Médio | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---------|--------------------------|---------|
| 🟡 Manter ações narrativas faladas ao Mestre e limitar o celular a turno, movimentação, ficha e dados | 🟡 Criar botões de ações pré-programadas no celular | 🟡 Decisão explícita do usuário na etapa de personas para preservar a essência do RPG de mesa e a liberdade de improviso |
| 🟡 Entrada sem cadastro obrigatório (link/QR + código) | 🟡 Exigir login com conta para cada jogador | 🟡 Elimina fricção na roda de amigos e facilita a adesão de jogadores iniciantes |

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

- **Score Total:** 95.0/100 — ⭐ Excelente — Pronta para implementação
- **Iterações:** 1
- **Breakdown:** Completude 100% (30.0/30) | Testabilidade 88% (22.0/25) | Clareza 90% (18.0/20) | Escopo 100% (15.0/15) | Edge Cases 100% (10.0/10)
- **Gaps críticos:** Nenhum
- **Sugestões:** Substituir termo vago `"alguns"` (em "por alguns minutos") por faixa numérica se desejar 100/100.
