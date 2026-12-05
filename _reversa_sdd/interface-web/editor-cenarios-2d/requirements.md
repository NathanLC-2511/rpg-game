# Editor de Cenários 2D e Renderizador Canvas

> Especificação de requisitos da sub-unit `interface-web/editor-cenarios-2d` (componentes `apps/web/src/components/PixelMapCanvas.tsx` e `apps/web/src/components/ScenarioEditorCanvas.tsx`, acionados pela aba de cenários em `apps/web/src/pages/CampaignPrepPage.tsx` e reutilizados na visualização ao vivo em `apps/web/src/pages/LiveSessionPage.tsx`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Fornece o motor visual 2D em HTML5 Canvas (`PixelMapCanvas`) e o editor interativo de mapas híbridos (`ScenarioEditorCanvas`) para o Mestre criar, editar e pré-visualizar cenários em grade pixel art (`tilemap`) ou imagem personalizada com grade lógica (`image_grid`) (`PixelMapCanvas.tsx:24-239`, `ScenarioEditorCanvas.tsx:24-473`, `adrs/006-canvas2d-sprites-procedurais.md`, `adrs/009-cenarios-hibridos-e-upload.md`). 🟢 Concentra o pipeline de renderização em 7 camadas, ferramentas de pintura/marcação sobre a grade, upload pré-validado de imagem de fundo, redimensionamento destrutivo da matriz e submissão completa para a API REST de cenários. 🟢

## Responsabilidades

- Renderizar qualquer `Scenario2D` em Canvas 2D nativo com `imageSmoothingEnabled = false` e nitidez pixel art (`.pixel-canvas`), compondo 7 camadas na ordem: fundo (`image_grid` ou `tilemap` procedural), obstáculos lógicos, pontos de entrada (`spawnPoints`), elementos dinâmicos reveláveis, grade, tokens (personagens/NPCs) e overlay de atmosfera (`PixelMapCanvas.tsx:52-201`, `index.css:11-14`). 🟢
- Traduzir cliques (`onMouseDown`) e arrastes (`onMouseMove` com botão pressionado) sobre o canvas responsivo em coordenadas discretas `(x, y)` da grade, invocando os callbacks `onCellClick` e `onCellDrag` (`PixelMapCanvas.tsx:203-236`). 🟢
- Disponibilizar ao Mestre um editor de cenários híbridos com ferramentas de pintura de terreno (`tile`), marcação de obstáculos (`obstacle`), pontos de entrada (`spawn`) e elementos reveláveis (`dynamic`), além de lista para remoção rápida de elementos dinâmicos (`ScenarioEditorCanvas.tsx:22,95-140,351-470`). 🟢
- Gerenciar a alternância entre os modos `tilemap` (temas `tavern`, `forest`, `dungeon`) e `image_grid` (tema `custom` + upload de imagem PNG/JPG/WEBP até 5 MB via `masterApi.uploadScenarioImage`) (`ScenarioEditorCanvas.tsx:142-162,255-289,317-349`). 🟢
- Redimensionar a grade dentro dos limites `6..40 × 6..30`, expandindo/recortando `layers.ground` e filtrando obstáculos, elementos dinâmicos e spawns fora das novas dimensões (`ScenarioEditorCanvas.tsx:80-93`). 🟢
- Validar localmente campos obrigatórios e persistir criação (`POST`) ou edição (`PATCH`) do cenário via `masterApi.createScenario` / `masterApi.updateScenario` (`ScenarioEditorCanvas.tsx:164-203`). 🟢

## Regras de Negócio

- **Ordem fixa das 7 camadas no `PixelMapCanvas`:** a renderização desenha estritamente na sequência: (1) fundo (`bgImage` em `image_grid` ou tiles procedurais de `TILESET_THEMES`), (2) `layers.obstacles`, (3) `spawnPoints` se `showHiddenForMaster`, (4) `layers.dynamicElements` respeitando `elementVisibility[el.id] ?? el.visible` e `showHiddenForMaster`, (5) grade se `showGrid`, (6) `tokens` com `token.visible === true`, e (7) overlay de atmosfera (`atmosphere ?? scenario.layers.atmosphere ?? 'default'`) (`PixelMapCanvas.tsx:64-200`). 🟢
- **Fallback visual de imagem ausente ou em carregamento:** em `mode === 'image_grid'`, enquanto `bgImage` for `null` (antes do `onload`, sem `backgroundImageUrl` ou após `onerror`), `PixelMapCanvas` cai no ramo `else` e desenha tiles procedurais usando `TILESET_THEMES[scenario.tilesetTheme] || TILESET_THEMES.tavern` (`PixelMapCanvas.tsx:40-50,65-90`). 🟢
- **Visibilidade de segredos controlada no cliente (ACH-02 / ACH-15):**
  - `spawnPoints` só são desenhados se `showHiddenForMaster` for `true` (valor padrão da prop: `true`); elementos dinâmicos com `isVisible === false` são desenhados com `globalAlpha = 0.45`, borda `#f59e0b` e símbolo `'?'` quando `showHiddenForMaster === true`, e omitidos quando `false` (`PixelMapCanvas.tsx:29,104-138`). 🟢
  - Tokens ignoram `showHiddenForMaster` e são filtrados apenas por `if (!token.visible) continue`, o que impede renderizar NPCs ocultos mesmo na visão do Mestre caso algum token `visible: false` seja enviado (`PixelMapCanvas.tsx:159-160`). 🟢
  - No estado atual do código legado, a confidencialidade de elementos secretos e `spawnPoints` depende exclusivamente dessa flag no cliente, pois o backend envia `activeScenario` e `dynamicOverrides.npcs` completos no estado público (ACH-02, ACH-15). **Decisão validada para evolução/reimplementação:** filtrar no servidor `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis em `SessionEngine.getPublicState()`, mantendo os dados completos apenas em `MasterSessionState` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]`). 🟢
- **Destaque visual e sprites procedurais dos tokens (ADR-006):** cada token usa paleta (`primaryColor`, `secondaryColor`, `accentColor`) de `SPRITE_CATALOG` (fallback `hero-knight`), não renderiza `sprite.icon` no canvas, trunca o nome em 8 caracteres (`token.name.slice(0, 8)`), e exibe moldura de 3 px verde (`#22c55e`) quando `token.isActiveTurn === true` (com precedência sobre seleção) ou âmbar (`#f59e0b`) quando `selectedTokenId === token.id` (`PixelMapCanvas.tsx:161-186`). 🟢
- **Comportamento diferenciado por ferramenta entre clique e arraste:**
  - `tile` (apenas em `mode === 'tilemap'`): pinta `ground[y][x] = selectedTileId` tanto no clique quanto no arraste (`ScenarioEditorCanvas.tsx:96-101`). 🟢
  - `obstacle`: no clique alterna (adiciona `{ x, y, type: 'wall' }` ou remove existente); no arraste (`isDrag === true`) apenas adiciona, nunca remove obstáculos já marcados (`ScenarioEditorCanvas.tsx:103-112`). 🟢
  - `spawn`: atua apenas no clique (`!isDrag`), alternando `{ x, y, label: 'Spawn N' }` na célula (`ScenarioEditorCanvas.tsx:114-121`). 🟢
  - `dynamic`: atua apenas no clique (`!isDrag`), alternando elemento na célula; ao criar, gera `id = 'el-${Date.now()}-${x}-${y}'`, usa `newElementLabel.trim() || 'Elemento Secreto'`, `icon = newElementIcon` e nasce **sempre oculto** (`visible: false`) (`ScenarioEditorCanvas.tsx:123-139`). 🟢
- **Sem controle de visibilidade inicial ou atmosfera no editor (legado) vs. evolução validada:** no estado atual do código legado, o editor não oferece controle para criar/editar um elemento dinâmico já visível (`visible: true`) nem para definir `layers.atmosphere` (apenas preserva `initialScenario?.layers.atmosphere || 'default'`) (`ScenarioEditorCanvas.tsx:73,134,188`). **Decisão validada para evolução/reimplementação:** permitir configurar `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) dos elementos dinâmicos diretamente no editor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). 🟢
- **Coerência de modo, tema e ferramenta:**
  - Selecionar `Grade Pixel Art` (`tilemap`) redefine `tilesetTheme` de `'custom'` para `'tavern'` e troca `tool` para `'tile'`; apenas os temas `'tavern'`, `'forest'` e `'dungeon'` são selecionáveis nesse modo (`ScenarioEditorCanvas.tsx:260-264,320`). 🟢
  - Selecionar `Imagem + Grade` (`image_grid`) ou concluir upload de imagem força `mode = 'image_grid'`, `tilesetTheme = 'custom'` e `tool = 'obstacle'` (`ScenarioEditorCanvas.tsx:153-156,275-279`). 🟢
- **Upload pré-validado no cliente:** `handleImageUpload` restringe o seletor de arquivos a `image/png,image/jpeg,image/webp`, rejeita arquivos `> 5 * 1024 * 1024` bytes antes da requisição com mensagem `'A imagem selecionada excede o limite de 5 MB.'` e envia via `masterApi.uploadScenarioImage` (timeout de 15 s) (`ScenarioEditorCanvas.tsx:142-162,346`, `client.ts:141-149`). 🟢
- **Redimensionamento com recorte imediato:** `handleResize` aplica clamp `6..40` em largura e `6..30` em altura, reconstrói `ground` preenchendo novas células com `0` (`prev[y]?.[x] ?? 0`), e descarta permanentemente obstáculos, elementos dinâmicos e spawns com `x >= w || y >= h` (`ScenarioEditorCanvas.tsx:80-93`). 🟢
- **Validações e garantia de spawn ao salvar:** `handleSave` exige `name.trim().length >= 2` e, em `image_grid`, `backgroundImageUrl` preenchido; se o usuário apagou todos os `spawnPoints`, restaura automaticamente `[{ x: 1, y: 1, label: 'Entrada' }]` no payload enviado (`ScenarioEditorCanvas.tsx:164-191`). 🟢
- **Ausência de persistência em `localStorage` para o editor no legado vs. evolução validada (ADR-011):** no estado atual do código legado, diferentemente de `CampaignsPage` e `CampaignPrepPage`, `ScenarioEditorCanvas` **não** usa `draftStorage.ts` (`saveDraft`/`loadDraft`/`clearDraft`); em caso de timeout de 5 s na requisição, `client.ts:52` lança `ApiError(408, 'TIMEOUT', 'A solicitação excedeu 5 segundos. Seus dados foram preservados localmente.')`, exibida no banner de erro, porém o mapa só permanece em estado React em memória e é perdido ao clicar em "Voltar", trocar de aba ou recarregar o navegador (`ScenarioEditorCanvas.tsx:193-202`, `client.ts:51-53`). **Decisão validada para evolução/reimplementação:** implementar `draftStorage` real no `ScenarioEditorCanvas` e manter a mensagem de timeout afirmando preservação local somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). 🟢
- **Inicialização de `ground` em cenário editado com matriz vazia:** ao editar um `initialScenario` cuja matriz `layers.ground` venha vazia, `ScenarioEditorCanvas` chama `createEmptyGroundGrid(16, 12, 0)` com dimensões fixas em vez de `(gridWidth, gridHeight)` (`apps/web/src/components/ScenarioEditorCanvas.tsx:41-45`). 🟢
- **Clamping imediato em `<input type="number">` durante digitação:** digitar manualmente na largura/altura (ex.: apagar o valor gera `Number('') === 0`) aciona `onChange → handleResize(0, ...)` → clamp para `6`, filtrando e descartando obstáculos, elementos e spawns em colunas/linhas `>= 6` antes de o usuário terminar de digitar (`apps/web/src/components/ScenarioEditorCanvas.tsx:80-93,294-313`). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Renderizar cenário 2D em Canvas com pipeline determinístico de 7 camadas e pixel art sem suavização (`PixelMapCanvas`) 🟢 | Must | Canvas dimensionado em `gridWidth * tileSize × gridHeight * tileSize` com `imageSmoothingEnabled = false`, exibindo fundo (`tilemap`/`image_grid`), obstáculos, spawns (Mestre), elementos dinâmicos, grade, tokens e atmosfera na ordem especificada. |
| RF-02 | Mapear clique e arraste de mouse em células `(x, y)` válidas da grade respeitando escala responsiva do canvas 🟢 | Must | `resolveCell` converte `(clientX, clientY)` usando `canvas.width / rect.width` e `canvas.height / rect.height`, acionando `onCellClick` no `mousedown` e `onCellDrag` durante `mousemove` ativo. |
| RF-03 | Disponibilizar ferramentas de edição de terreno (`tile`), obstáculo (`obstacle`), spawn (`spawn`) e elemento revelável (`dynamic`) 🟢 | Must | Cada ferramenta modifica a respectiva camada conforme regra de clique/arraste; lista auxiliar permite remover elementos dinâmicos por ID. |
| RF-04 | Alternar modo (`tilemap` ↔ `image_grid`), tema de tileset (`tavern`/`forest`/`dungeon`/`custom`) e enviar imagem de fundo validada (≤ 5 MB) 🟢 | Must | Upload chama `POST /api/uploads/scenario-image` (timeout 15 s) e força `mode = 'image_grid'`, `tilesetTheme = 'custom'`, `tool = 'obstacle'`; arquivo > 5 MB é bloqueado localmente. |
| RF-05 | Redimensionar grade (`6..40 × 6..30`) preservando sobreposição e recortando itens fora dos novos limites 🟢 | Must | `handleResize` aplica clamp `6..40 × 6..30`, reconstrói `ground` com preenchimento `0` e filtra `obstacles`, `dynamicElements` e `spawnPoints` fora de `[0, w) × [0, h)`. |
| RF-06 | Validar e persistir cenário em modo criação (`POST`) ou edição (`PATCH`) notificando o componente pai 🟢 | Must | Valida nome ≥ 2 chars e imagem obrigatória em `image_grid`, garante ≥ 1 spawn point, chama `createScenario` ou `updateScenario` e aciona `onSaved(res.scenario)`. |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Usabilidade / Renderização | Renderização pixel art sem borramento via `ctx.imageSmoothingEnabled = false` e classe CSS `.pixel-canvas` (`image-rendering: pixelated; crisp-edges`) | `apps/web/src/components/PixelMapCanvas.tsx:62,219`, `apps/web/src/index.css:11-14` | 🟢 |
| Performance / Rede | Timeout HTTP de `5000 ms` para criação/edição de cenários e `15000 ms` para upload de imagem via `AbortController` | `apps/web/src/api/client.ts:11,25-27,124-149` | 🟢 |
| Confiabilidade / Validação | Pré-validação de tamanho de arquivo (`<= 5 MB`) no cliente antes de abrir requisição multipart | `apps/web/src/components/ScenarioEditorCanvas.tsx:146-149` | 🟢 |
| Segurança (Lacuna) | Ocultação de `spawnPoints` e `dynamicElements` não revelados depende do flag de UI `showHiddenForMaster` (padrão `true`) sobre payload completo | `apps/web/src/components/PixelMapCanvas.tsx:29,104,121-122` | 🟢 |
| Acessibilidade (Ausente) | Canvas interativo depende exclusivamente de eventos de mouse (`onMouseDown`/`onMouseMove`/`onMouseUp`/`onMouseLeave`); sem suporte a toque (`touch*`), teclado ou `aria-label` | `apps/web/src/components/PixelMapCanvas.tsx:217-236` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Renderização em 7 camadas e visibilidade de elementos no PixelMapCanvas (feliz e ocultação)
Dado um Scenario2D em modo "tilemap" com tema "tavern", 1 obstáculo, 1 spawnPoint, 1 elemento dinâmico oculto (visible: false), 1 token com isActiveTurn: true e atmosphere "night"
Quando PixelMapCanvas renderiza com showHiddenForMaster = true e showGrid = true
Então o canvas desenha fundo procedural do tema "tavern", obstáculo com borda "#ef4444", spawn "SP" tracejado em "#38bdf8", elemento dinâmico com opacidade 0.45 e símbolo "?", grade, token com borda verde "#22c55e" e nome truncado em até 8 caracteres, e overlay "rgba(15, 23, 42, 0.42)"

Dado o mesmo cenário renderizado com showHiddenForMaster = false e elementVisibility vazio
Quando o efeito de renderização do PixelMapCanvas executa
Então nenhum spawnPoint "SP" nem elemento dinâmico oculto é desenhado no canvas

# Fluxo 2: Pintura e redimensionamento no editor (feliz e recorte)
Dado ScenarioEditorCanvas aberto para um novo cenário em modo "tilemap" (16x12) com ferramenta "obstacle"
Quando o Mestre clica em (10, 8) e depois arrasta por (10, 8) e (11, 8)
Então (10, 8) e (11, 8) ficam marcados como obstáculos (arraste não remove o obstáculo existente em (10, 8))
E quando o Mestre reduz a largura da grade para 10 (handleResize(10, 12))
Então os obstáculos em (10, 8) e (11, 8) são removidos automaticamente e a matriz ground passa a ter 12 linhas por 10 colunas

# Fluxo 3: Upload de imagem personalizada (feliz e falha)
Dado ScenarioEditorCanvas aberto em modo "tilemap"
Quando o Mestre seleciona uma imagem PNG de 1 MB
Então masterApi.uploadScenarioImage envia multipart para POST /api/uploads/scenario-image com timeout de 15 s
E ao receber { url }, o editor define backgroundImageUrl = url, mode = "image_grid", tilesetTheme = "custom" e tool = "obstacle"

Dado ScenarioEditorCanvas aberto em modo "image_grid"
Quando o Mestre seleciona um arquivo de imagem com 6 MB
Então o editor bloqueia o envio antes da chamada HTTP e exibe "A imagem selecionada excede o limite de 5 MB."

# Fluxo 4: Validação e salvamento de cenário (feliz e falha)
Dado ScenarioEditorCanvas em modo criação com nome "Salão da Taverna", modo "tilemap" e 0 spawnPoints na lista local
Quando o Mestre clica em "Salvar Cenário"
Então o editor envia POST /api/campaigns/:campaignId/scenarios com spawnPoints padrão [{ x: 1, y: 1, label: "Entrada" }] e chama onSaved(res.scenario)

Dado ScenarioEditorCanvas em modo "image_grid" com nome "Mapa Ilustrado" e backgroundImageUrl nulo
Quando o Mestre clica em "Salvar Cenário"
Então nenhuma requisição HTTP é enviada e o editor exibe "Envie uma imagem de fundo PNG, JPG ou WEBP antes de salvar."

Dado uma falha de timeout (408) em masterApi.createScenario ao salvar um cenário
Quando a requisição excede 5000 ms
Então, no estado atual do código legado, o editor exibe a mensagem de ApiError no banner vermelho mantendo os estados React atuais abertos sem persistência em localStorage (decisão validada para evolução: integrar draftStorage real no ScenarioEditorCanvas e exibir a mensagem de preservação local somente quando os dados forem efetivamente preservados — questions.md#pergunta-17)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Renderização Canvas 2D em 7 camadas + mapeamento de célula (`PixelMapCanvas`, RF-01, RF-02) 🟢 | Must | Compartilhado entre a edição de cenários (`ScenarioEditorCanvas`) e o painel ao vivo (`LiveSessionPage`). |
| Ferramentas de edição híbrida, upload de imagem, resize e salvamento CRUD (`ScenarioEditorCanvas`, RF-03..RF-06) 🟢 | Must | Único fluxo de criação e edição de mapas na interface web (`CampaignPrepPage.tsx:456-467`). |
| Persistência real de rascunho local (`draftStorage`) em erro/timeout no editor de cenários 🟢 | Should (evolução validada) | No estado atual do legado, `client.ts:52` promete preservação local mas `ScenarioEditorCanvas` não grava em `localStorage`. Validado implementar `draftStorage` real no editor e manter a mensagem de timeout somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). |
| Configuração de `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) de elementos dinâmicos no editor 🟢 | Should (evolução validada) | Ausente no legado (`ScenarioEditorCanvas.tsx:73,134,188`). Validado pelo stakeholder expor ambos os controles no editor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`). |
| Proteção contra recorte destrutivo durante digitação de `gridWidth`/`gridHeight` 🟡 | Should | Evita perda acidental de obstáculos/spawns ao digitar no input numérico (`ScenarioEditorCanvas.tsx:80-93,294-313`). |
| Suporte a eventos touch/teclado e acessibilidade no Canvas 🟡 | Could | Ausente no legado; relevante para tablets e acessibilidade futura. |

> Prioridade inferida por acoplamento entre componentes, impacto na experiência do Mestre e ausência de testes automatizados no frontend (`apps/web`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/web/src/components/PixelMapCanvas.tsx` | `PixelMapCanvas`, `PixelMapCanvasProps`, `resolveCell`, pipeline de 7 camadas | 🟢 |
| `apps/web/src/components/ScenarioEditorCanvas.tsx` | `ScenarioEditorCanvas`, `ScenarioEditorCanvasProps`, `handleResize`, `applyTool`, `handleImageUpload`, `handleSave` | 🟢 |
| `apps/web/src/pages/CampaignPrepPage.tsx` | Aba `'scenarios'`, abertura de criação/edição (`editingScenario`, `newScenarioMode`) e exclusão (`masterApi.deleteScenario`) | 🟢 |
| `apps/web/src/api/client.ts` | `masterApi.createScenario`, `masterApi.updateScenario`, `masterApi.deleteScenario`, `masterApi.uploadScenarioImage`, `request`, `ApiError` | 🟢 |
| `apps/web/src/index.css` | Classe `.pixel-canvas` (`image-rendering: pixelated; crisp-edges`) | 🟢 |
| `packages/shared/src/tilesets.ts` | `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid` | 🟢 |
| `packages/shared/src/schemas.ts` | `Scenario2D`, `ScenarioMode`, `TilesetTheme`, `Atmosphere`, `SessionTokenView`, `CreateScenarioSchema`, `UpdateScenarioSchema` | 🟢 |
| `apps/web/src/utils/draftStorage.ts` | Utilitário de rascunho local (**não importado** por `ScenarioEditorCanvas.tsx`) | 🟢 |
