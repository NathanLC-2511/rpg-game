# Editor de Cenários 2D e Renderizador Canvas, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar (e corrigir lacunas documentadas de) `interface-web/editor-cenarios-2d` a partir do legado (`apps/web/src/components/{PixelMapCanvas,ScenarioEditorCanvas}.tsx`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos e catálogos compartilhados disponíveis em `@rpg-game/shared`: `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid`, `Scenario2D`, `SessionTokenView`, `Atmosphere`, `ScenarioMode`, `TilesetTheme` (`packages/shared/src/{tilesets,schemas}.ts`)
- [ ] Cliente HTTP `masterApi` (`createScenario`, `updateScenario`, `deleteScenario`, `uploadScenarioImage`) e `ApiError` configurados em `apps/web/src/api/client.ts` (5 s padrão, 15 s upload)
- [ ] Regra CSS `.pixel-canvas` (`image-rendering: pixelated; crisp-edges`) presente em `apps/web/src/index.css:11-14`
- [ ] Endpoints de backend `/api/uploads/scenario-image` e `/api/campaigns/:campaignId/scenarios*` operacionais (unit `cenarios/`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar componente `PixelMapCanvas` com carregamento de `bgImage` e dimensionamento `gridWidth * tileSize × gridHeight * tileSize`
  - Origem no legado: `apps/web/src/components/PixelMapCanvas.tsx:11-63`
  - Critério de pronto: `imageSmoothingEnabled = false` aplicado a cada desenho; `bgImage` carregado com `crossOrigin = 'anonymous'` apenas quando `mode === 'image_grid'` e `backgroundImageUrl` definido, caindo para `null` em erro ou troca para `tilemap`.
  - Confiança: 🟢

- [ ] T-02, Implementar o pipeline de renderização em 7 camadas ordenadas no `PixelMapCanvas`
  - Origem no legado: `apps/web/src/components/PixelMapCanvas.tsx:64-201`
  - Critério de pronto: renderiza exatamente na ordem: (1) fundo (`drawImage` ou tileset procedural com textura `accent` e sombra `solid`), (2) obstáculos com borda `#ef4444`, (3) `spawnPoints` tracejados `'SP'` somente se `showHiddenForMaster`, (4) `dynamicElements` respeitando `elementVisibility[id] ?? el.visible` (alfa `0.45` e `'?'` se oculto para Mestre, omitido se `!showHiddenForMaster`), (5) grade `+0.5` px se `showGrid`, (6) `tokens` visíveis com moldura `isActiveTurn` (`#22c55e`) / `selectedTokenId` (`#f59e0b`), corpo procedural de 3 camadas e nome truncado em 8 chars, (7) overlay de atmosfera (`default`/`night`/`fog`/`tension`).
  - Confiança: 🟢

- [ ] T-03, Implementar mapeamento de ponteiro `resolveCell` e eventos de clique/arraste (`onCellClick`, `onCellDrag`) no `PixelMapCanvas`
  - Origem no legado: `apps/web/src/components/PixelMapCanvas.tsx:203-236`
  - Critério de pronto: escala corretamente cliques quando o canvas está redimensionado por CSS (`max-w-full`), descarta coordenadas fora de `[0, gridWidth) × [0, gridHeight)`, aciona `onCellClick` no `mousedown`, `onCellDrag` durante `mousemove` ativo e encerra arraste em `mouseup`/`mouseleave`.
  - Confiança: 🟢

- [ ] T-04, Implementar estado base e formulário de configuração de `ScenarioEditorCanvas` (nome, modo `tilemap`/`image_grid`, tema, largura/altura e `previewScenario`)
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:14-78,243-349`
  - Critério de pronto: suporta criação (`initialScenario == null`) e edição (`initialScenario != null`), alternância de modo ajustando `tilesetTheme` (`custom` em `image_grid`, `tavern` ao voltar para `tilemap`) e `tool` (`obstacle` vs `tile`), e pré-visualização ao vivo via `PixelMapCanvas`.
  - Confiança: 🟢

- [ ] T-05, Implementar redimensionamento `handleResize(nextW, nextH)` com clamp `6..40 × 6..30` e recorte de camadas
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:80-93,291-314`
  - Critério de pronto: limita `gridWidth` em `6..40` e `gridHeight` em `6..30`, reconstrói `ground` preservando células dentro da interseção e preenchendo novas com `0`, e remove `obstacles`, `dynamicElements` e `spawnPoints` fora dos novos limites.
  - Confiança: 🟢

- [ ] T-06, Implementar pincéis interativos `applyTool` (`tile`, `obstacle`, `spawn`, `dynamic`) e listagem de remoção de elementos reveláveis
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:95-140,351-470`
  - Critério de pronto: `tile` pinta em clique/arraste apenas em `tilemap`; `obstacle` alterna no clique e só adiciona no arraste; `spawn` e `dynamic` alternam apenas no clique (`!isDrag`), criando elementos dinâmicos ocultos (`visible: false`) com rótulo e ícone selecionados; chips abaixo do mapa permitem excluir elementos por `id`.
  - Confiança: 🟢

- [ ] T-07, Implementar upload de imagem de fundo `handleImageUpload` com pré-validação ≤ 5 MB
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:142-162,335-349`, `apps/web/src/api/client.ts:141-149`
  - Critério de pronto: rejeita arquivos `> 5 MB` localmente; chama `masterApi.uploadScenarioImage` (timeout 15 s) e em sucesso define `backgroundImageUrl`, `mode = 'image_grid'`, `tilesetTheme = 'custom'` e `tool = 'obstacle'`; exibe mensagem de erro amigável em falha.
  - Confiança: 🟢

- [ ] T-08, Implementar validação e persistência `handleSave` (criação `POST` vs edição `PATCH`) e integração com `CampaignPrepPage`
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:164-203`, `apps/web/src/pages/CampaignPrepPage.tsx:454-541`
  - Critério de pronto: bloqueia nome `< 2` chars e `image_grid` sem `backgroundImageUrl`; aplica fallback `[{ x: 1, y: 1, label: 'Entrada' }]` se `spawnPoints` vazio; chama `updateScenario` quando `initialScenario` existe ou `createScenario` caso contrário; aciona `onSaved(res.scenario)`.
  - Confiança: 🟢

- [ ] T-09, Implementar persistência real de rascunho local (`draftStorage`), controle de `layers.atmosphere` padrão e visibilidade inicial de elementos dinâmicos no editor de cenários
  - Origem no legado (ausente no código atual): `apps/web/src/api/client.ts:51-53`, `apps/web/src/utils/draftStorage.ts:1-25`, `apps/web/src/components/ScenarioEditorCanvas.tsx:73,134,188,198-202`
  - Critério de pronto (decisões validadas para evolução/reimplementação): (1) integrar `draftStorage` real no `ScenarioEditorCanvas` para preservar e recuperar o cenário em falha/timeout, e exibir a mensagem de timeout em `client.ts:52` afirmando preservação local somente quando os dados forem efetivamente preservados; (2) adicionar controles no editor para configurar `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) dos elementos dinâmicos (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
  - Confiança: 🟢

- [ ] T-10, Corrigir fragilidades conhecidas de edição (resize ao digitar no input numérico e fallback de `ground` vazio)
  - Origem no legado: `apps/web/src/components/ScenarioEditorCanvas.tsx:41-45,80-93,294-313`
  - Critério de pronto: inicializar `ground` vazio usando `(initialScenario?.gridWidth || 16, initialScenario?.gridHeight || 12)` e aplicar `handleResize` apenas em valores válidos (`>= 6` / `onBlur` ou confirmação) sem recortar o mapa durante digitação intermediária.
  - Confiança: 🟡

## Tarefas de Teste

> Nota: no estado atual do código legado, `apps/web` não possui framework de testes instalado (`apps/web/package.json`). **Decisão validada para evolução/reimplementação:** configurar **Vitest + React Testing Library** (meta mínima de 60% em `apps/web`, priorizando branches críticos incluindo edição de cenários e persistência de rascunhos) e **Playwright** para E2E antes de executar `TT-01..TT-05` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]`). 🟢

- [ ] TT-01, Teste unitário de `PixelMapCanvas`: verificar ordem das 7 camadas, `showHiddenForMaster` (`true` vs `false`), destaque `isActiveTurn` vs `selectedTokenId`, truncamento de nome em 8 chars e overlays de atmosfera (`default`/`night`/`fog`/`tension`)
- [ ] TT-02, Teste unitário de `resolveCell`: verificar conversão de coordenadas com canvas escalado por CSS e descarte de cliques fora dos limites da grade
- [ ] TT-03, Teste de interação de `ScenarioEditorCanvas`: pintura com `tile` em clique/arraste, `obstacle` (toggle no clique, somente adição no arraste), `spawn` e `dynamic` (somente clique), e recorte de camadas em `handleResize`
- [ ] TT-04, Teste de upload e validações em `ScenarioEditorCanvas`: rejeição local > 5 MB, upload válido forçando `image_grid`/`custom`/`obstacle`, erro ao salvar com nome < 2 chars ou `image_grid` sem imagem, e fallback de `spawnPoints` vazio
- [ ] TT-05, Teste de criação (`POST`) vs edição (`PATCH`) e tratamento de erro/timeout 408 em `handleSave`

## Tarefas de Migração de Dados (se aplicável)

Não aplicável — esta sub-unit opera exclusivamente no cliente React/Canvas sobre contratos já persistidos pela unit `cenarios/`. 🟢

## Ordem Sugerida

1. **T-01 → T-02 → T-03** — construir e estabilizar `PixelMapCanvas` (dependência direta tanto do editor quanto de `painel-ao-vivo/`).
2. **T-04 → T-05 → T-06** — montar o estado do editor, redimensionamento e pincéis sobre o preview em canvas.
3. **T-07 → T-08** — conectar upload de imagem e salvamento REST (`createScenario`/`updateScenario`) com `CampaignPrepPage`.
4. **T-09** (após validação humana) e **T-10** — endurecer confiabilidade e UX.
5. **TT-01..TT-05** — cobrir renderização, matemática de coordenadas e fluxos de edição/erro.

## Lacunas Pendentes (Resolvidas via Validação Humana — 🟢)

> Todas as 3 lacunas críticas da sub-unit foram validadas pelo stakeholder em 2026-12-04 (nenhuma lacuna aberta). Os itens abaixo refletem decisões para evolução/reimplementação; o estado atual do código legado permanece registrado em `requirements.md` e `design.md`.

- **Persistência de rascunho local no editor de cenários (ADR-011 vs. código) — 🟢 Resolvida:** implementar `draftStorage` real no `ScenarioEditorCanvas` e manter a mensagem de timeout em `client.ts:52` somente quando os dados forem efetivamente preservados (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
- **Edição de `atmosphere` padrão e visibilidade inicial de elementos dinâmicos — 🟢 Resolvida:** permitir configurar `layers.atmosphere` padrão e visibilidade inicial (`visible: true/false`) dos elementos dinâmicos diretamente no editor (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-17]`).
- **Reuso futuro de `PixelMapCanvas` em tela pública (`TABLETOP_VIEW`/`PLAYER`) — 🟢 Resolvida:** filtrar no servidor (`SessionEngine.getPublicState()`) `activeScenario.layers.dynamicElements` com `visible: false`, `spawnPoints` e `dynamicOverrides.npcs` invisíveis, mantendo os dados completos apenas em `MasterSessionState` (`[Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-2]`).
