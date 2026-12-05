# Editor de Cenários 2D e Renderizador Canvas, Design Técnico

> Especificação de design técnico da sub-unit `interface-web/editor-cenarios-2d` (`apps/web/src/components/{PixelMapCanvas,ScenarioEditorCanvas}.tsx`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Componentes React (`apps/web/src/components/`) 🟢

| Símbolo | Assinatura (Props) | Retorno | Observação |
|---------|--------------------|---------|------------|
| `PixelMapCanvas` | `{ scenario: Scenario2D; tokens?: SessionTokenView[]; elementVisibility?: Record<string, boolean>; atmosphere?: Atmosphere; showHiddenForMaster?: boolean; showGrid?: boolean; selectedTokenId?: string \| null; onCellClick?: (x: number, y: number) => void; onCellDrag?: (x: number, y: number) => void; tileSize?: number }` | `JSX.Element` | Defaults: `tokens=[]`, `elementVisibility={}`, `showHiddenForMaster=true`, `showGrid=true`, `selectedTokenId=null`, `tileSize=36` (`PixelMapCanvas.tsx:11-35`). |
| `ScenarioEditorCanvas` | `{ campaignId: string; initialScenario?: Scenario2D \| null; initialMode?: ScenarioMode; onSaved: (scenario: Scenario2D) => void; onCancel: () => void }` | `JSX.Element` | Default: `initialMode='tilemap'`. Cria quando `initialScenario` é `null`/`undefined`; edita quando preenchido (`ScenarioEditorCanvas.tsx:14-30,193-195`). |

### Funções Internas Relevantes 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `PixelMapCanvas.resolveCell` | `(e: React.MouseEvent<HTMLCanvasElement>)` | `{ x: number; y: number } \| null` | Converte coordenada CSS em célula considerando fator de escala `canvas.width / rect.width` e `canvas.height / rect.height` (`PixelMapCanvas.tsx:203-213`). |
| `ScenarioEditorCanvas.handleResize` | `(nextW: number, nextH: number)` | `void` | Clampa `w ∈ [6, 40]` e `h ∈ [6, 30]`, recria `ground` e filtra `obstacles`, `dynamicElements` e `spawnPoints` (`ScenarioEditorCanvas.tsx:80-93`). |
| `ScenarioEditorCanvas.applyTool` | `(x: number, y: number, isDrag?: boolean)` | `void` | Aplica `tile`, `obstacle`, `spawn` ou `dynamic` na célula `(x, y)` (`ScenarioEditorCanvas.tsx:95-140`). |
| `ScenarioEditorCanvas.handleImageUpload` | `(e: React.ChangeEvent<HTMLInputElement>)` | `Promise<void>` | Valida `<= 5 MB`, envia `FormData('image')` com timeout 15 s e força `image_grid`/`custom`/`obstacle` (`ScenarioEditorCanvas.tsx:142-162`). |
| `ScenarioEditorCanvas.handleSave` | `()` | `Promise<void>` | Valida nome e imagem, monta payload completo (com fallback de `spawnPoints`), chama `createScenario` ou `updateScenario` e invoca `onSaved` (`ScenarioEditorCanvas.tsx:164-203`). |

### Endpoints HTTP Consumidos (`apps/web/src/api/client.ts`) 🟢

| Método | Caminho | Cliente (`masterApi`) | Timeout | Status tratados |
|--------|---------|-----------------------|---------|-----------------|
| POST | `/api/uploads/scenario-image` | `uploadScenarioImage(file)` (`client.ts:141-149`) | `15000 ms` | `201`, `400`, `413`, `415`, `408` (local), `0` (rede) |
| POST | `/api/campaigns/:campaignId/scenarios` | `createScenario(campaignId, payload)` (`client.ts:124-128`) | `5000 ms` | `201`, `400`, `404`, `408` (local), `0` (rede) |
| PATCH | `/api/campaigns/:campaignId/scenarios/:scenarioId` | `updateScenario(campaignId, scenarioId, payload)` (`client.ts:130-134`) | `5000 ms` | `200`, `400`, `404`, `408` (local), `0` (rede) |
| DELETE | `/api/campaigns/:campaignId/scenarios/:scenarioId` | `deleteScenario(campaignId, scenarioId)` (`client.ts:136-139`, chamado em `CampaignPrepPage.tsx:526`) | `5000 ms` | `200`, `404` |

## Fluxo Principal

### 1. Pipeline de Renderização Canvas 2D (`PixelMapCanvas.tsx:40-201`) 🟢

1. **Carregamento assíncrono de imagem (`useEffect`, linhas 40-50):** se `scenario.mode === 'image_grid'` e `scenario.backgroundImageUrl` não vazio, instancia `new Image()` com `crossOrigin = 'anonymous'`, atualiza `bgImage` no `onload` e limpa para `null` em `onerror` ou mudança de modo.
2. **Re-render integral do canvas (`useEffect`, linhas 52-201):** reexecuta quando mudam `[scenario, bgImage, tokens, elementVisibility, atmosphere, showHiddenForMaster, showGrid, selectedTokenId, tileSize]`.
   - Define `canvas.width = scenario.gridWidth * tileSize`, `canvas.height = scenario.gridHeight * tileSize` (limpa o buffer implicitamente) e `ctx.imageSmoothingEnabled = false`.
   - **Camada 1 — Fundo (linhas 64-90):** desenha `bgImage` escalado para `(0, 0, width, height)` se `mode === 'image_grid' && bgImage`; senão percorre `y × x`, resolve `tile` em `TILESET_THEMES[scenario.tilesetTheme] || TILESET_THEMES.tavern`, preenche `tile.color`, aplica dois retângulos de acento `tile.accent` (`p = Math.max(3, Math.floor(tileSize / 9))`) e sombra inferior `rgba(0,0,0,0.22)` quando `tile.solid`.
   - **Camada 2 — Obstáculos (linhas 92-101):** retângulo preenchido (`rgba(239,68,68,0.42)` em `image_grid`, `rgba(15,23,42,0.58)` em `tilemap`) + borda `#ef4444` (`lineWidth = 2`).
   - **Camada 3 — Spawns (linhas 103-117):** somente se `showHiddenForMaster`; retângulo tracejado `[4, 3]` em `#38bdf8` + texto `'SP'`.
   - **Camada 4 — Elementos dinâmicos (linhas 119-138):** para cada item em `scenario.layers.dynamicElements`, calcula `isVisible = elementVisibility[el.id] ?? el.visible`; pula se `!isVisible && !showHiddenForMaster`; desenha quadrado colorido por `DYNAMIC_ELEMENT_ICONS` com `globalAlpha = isVisible ? 1 : 0.45`, borda `#fff` ou `#f59e0b`, e símbolo `'★'` ou `'?'`.
   - **Camada 5 — Grade (linhas 140-156):** se `showGrid`, traça `gridWidth + 1` linhas verticais e `gridHeight + 1` horizontais com offset `+0.5` px em `rgba(255,255,255,0.14)`.
   - **Camada 6 — Tokens (linhas 158-187):** para cada token com `token.visible === true`, busca `SPRITE_CATALOG` (fallback `SPRITE_CATALOG[0]`), desenha moldura de destaque (`#22c55e` para `isActiveTurn`, `#f59e0b` para `selectedTokenId`), três retângulos procedurais (`primaryColor`, `secondaryColor`, `accentColor`) e tarja inferior com `token.name.slice(0, 8)`.
   - **Camada 7 — Atmosfera (linhas 189-200):** resolve `activeAtmosphere = atmosphere ?? scenario.layers.atmosphere ?? 'default'` e aplica overlay semitransparente para `'night'`, `'fog'` ou `'tension'`.

### 2. Ciclo de Edição e Salvamento (`ScenarioEditorCanvas.tsx:60-203`) 🟢

1. `CampaignPrepPage` monta `ScenarioEditorCanvas` com `initialScenario = null` (criação, passando `initialMode` `'tilemap'` ou `'image_grid'`) ou `initialScenario = sc` (edição) (`CampaignPrepPage.tsx:456-493,517`).
2. `ScenarioEditorCanvas` constrói `previewScenario: Scenario2D` a cada render com o estado local das camadas e renderiza `<PixelMapCanvas scenario={previewScenario} showHiddenForMaster showGrid onCellClick={(x,y) => applyTool(x,y,false)} onCellDrag={(x,y) => applyTool(x,y,true)} />` (`ScenarioEditorCanvas.tsx:60-78,441-447`).
3. O Mestre interage com ferramentas, dimensões, tema ou upload de imagem.
4. Ao clicar em **"Salvar Cenário"**, `handleSave` valida nome e imagem, envia o payload integral via `masterApi.createScenario` ou `masterApi.updateScenario` e, em sucesso, chama `onSaved(res.scenario)`, que em `CampaignPrepPage` fecha o editor, exibe toast e recarrega a campanha (`CampaignPrepPage.tsx:461-465`).

## Fluxos Alternativos

- **Troca de modo durante edição (`ScenarioEditorCanvas.tsx:258-288`):** alternar de `tilemap` para `image_grid` força `tilesetTheme = 'custom'` e `tool = 'obstacle'`, preservando `ground`, `obstacles`, `dynamicElements` e `spawnPoints`; voltar para `tilemap` altera `tilesetTheme` de `'custom'` para `'tavern'` e seleciona `tool = 'tile'` (mantendo `backgroundImageUrl` em memória caso o usuário volte depois). 🟢
- **Arraste sobre obstáculos (`ScenarioEditorCanvas.tsx:103-112`):** passar o mouse pressionado sobre células vazias adiciona obstáculos; passar sobre célula já marcada não a remove, evitando cintilação durante o arraste. 🟢
- **Remoção de elemento dinâmico via lista auxiliar (`ScenarioEditorCanvas.tsx:449-470`):** além de clicar novamente na célula com `tool === 'dynamic'`, cada elemento aparece como chip abaixo do mapa com botão `Trash2` para remoção direta por `id`. 🟢
- **Erro de carregamento da imagem de fundo (`PixelMapCanvas.tsx:48`):** se a URL em `/uploads/...` retornar 404 ou falhar, `img.onerror` define `bgImage = null` e o canvas cai silenciosamente no renderizador de tileset (sem mensagem de erro visual). 🟢
- **Erro ou timeout ao salvar cenário (`ScenarioEditorCanvas.tsx:198-201`, `client.ts:49-55`):** `error` exibe a mensagem do `ApiError` (incluindo `'A solicitação excedeu 5 segundos. Seus dados foram preservados localmente.'` em 408) e o componente permanece montado com os estados React intactos, **porém sem gravar nada em `localStorage`**. 🟢

## Dependências

- **`@rpg-game/shared` (`tilesets.ts`, `schemas.ts`)** — fornece `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid` e os tipos `Scenario2D`, `ScenarioMode`, `TilesetTheme`, `Atmosphere`, `SessionTokenView`. 🟢
- **`apps/web/src/api/client.ts` (`masterApi`, `ApiError`)** — cliente HTTP com `AbortController` (5 s padrão, 15 s upload) para CRUD de cenários e upload multipart. 🟢
- **`apps/web/src/pages/CampaignPrepPage.tsx`** — hospedeiro que controla estado `editingScenario` / `newScenarioMode` e dispara `loadCampaign()` pós-salvamento. 🟢
- **`apps/web/src/pages/LiveSessionPage.tsx`** — consumidor de `PixelMapCanvas` durante a sessão ao vivo com `tokens`, `elementVisibility`, `atmosphere`, `selectedTokenId` e `onCellClick`. 🟢
- **`lucide-react`** — ícones `Upload`, `Save`, `Trash2`, `Layers`, `Sparkles`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Canvas 2D nativo com sprites/tiles procedurais em vez de Phaser/PixiJS (ADR-006) | `apps/web/src/components/PixelMapCanvas.tsx:52-201`, `packages/shared/src/tilesets.ts:27-95` | 🟢 |
| Reutilização do mesmo `PixelMapCanvas` no editor e na sessão ao vivo, parametrizado por props (`tokens`, `elementVisibility`, `showHiddenForMaster`, `onCellClick`/`onCellDrag`) | `ScenarioEditorCanvas.tsx:441-447`, `LiveSessionPage.tsx:254-276` | 🟢 |
| Envio do payload completo do cenário tanto em `POST` quanto em `PATCH`, evitando na prática o bug ACH-06 de defaults do `UpdateScenarioSchema` | `ScenarioEditorCanvas.tsx:177-195`, `packages/shared/src/schemas.ts:90-106` | 🟢 |
| Recorte de camadas (`ground`, `obstacles`, `dynamicElements`, `spawnPoints`) executado no frontend em `handleResize`, suprindo a ausência de normalização no backend (ACH-09) | `ScenarioEditorCanvas.tsx:80-93`, `scenario.repository.ts:156-175` | 🟢 |
| Timeout dedicado de 15 s para upload de imagem vs. 5 s padrão para JSON | `apps/web/src/api/client.ts:11,141-149` | 🟢 |

## Estado Interno

### `PixelMapCanvas` (`PixelMapCanvas.tsx:36-38`) 🟢
- `canvasRef`: referência DOM do `<canvas>`.
- `bgImage: HTMLImageElement | null`: imagem carregada para `mode === 'image_grid'`.
- `draggingRef: MutableRefObject<boolean>`: controla se o botão do mouse está pressionado sobre o canvas.

### `ScenarioEditorCanvas` (`ScenarioEditorCanvas.tsx:31-58`) 🟢
- Dados do cenário: `name`, `mode`, `gridWidth`, `gridHeight`, `tilesetTheme`, `backgroundImageUrl`, `ground: number[][]`, `obstacles`, `dynamicElements`, `spawnPoints`.
- Estado de ferramenta/UI: `tool: BrushTool`, `selectedTileId: number` (padrão `1`), `newElementLabel` (padrão `'Alçapão Secreto'`), `newElementIcon` (padrão `'trapdoor'`), `uploading`, `saving`, `error`.
- Nenhum dado é gravado em `localStorage` (`draftStorage.ts` não é utilizado). 🟢

## Observabilidade

- Não há telemetria, logs de console estruturados nem métricas emitidas por `PixelMapCanvas` ou `ScenarioEditorCanvas` (`PixelMapCanvas.tsx`, `ScenarioEditorCanvas.tsx`). 🟢
- Falhas de validação e rede são apresentadas exclusivamente no banner inline `{error && ...}` (`ScenarioEditorCanvas.tsx:239-241`). 🟢

## Riscos e Lacunas

- 🟢 **Promessa quebrada de rascunho local em timeout no legado (ADR-011 vs. `ScenarioEditorCanvas`):** no estado atual do código legado, `client.ts:52` informa `'Seus dados foram preservados localmente.'` em 408 `TIMEOUT`, mas `ScenarioEditorCanvas.tsx` não persiste rascunho em `draftStorage.ts`, descartando o cenário em navegação ou reload. **Decisão validada para evolução/reimplementação:** implementar `draftStorage` real no `ScenarioEditorCanvas` e manter a mensagem de timeout afirmando preservação local somente quando os dados forem efetivamente preservados; também expor controles de `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) dos elementos dinâmicos (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
- 🟢 **Perda silenciosa de dados ao digitar largura/altura (`apps/web/src/components/ScenarioEditorCanvas.tsx:80-93,294-313`):** o `onChange` chama `handleResize` imediatamente a cada tecla, clampando valores temporários (como `""` → `0` → `6`) e recortando definitivamente obstáculos, elementos e spawns além da coluna/linha 5.
- 🟢 **Bug de inicialização quando `initialScenario.layers.ground` está vazio (`apps/web/src/components/ScenarioEditorCanvas.tsx:41-45`):** gera `createEmptyGroundGrid(16, 12, 0)` em vez de usar `initialScenario.gridWidth` e `initialScenario.gridHeight`.
- 🟢 **Ocultação somente no cliente no legado (ACH-02 / ACH-15):** no estado atual do código legado, `PixelMapCanvas` usa default `showHiddenForMaster = true` (`apps/web/src/components/PixelMapCanvas.tsx:29,104,121-122`), enquanto os dados secretos ainda trafegam no payload público do backend. **Decisão validada para evolução/reimplementação:** filtrar no servidor (`SessionEngine.getPublicState()`) todos os `dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis, mantendo os dados completos apenas em `MasterSessionState` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]`).
- 🟢 **Drag sem deduplicação de célula (`apps/web/src/components/PixelMapCanvas.tsx:225-229`):** cada evento `mousemove` dentro da mesma célula dispara `onCellDrag(x, y)` e recria o estado React (`setGround`/`setObstacles`).
- 🟢 **Colisão potencial de IDs de elementos dinâmicos (`apps/web/src/components/ScenarioEditorCanvas.tsx:130`):** usa `el-${Date.now()}-${x}-${y}` em vez de UUID (`crypto.randomUUID()`).
- 🟢 **Exclusão de cenário sem confirmação nem tratamento de erro em `apps/web/src/pages/CampaignPrepPage.tsx:523-532`:** clicar na lixeira chama `masterApi.deleteScenario` imediatamente sem modal de confirmação nem `try/catch`.
- 🟢 **Ausência total de testes automatizados no frontend no legado (`apps/web/package.json:6-11`):** no estado atual do código legado, não há runner nem testes unitários para `resolveCell`, `handleResize`, `applyTool` ou fluxo de salvamento. **Decisão validada para evolução/reimplementação:** adotar Vitest + React Testing Library para `apps/web` (meta mínima de 60%, priorizando branches críticos incluindo edição de cenários e persistência de rascunhos) e Playwright para E2E (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`).
