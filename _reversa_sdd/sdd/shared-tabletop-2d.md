# Spec: Mesa Compartilhada 2D em Pixel Art

> Selo 🟡 PLANEJADO em todos os itens. Derivado de `_reversa_sdd/prd.md` e `_reversa_sdd/personas.md`.

**Versão:** 1.0
**Status:** Rascunho
**Autor:** reversa-spec-sdd
**Data:** 2026-12-03
**Reviewers:** Nathan

---

## 1. Resumo

🟡 Este componente fornece a tela principal compartilhada da mesa de jogo (exibida em monitor, TV ou projetor para todo o grupo), renderizando cenários dinâmicos 2D em pixel art, sprites e movimentação dos personagens em tempo real, indicadores visuais de turno e resultados de rolagens de dados.

---

## 2. Contexto e Motivação

**Problema:**
🟡 O RPG de mesa puramente verbal ou com mapas estáticos torna a experiência excessivamente abstrata para jogadores iniciantes acostumados com jogos digitais, além de exigir longas descrições repetitivas do Mestre para situar onde cada personagem está no ambiente.

**Evidências:**
🟡 Em `ideation.md` e `personas.md`, tanto o Jogador Iniciante quanto o Jogador Experiente dependem da visualização compartilhada do cenário 2D para acompanhar a cena, identificar oportunidades criativas e ver o resultado das jogadas em tempo real.

**Por que agora:**
🟡 A mesa 2D em pixel art é o centro visual da experiência presencial/compartilhada e o ponto de convergência das ações vindas do Mestre e dos celulares dos jogadores.

---

## 3. Goals (Objetivos)

- [ ] 🟡 G-01: Renderizar cenários 2D em pixel art com nitidez (sem borrão por interpolação) a pelo menos 30 FPS estáveis em navegadores desktop modernos.
- [ ] 🟡 G-02: Refletir trocas dinâmicas de cenário, movimentações de personagens e resultados de dados enviados na sessão em até 300ms após o recebimento do evento.
- [ ] 🟡 G-03: Exibir de forma legível a 2 metros de distância (tela compartilhada/TV) qual personagem está com o turno ativo ou se a mesa está em modo de narração travada.
- [ ] 🟡 G-04: Garantir zero exposição de spoilers do Mestre (notas secretas ou ramificações futuras) na tela compartilhada.

**Métricas de sucesso:**
| Métrica | Baseline atual | Target | Prazo |
|---------|---------------|--------|-------|
| 🟡 Taxa de quadros da renderização 2D | 🟡 N/A | 🟡 ≥ 30 FPS (alvo 60 FPS) | 🟡 90 dias |
| 🟡 Tempo de atualização visual após evento em tempo real | 🟡 N/A | 🟡 ≤ 300ms (P95) | 🟡 90 dias |
| 🟡 Tempo de transição entre cenários pré-carregados | 🟡 N/A | 🟡 ≤ 1000ms | 🟡 90 dias |

---

## 4. Non-Goals (Fora do Escopo)

- 🟡 NG-01: Renderização 3D, iluminação volumétrica avançada ou motor de física complexa de plataforma/ação.
- 🟡 NG-02: Exibição de controles privados do Mestre (roteiro completo, botões de IA, spoilers) na mesma visão compartilhada da mesa.
- 🟡 NG-03: Chat de texto ou chamadas de áudio/vídeo embutidas na tela da mesa.
- 🟡 NG-04: Controle direto dos personagens pelo teclado/mouse na tela compartilhada quando a sessão estiver configurada para controles nos celulares.

---

## 5. Usuários e Personas

**Usuário primário:** 🟡 Todos os participantes reunidos ao redor da mesa (Mestre de Campanha, Jogador Iniciante e Jogador Experiente e Improvisador) assistindo à tela principal compartilhada.
**Usuário secundário:** 🟡 Mestre de Campanha, que projeta ou espelha a visão da mesa e comanda as transições de cena e alterações dinâmicas a partir do seu painel.

**Jornada atual (sem a feature):**
1. 🟡 Os jogadores tentam imaginar mentalmente o mapa, posições e obstáculos apenas pela fala do mestre.
2. 🟡 O mestre precisa repetir descrições espaciais e rabiscar mapas improvisados sempre que a cena muda.
3. 🟡 Jogadores novatos perdem a noção de quem está agindo e de como as rolagens impactam o ambiente.

**Jornada futura (com a feature):**
1. 🟡 O mestre abre a visualização da Mesa Compartilhada na TV ou monitor com código/QR visível para entrada dos celulares.
2. 🟡 O cenário 2D em pixel art exibe todos os personagens posicionados e se transforma dinamicamente conforme a narração avança.
3. 🟡 Quando um jogador movimenta o personagem ou rola dados pelo celular, o movimento e o resultado aparecem instantaneamente na mesa compartilhada.

---

## 6. Requisitos Funcionais

### 6.1 Requisitos Principais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| 🟡 RF-01 | 🟡 O sistema deve renderizar o `Scenario2D` ativo da sessão em estilo pixel art (escala inteira/nearest-neighbor), exibindo camadas de terreno, obstáculos, objetos interativos e sprites dos personagens nas coordenadas atuais. | Must | 🟡 Dado um cenário 2D válido com 3 personagens posicionados, quando a Mesa Compartilhada é aberta, então todos os tiles e os 3 sprites são desenhados nas coordenadas exatas sem distorção borrada. |
| 🟡 RF-02 | 🟡 O sistema deve atualizar a posição e a direção do sprite de cada personagem em tempo real assim que receber eventos de movimentação validados pela sessão. | Must | 🟡 Dado um personagem na coordenada (2,3), quando um evento de movimento válido para (3,3) é recebido, então o sprite desloca-se visualmente para (3,3) em ≤ 300ms. |
| 🟡 RF-03 | 🟡 O sistema deve aplicar transições e alterações dinâmicas de cenário comandadas pelo Mestre (troca completa de mapa, revelação/ocultação de elementos, mudança de clima/iluminação de cena ou adição de NPCs/objetos). | Must | 🟡 Dado uma cena ativa na taverna, quando o Mestre dispara a troca para o cenário da floresta ou revela um elemento oculto, então a Mesa Compartilhada reflete a mudança visual em ≤ 1000ms para todos que assistem. |
| 🟡 RF-04 | 🟡 O sistema deve exibir um overlay limpo indicando o estado atual da sessão: nome da cena, status de narração ("Narração do Mestre — Controles Travados") ou destaque visual sobre o personagem cujo turno está liberado. | Must | 🟡 Dado o estado de turno alterado pelo Mestre para "Turno de Aria", quando o evento chega à mesa, então o nome e o sprite de Aria recebem destaque visual imediato e o banner exibe o turno ativo. |
| 🟡 RF-05 | 🟡 O sistema deve exibir uma animação e notificação visual temporária na Mesa Compartilhada sempre que um jogador (ou o Mestre) realizar uma rolagem de dados, mostrando quem rolou, o tipo de dado e o valor final. | Must | 🟡 Dado uma rolagem de D20 com resultado 17 enviada pelo celular de um jogador, quando o evento chega à mesa, então um banner visual exibe nome do personagem, "D20" e "17" por tempo legível (mínimo 4 s). |
| 🟡 RF-06 | 🟡 O sistema deve exibir em modo de espera (lobby) ou sob demanda do Mestre o código da sala e QR Code para que os jogadores conectem seus celulares à mesa. | Must | 🟡 Dado uma sessão recém-aberta sem todos os jogadores conectados, quando a Mesa Compartilhada carrega, então o código alfanumérico e o QR Code aparecem legíveis e podem ser ocultados quando o jogo iniciar. |
| 🟡 RF-07 | 🟡 O sistema deve impedir que dados privados do Mestre (roteiro, ramificações futuras, marcos ocultos, painel de IA) sejam renderizados ou transmitidos na visão da Mesa Compartilhada. | Must | 🟡 Dado a tela da Mesa Compartilhada aberta em rota dedicada, quando se inspeciona a interface renderizada e o payload recebido por essa visão, então nenhuma nota privada do Mestre está presente. |

### 6.2 Fluxo Principal (Happy Path)

1. 🟡 O usuário Mestre aciona "Abrir Tela da Mesa" em uma sessão ativa (em janela separada, TV ou segundo monitor).
2. 🟡 O sistema carrega os assets pixel art do cenário inicial e conecta a Mesa Compartilhada ao canal em tempo real da sessão.
3. 🟡 A plataforma exibe o lobby/cenário inicial com o código da sala e os personagens conectados surgindo no mapa.
4. 🟡 O usuário Mestre oculta o código de entrada, narra a introdução e libera o turno de um jogador.
5. 🟡 O sistema destaca o personagem ativo no mapa 2D, anima sua movimentação e mostra o resultado das rolagens de dados enviadas pelo celular.
6. 🟡 Quando a história avança para um novo local, o Mestre aciona a troca dinâmica de cenário e o sistema transiciona suavemente para o novo mapa 2D.

### 6.3 Fluxos Alternativos

**Fluxo Alternativo A — Ajuste automático de resolução (TV, monitor ultrawide ou notebook):**
1. 🟡 A Mesa Compartilhada é aberta ou redimensionada em proporções diferentes (16:9, 16:10, 4:3).
2. 🟡 O sistema recalcula o zoom e centraliza o mapa 2D preservando a proporção pixel art sem cortar o HUD de turnos e rolagens.

**Fluxo Alternativo B — Modo tela única (Mestre sem segundo monitor):**
1. 🟡 O usuário Mestre utiliza apenas um dispositivo e alterna entre visualização rápida da mesa e painel de controle.
2. 🟡 O sistema mantém o estado visual sincronizado ao retornar para a visualização da mesa sem recarregar a sessão do zero.

---

## 7. Requisitos Não-Funcionais

| ID | Requisito | Valor alvo | Observação |
|----|-----------|-----------|------------|
| 🟡 RNF-01 | 🟡 Taxa de quadros (renderização Canvas/WebGL 2D) | 🟡 ≥ 30 FPS em notebooks comuns | 🟡 Evitar travamentos durante animações de movimento e dados |
| 🟡 RNF-02 | 🟡 Latência de exibição de eventos recebidos | 🟡 ≤ 300ms | 🟡 Garantir sensação imediata entre celular e tela da mesa |
| 🟡 RNF-03 | 🟡 Legibilidade à distância | 🟡 Tipografia de HUD ≥ 24px em 1080p com alto contraste | 🟡 Permite leitura clara em TV ou monitor compartilhado na sala |
| 🟡 RNF-04 | 🟡 Fidelidade visual pixel art | 🟡 Escala `image-rendering: pixelated` / nearest-neighbor em 100% dos sprites e tiles | 🟡 Preserva estética pixel art nítida |

---

## 8. Design e Interface

**Componentes afetados:** 🟡 Viewport Principal 2D (Canvas/Engine 2D), HUD Superior de Cena e Turno, Overlay de Resultado de Dados, Overlay de Entrada na Sala (Código/QR Code), Camada de Efeitos Dinâmicos de Cenário.

**Comportamento esperado:**
🟡 O sistema prioriza pelo menos 85% da área útil da tela para o cenário 2D em pixel art. O HUD ocupa faixas compactas sem obstruir o centro do mapa. Em modo travado pelo Mestre, uma moldura/badge discreto sinaliza "Narração em andamento".

**Estados da UI:**
- 🟡 Estado vazio: exibe tela de boas-vindas em pixel art com nome da campanha, código/QR da sala e lista de jogadores conectados aguardando início.
- 🟡 Estado de carregamento: exibe barra de carregamento dos assets do cenário com nome do local ("Carregando Floresta Sombria...").
- 🟡 Estado de erro: exibe faixa discreta de reconexão ("Reconectando à sessão...") mantendo o último quadro válido congelado sem apagar a tela.
- 🟡 Estado de sucesso: renderização contínua do mapa com transições suaves e destaque claro do turno ativo.

---

## 9. Modelo de Dados

**Entidades novas ou modificadas:**

```
TabletopState {
  session_id: string          // referência à sessão ativa
  active_scenario_id: string  // referência ao Scenario2D atual
  dynamic_overrides: object   // elementos revelados/ocultos, clima, objetos adicionados ao vivo
  tokens: array               // lista de { character_id, sprite_id, x, y, facing, is_active_turn }
  last_dice_roll: object      // { character_name, dice_type, result, timestamp }
  turn_banner_text: string    // texto exibido no HUD (ex.: "Narração do Mestre" ou "Turno de Aria")
  show_join_overlay: boolean  // indica se código/QR de entrada está visível
}
```

**Migrações necessárias:** 🟡 Não — estado efêmero de sessão com snapshot persistido vinculado à `Campaign` quando o Mestre salva o progresso.

---

## 10. Integrações e Dependências

| Dependência | Tipo | Impacto se indisponível |
|-------------|------|------------------------|
| 🟡 Sessão em Tempo Real e Controle de Turnos (interno) | 🟡 Obrigatória | 🟡 Mesa exibe aviso de reconexão e congela último estado recebido até restabelecer sincronização |
| 🟡 Biblioteca de assets 2D pixel art (⚠️ ABERTO: origem/pacote a definir) | 🟡 Obrigatória | 🟡 Fallback para tiles/sprites geométricos em pixel art garantindo que a sessão continue jogável |
| 🟡 Engine de renderização 2D web (⚠️ ABERTO: Canvas nativo, PixiJS ou Phaser) | 🟡 Obrigatória | 🟡 Definida em tempo de build; sem dependência externa em runtime após carregamento dos bundles |

---

## 11. Edge Cases e Tratamento de Erros

| Cenário | Trigger | Comportamento esperado |
|---------|---------|----------------------|
| 🟡 EC-01: Asset de sprite ou tile ausente ou falha de download | 🟡 Imagem de um personagem ou cenário retorna erro HTTP 404 ou timeout | 🟡 O sistema substitui apenas o asset ausente por um placeholder pixel art padrão e exibe aviso discreto no console/painel do Mestre sem travar a renderização da cena |
| 🟡 EC-02: Múltiplas rolagens de dados simultâneas | 🟡 Dois ou mais jogadores rolam dados em intervalo inferior a 2 s | 🟡 O sistema empilha os resultados em fila/lista ordenada (até 4 visíveis simultaneamente) para que nenhum resultado seja sobrescrito antes da leitura |
| 🟡 EC-03: Queda momentânea da conexão WebSocket na tela da mesa | 🟡 Rede Wi-Fi oscila durante a sessão | 🟡 O sistema exibe badge "Reconectando...", tenta reconexão automática com backoff exponencial e solicita sincronização completa do `TabletopState` ao reconectar |
| 🟡 EC-04: Coordenada de personagem fora dos limites após troca de cenário | 🟡 Novo cenário possui grade menor que as coordenadas anteriores de um personagem | 🟡 O sistema reposiciona automaticamente os personagens nos `spawn_points` válidos do novo cenário e notifica o estado atualizado |

---

## 12. Segurança e Privacidade

- 🟡 **Autenticação:** A Mesa Compartilhada é vinculada a uma sessão específica via token/URL de exibição de mesa somente leitura.
- 🟡 **Autorização:** A visão da Mesa Compartilhada possui permissão estritamente de leitura (`read-only`) sobre o estado público da sessão, bloqueando mutações diretas e acesso a notas privadas do Mestre.
- 🟡 **Dados sensíveis:** Nenhum dado sensível ou segredo de API é trafegado para a tela pública da mesa.
- 🟡 **Auditoria:** Logs técnicos de erros de carregamento de assets e desconexões para diagnóstico.

---

## 13. Plano de Rollout

- 🟡 **Estratégia:** Disponibilizar inicialmente com 2 a 3 tilesets pixel art completos (ex.: taverna, floresta, masmorra) e 1 conjunto base de sprites para validar legibilidade e performance com o grupo piloto.
- 🟡 **Como reverter (rollback):** Reverter versão do frontend da mesa mantendo compatibilidade retroativa com o contrato de eventos do `TabletopState`.
- 🟡 **Monitoramento pós-deploy:** Verificar taxa de FPS médio, falhas de carregamento de sprites/tiles e tempo de reconexão nas primeiras sessões piloto (48h).

---

## 14. Open Questions

| # | Pergunta | Impacto | Dono | Prazo |
|---|---------|---------|------|-------|
| 🟡 OQ-01 | 🟡 ⚠️ ABERTO: Qual engine/biblioteca 2D web será usada na implementação (Canvas 2D puro, PixiJS ou Phaser)? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |
| 🟡 OQ-02 | 🟡 ⚠️ ABERTO: Qual pacote ou licença de assets pixel art será adotado na v1 (ex.: packs open-source CC0/itch.io ou assets autorais)? | 🟡 Alto | 🟡 Nathan | 🟡 Antes do `/reversa-coding` |
| 🟡 OQ-03 | 🟡 ⚠️ ABERTO: A Mesa Compartilhada terá suporte a efeitos sonoros/música ambiente na v1 ou ficará apenas visual? | 🟡 Baixo | 🟡 Nathan | 🟡 Antes do `/reversa-plan` |

---

## 15. Decisões Tomadas (Decision Log)

| Decisão | Alternativas consideradas | Racional |
|---------|--------------------------|---------|
| 🟡 Separar a rota da Mesa Compartilhada (somente leitura) do Painel do Mestre | 🟡 Exibir controles do Mestre na mesma tela da mesa | 🟡 Permite projetar a mesa na TV sem revelar spoilers de roteiro, marcos ou opções de IA aos jogadores |
| 🟡 Usar fila visual para múltiplas rolagens de dados | 🟡 Sobrescrever imediatamente o banner anterior | 🟡 Evita perda de leitura quando o grupo rola dados em sequência ou iniciativa conjunta |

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
