# Contratos Compartilhados (`@rpg-game/shared`)

> Especificação de requisitos da unit de módulo `contratos-compartilhados` (módulo legado `packages/shared/src`, publicado internamente no monorepo como `@rpg-game/shared`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Visão Geral

Pacote TypeScript ESM (`@rpg-game/shared`) que atua como fonte única de verdade entre `apps/server` e `apps/web` para validação de entrada na borda (HTTP e Socket.IO) via Zod `^3.24.2`, definições de tipos/DTOs de domínio, constantes de dados (`DICE_SIDES`), catálogo visual procedural de mapas/tokens (`TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS`) e o gerador de grade `createEmptyGroundGrid` (`packages/shared/package.json:1-21`, `packages/shared/src/{index,schemas,tilesets}.ts`, `adrs/008-zod-na-borda.md`). 🟢

## Responsabilidades

- Declarar e exportar os schemas Zod de enums e de payloads para todos os comandos REST e eventos Socket.IO consumidos pelo servidor (`packages/shared/src/schemas.ts:1-180`). 🟢
- Exportar os tipos inferidos (`z.infer<...>`) e as interfaces de domínio/DTO compartilhadas entre backend e frontend, incluindo a separação contratual entre visão pública (`PublicSessionState`) e visão privada do Mestre (`MasterSessionState`) (`packages/shared/src/schemas.ts:182-376`). 🟢
- Fornecer o contrato estruturado `CampaignContextPayload` reservado para consumo pela futura Feature 002 (Assistente de IA de História e Cenário) via `GET /api/campaigns/:id/context` (`packages/shared/src/schemas.ts:344-376`, `code-analysis.md:64,128`). 🟢
- Expor o catálogo compartilhado de tilesets com flags de colisão (`solid`), catálogo procedural de sprites (`SPRITE_CATALOG`), ícones de elementos dinâmicos (`DYNAMIC_ELEMENT_ICONS`) e a função pura `createEmptyGroundGrid` (`packages/shared/src/tilesets.ts:1-99`). 🟢
- Reexportar toda a API pública através de um único ponto de entrada (`packages/shared/src/index.ts:1-2`). 🟢

## Regras de Negócio

- **Fonte única de validação na borda (ADR-008):** todos os payloads HTTP de mutação e todos os eventos Socket.IO (`master:*` e `player:*`) são validados contra schemas Zod exportados por `@rpg-game/shared`; o servidor converte `ZodError` em `400 VALIDATION_ERROR` no HTTP (`utils/errors.ts:29-41`) e em erro estruturado no WebSocket (`adrs/008-zod-na-borda.md`). 🟢
- **Enums canônicos e constantes de dados:** o domínio define 8 enums Zod (`CampaignStatus`, `ScenarioMode`, `TilesetTheme`, `Atmosphere`, `ControlMode`, `DiceType`, `MoveDirection`, `ConnectionStatus`) e o mapa `DICE_SIDES` (`D4: 4, D6: 6, D8: 8, D10: 10, D12: 12, D20: 20`) usado pelo `SessionEngine` na rolagem server-side (`schemas.ts:3-19`). 🟢
- **Limites de domínio codificados nos schemas (`schemas.ts:21-180`):** 🟢
  - Campanha: `title` trimmed `3..100`, `theme` trimmed `2..60`, `summary` trimmed `<= 2000`, `basicRules` trimmed `<= 4000`, `sessionNotes` `<= 4000`.
  - Memória: `loreSummary` `<= 20000`, `privateNotes` `<= 20000`.
  - Marco narrativo: `title` trimmed `2..120`, `description` trimmed `<= 1000`, `orderedIds` array não vazio (`min(1)`) de strings `min(1)`.
  - Cenário 2D: `name` trimmed `2..100`, `gridWidth` inteiro `6..40` (padrão `16`), `gridHeight` inteiro `6..30` (padrão `12`), `tilesetTheme` padrão `'tavern'`, `atmosphere` padrão `'default'`, `DynamicElement.label` trimmed `1..80`, `SpawnPoint.label` trimmed `<= 60` (padrão `'Entrada'`), coordenadas `x, y` inteiras `>= 0`.
  - Personagem: `name` trimmed `2..50`, `archetype` trimmed `2..50` (padrão `'Aventureiro'`), `spriteId` string `min(1)` (padrão `'hero-knight'`), `attributes` (`hp 0..999` padrão `20`, `maxHp 1..999` padrão `20`, `strength/agility/intelligence/charisma 1..30` padrão `10`), `notes` `<= 1000`, `posX/posY` inteiros `>= 0` (padrão `1`).
  - NPC e cena dinâmica: `NpcToken.name` trimmed `1..60`, `spriteId` padrão `'npc-guard'`, `visible` padrão `true`; `DynamicElement.visible` padrão `false`, `icon` padrão `'clue'`.
- **Separação contratual `PublicSessionState` vs `MasterSessionState` (RN-06):** `MasterSessionState extends PublicSessionState` adiciona estritamente os campos privados do Mestre (`privateNotes`, `loreSummary`, `milestones`, `recentEvents`), garantindo em nível de tipos que a visão pública não receba notas secretas nem histórico de eventos (`schemas.ts:292-328`). 🟢 Entretanto, o próprio contrato `PublicSessionState` ainda inclui `sessionId` (relacionado a ACH-01), `activeScenario: Scenario2D | null` completo (ACH-02) e `dynamicOverrides.npcs: NpcToken[]` completo (ACH-15) (`schemas.ts:293,301-306`, `code-analysis.md:176-190`). 🟢
- **Reaplicação de `.default(...)` em objetos aninhados em `PATCH` parcial (ACH-06 / DT-08):** `UpdateScenarioSchema = CreateScenarioSchema.partial()` (`schemas.ts:106`) e `UpdateCharacterSchema = CreateCharacterSchema.partial()` (`schemas.ts:134`) utilizam `.partial()` (raso) no Zod `^3.24.2`. Para **campos de nível superior omitidos**, `ZodOptional` externo faz short-circuit em `undefined` e **não** injeta defaults (`UpdateScenarioSchema.parse({ name: 'Novo Nome' })` retorna `{"name":"Novo Nome"}`). Entretanto, quando um **objeto aninhado** é enviado parcialmente (`layers` em `UpdateScenarioSchema` ou `attributes` em `UpdateCharacterSchema`), os `.default(...)` dos subcampos omitidos são aplicados (`{ layers: { atmosphere: 'fog' } }` injeta `ground: [], obstacles: [], dynamicElements: []`; `{ attributes: { hp: 10 } }` injeta `maxHp: 20, strength: 10, agility: 10, intelligence: 10, charisma: 10`), sobrescrevendo dados persistidos em `ScenarioRepository.update` (`scenario.repository.ts:169`) e anulando o merge parcial de `attributes` em `CharacterRepository.update` (`character.repository.ts:119-121`) (`schemas.ts:83-134`, verificado em runtime com `@rpg-game/shared/dist`). 🟢 Em contraste, `UpdateCampaignSchema` (`schemas.ts:28-35`) e `UpdateMilestoneSchema` (`schemas.ts:52-56`) são planos e declarados explicitamente sem `.default(...)`. 🟢
- **Status de sessão `'paused'` morto e ausência de `SessionStatus` nomeado (ACH-12 / DT-16):** não existe `SessionStatusSchema` nem `export type SessionStatus`; o union `'active' | 'paused' | 'closed'` é declarado inline em `PublicSessionState.status` (`schemas.ts:298`) e `CampaignDetail.activeSession.status` (`schemas.ts:340`). Nenhum código no servidor jamais grava ou transita uma sessão para `'paused'` (`code-analysis.md:65,187`, `integrations.md:75`). 🟢
- **Catálogo de colisão e renderização procedural (`tilesets.ts`):** `TILESET_THEMES` define os 4 temas (`tavern`, `forest`, `dungeon`, `custom`) cujos tiles carregam `solid: boolean`, consumido pelo servidor para colisão de movimento em cenários `tilemap` (`session-engine.ts:550-562`) e pelo web para pintura/renderização; `SPRITE_CATALOG` (5 heróis + 3 NPCs) e `DYNAMIC_ELEMENT_ICONS` (5 ícones) descrevem representações procedurais (paleta + ícone Unicode), sem assets de imagem (`tilesets.ts:27-95`). 🟢
- **Ausência de validação referencial de `spriteId`, `icon` e limites espaciais:** os schemas aceitam qualquer string não vazia em `spriteId` (`CreateCharacterSchema`, `NpcTokenSchema`) e qualquer string em `DynamicElementSchema.icon` / `GridObstacleSchema.type`, sem restringir aos catálogos de `tilesets.ts`, e não validam `hp <= maxHp` nem `x < gridWidth` / `y < gridHeight` (`schemas.ts:62-81,108-143`). 🟢
- **Contrato `CampaignContextPayload` reservado para Feature 002:** no estado atual do código legado, define o snapshot estruturado de leitura (`campaign`, `memory`, `milestones`, `characters`, `scenarios`) retornado por `GET /api/campaigns/:id/context`, incluindo `memory.privateNotes` sem opt-in nem orçamento de tokens (`schemas.ts:344-376`, `code-analysis.md:128`). **Decisão validada para evolução/reimplementação:** exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão), e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]). 🟢
- **Evolução de `ACH-06` (`PATCH` parcial) e `ACH-12` (`status: 'paused'`):** no estado atual do código legado, `status: 'paused'` permanece declarado inline sem uso e `UpdateScenarioSchema` / `UpdateCharacterSchema` aplicam `.default(...)` em subcampos omitidos de `layers` e `attributes` (`schemas.ts:83-134,298,340`). **Decisões validadas para evolução/reimplementação:** (a) remover `'paused'` dos contratos enquanto não existir funcionalidade definida com máquina de estados explícita ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]); (b) implementar `PATCH` parcial profundo em `attributes` e `layers`, preservando os subcampos omitidos, removendo defaults que causem sobrescrita e validando o objeto final completo antes de salvar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Exportar schemas Zod de enums de domínio (`CampaignStatus`, `ScenarioMode`, `TilesetTheme`, `Atmosphere`, `ControlMode`, `DiceType`, `MoveDirection`, `ConnectionStatus`) e o mapa `DICE_SIDES` 🟢 | Must | Todos os 8 schemas enum e `DICE_SIDES` são importáveis via `@rpg-game/shared`, aceitam apenas valores válidos e `DICE_SIDES` mapeia exatamente `D4=4..D20=20`. |
| RF-02 | Exportar schemas Zod de validação para todos os comandos HTTP (campanhas, snapshot, memória, marcos, cenários, personagens) e eventos Socket.IO (`master:*` e `player:*`) 🟢 | Must | Cada schema valida tipos, tamanhos, faixas numéricas e defaults conforme `packages/shared/src/schemas.ts:21-180`, lançando `ZodError` com mensagens descritivas em entradas inválidas. |
| RF-03 | Exportar tipos inferidos e interfaces de domínio/DTO, incluindo a herança `MasterSessionState extends PublicSessionState`, `CampaignDetail extends Campaign` e `CampaignContextPayload` 🟢 | Must | `apps/server` e `apps/web` compilam sem erros de tipo (`npm run typecheck`) consumindo os tipos de `@rpg-game/shared`. |
| RF-04 | Exportar o catálogo de tilesets (`TILESET_THEMES`), catálogo de sprites (`SPRITE_CATALOG`), ícones dinâmicos (`DYNAMIC_ELEMENT_ICONS`) e `createEmptyGroundGrid` 🟢 | Must | Os 4 temas contêm os tiles exatos com flags `solid`; `SPRITE_CATALOG` lista 8 sprites (5 `character`, 3 `npc`); `DYNAMIC_ELEMENT_ICONS` lista 5 ícones; `createEmptyGroundGrid(w, h, fill)` gera matriz `h × w` preenchida com `fill` (padrão `0`). |
| RF-05 | Reexportar integralmente `schemas.ts` e `tilesets.ts` pelo entrypoint `@rpg-game/shared` (`src/index.ts` → `dist/index.{js,d.ts}`) 🟢 | Must | `npm run build` em `packages/shared` gera `dist/index.js`, `dist/index.d.ts` e sourcemaps compatíveis com ESM (`exports["."]`). |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Portabilidade / Isomorfismo | Pacote isomórfico sem dependência de APIs exclusivas de Node (`node:*`) nem de DOM/browser, utilizável tanto em `apps/server` quanto em `apps/web` | `packages/shared/package.json:18-20`, `packages/shared/src/{index,schemas,tilesets}.ts` | 🟢 |
| Manutenibilidade / Tipagem | Compilação TypeScript estrita com geração de declarações (`.d.ts`), declaration maps e sourcemaps em formato ESM (`"type": "module"`) | `packages/shared/package.json:5-17`, `packages/shared/tsconfig.json:1-11` | 🟢 |
| Dependências mínimas | Dependência runtime única em `zod` (`^3.24.2`), mantendo o bundle compartilhado enxuto para o cliente web | `packages/shared/package.json:18-20` | 🟢 |
| Qualidade / Testes | Ausência de suíte de testes unitários no pacote `packages/shared` (DT-11); validação exercitada apenas indiretamente pelos testes de integração do servidor | `packages/shared/package.json:14-17`, `_reversa_sdd/code-analysis.md:199` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Validação de schema com limites e mensagens (feliz e falha)
Dado o schema CreateCampaignSchema importado de "@rpg-game/shared"
Quando o consumidor chama CreateCampaignSchema.parse({ title: "  A Taverna  ", theme: "Fantasia" })
Então o retorno contém title "A Taverna" (trimmed), theme "Fantasia", summary "" e basicRules ""

Dado o schema CreateCampaignSchema importado de "@rpg-game/shared"
Quando o consumidor chama CreateCampaignSchema.parse({ title: "AB", theme: "Fantasia" })
Então o schema lança ZodError apontando o campo "title" com a mensagem "O título deve ter pelo menos 3 caracteres."

# Fluxo 2: Comportamento de Update*Schema em PATCH parcial (ACH-06 — topo vs objetos aninhados)
Dado os schemas UpdateScenarioSchema e UpdateCharacterSchema (= Create*.partial()) em Zod 3.24.2
Quando o consumidor chama UpdateScenarioSchema.parse({ name: "Novo Nome" })
Então apenas { name: "Novo Nome" } é retornado, pois ZodOptional externo faz short-circuit em undefined para campos de topo omitidos

Dado os mesmos schemas em Zod 3.24.2
Quando o consumidor envia um objeto aninhado parcial como UpdateCharacterSchema.parse({ attributes: { hp: 10 } }) ou UpdateScenarioSchema.parse({ layers: { atmosphere: "fog" } })
Então o Zod 3 injeta defaults nos subcampos omitidos do objeto aninhado (maxHp 20, strength/agility/intelligence/charisma 10; ground [], obstacles [], dynamicElements [])

Dado o schema UpdateCampaignSchema (declarado sem defaults)
Quando o consumidor chama UpdateCampaignSchema.parse({ status: "archived" })
Então apenas { status: "archived" } é retornado, mantendo os demais campos undefined

# Fluxo 3: Catálogo TILESET_THEMES e gerador createEmptyGroundGrid (feliz e borda)
Dado o catálogo TILESET_THEMES e a função createEmptyGroundGrid importados de "@rpg-game/shared"
Quando o consumidor chama createEmptyGroundGrid(12, 10, 0) e consulta TILESET_THEMES.tavern.tiles
Então recebe uma matriz de 10 linhas por 12 colunas preenchidas com 0 (sem compartilhamento de referência entre linhas)
E os tiles com id 1 (stone_wall), 3 (table) e 4 (hearth) possuem solid === true enquanto 0, 2 e 5 possuem solid === false

Dado um valor fora do enum DiceTypeSchema
Quando o consumidor chama PlayerRollDiceSchema.parse({ diceType: "D100" })
Então o schema lança ZodError rejeitando o valor inválido no campo "diceType"

# Fluxo 4: Segregação de tipos PublicSessionState vs MasterSessionState (feliz)
Dado um objeto tipado como MasterSessionState
Quando ele é atribuído a um consumidor que espera PublicSessionState
Então o TypeScript aceita a atribuição por herança estrutural
E campos privados (privateNotes, loreSummary, milestones, recentEvents) não existem na definição de PublicSessionState
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| Schemas Zod de validação de borda e enums + `DICE_SIDES` (RF-01, RF-02) 🟢 | Must | Consumidos diretamente por todas as rotas HTTP e pelo `SessionGateway` em `apps/server`; removê-los ou quebrá-los impede compilação e validação de entrada. |
| Interfaces de domínio/DTO (`Campaign`, `Scenario2D`, `Character`, `PublicSessionState`, `MasterSessionState`, `CampaignDetail`) e reexportação ESM (RF-03, RF-05) 🟢 | Must | Contrato de tipagem compartilhado por `apps/server` e `apps/web` (22 chamadas em `masterApi` + eventos Socket.IO). |
| Catálogo `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e `createEmptyGroundGrid` (RF-04) 🟢 | Must | `TILESET_THEMES` determina colisão no servidor (`SessionEngine.handlePlayerMove`) e renderização no editor/canvas web. |
| Contrato `CampaignContextPayload` para `GET /context` (Feature 002) 🟢 | Should | Já retornado pelo endpoint `/api/campaigns/:id/context` e testado em `master-api.test.ts:116-122`, embora o consumidor de IA ainda não exista. |
| Correção de `UpdateScenarioSchema` / `UpdateCharacterSchema` (ACH-06 / DT-08) e criação de testes unitários para `@rpg-game/shared` (DT-11) 🟢 | Should (evolução) | Validado para evolução: `PATCH` parcial profundo em `attributes`/`layers` sem defaults sobrescritores ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13]) e suíte unitária com Vitest visando cobertura mínima de 70% em `packages/shared` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-19]). |
| Remoção de `status: 'paused'` (ACH-12 / DT-16) e validação de `hp <= maxHp` / limites de grid 🟢 | Could (evolução) | Validado para evolução: remover `'paused'` enquanto não houver máquina de estados formal ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-9]) e bloquear `hp > maxHp` no HP normal além de validar coordenadas contra o grid ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-14]). |

> Prioridade inferida pela posição de `@rpg-game/shared` como dependência raiz de ambos os apps (`apps/server` e `apps/web`) e pela criticidade na validação de borda.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `packages/shared/package.json` | Metadados `@rpg-game/shared`, exports ESM (`dist/index.{js,d.ts}`), dependência `zod ^3.24.2` | 🟢 |
| `packages/shared/tsconfig.json` | Configuração de compilação (`declaration`, `declarationMap`, `sourceMap`) | 🟢 |
| `packages/shared/src/index.ts` | Barrel reexportando `./schemas.js` e `./tilesets.js` | 🟢 |
| `packages/shared/src/schemas.ts` | 8 enums Zod, `DICE_SIDES`, 24 schemas de objeto/comando, 13 tipos inferidos e 13 interfaces de domínio/DTO | 🟢 |
| `packages/shared/src/tilesets.ts` | `TileDefinition`, `TilesetThemeDefinition`, `SpriteDefinition`, `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid` | 🟢 |
| `apps/server/src/modules/**` | Consumidores diretos dos schemas Zod, tipos de domínio, `DICE_SIDES`, `TILESET_THEMES` e `createEmptyGroundGrid` | 🟢 |
| `apps/web/src/**` | Consumidores diretos dos tipos de domínio, `TILESET_THEMES`, `SPRITE_CATALOG`, `DYNAMIC_ELEMENT_ICONS` e `createEmptyGroundGrid` | 🟢 |
