# Cenários

> Especificação de requisitos da unit de módulo `cenarios` (módulo legado `apps/server/src/modules/scenarios` + contratos de cenário/tileset em `packages/shared/src/{schemas,tilesets}.ts`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.
> Sub-unit de caso de uso: `cenarios/upload-imagens/`.

## Visão Geral

Módulo responsável pelo ciclo de vida dos mapas 2D (`Scenario2D`) vinculados a uma campanha, suportando o modelo híbrido de cenários em grade por peças (`tilemap`) ou imagem personalizada sobreposta por grade lógica (`image_grid`) (`scenario.repository.ts:47-192`, `adrs/009-cenarios-hibridos-e-upload.md`). 🟢 Fornece persistência em SQLite, validação estrutural, promoção automática do primeiro cenário ativo da campanha e a rota de upload de imagem de fundo detalhada em `cenarios/upload-imagens/`. 🟢

## Responsabilidades

- Criar, atualizar e excluir cenários 2D isolados por campanha (`campaign_id`) após validação de posse do Mestre via `CampaignRepository.requireOwned`. 🟢
- Fornecer consultas internas de listagem (`listByCampaign`) e busca (`findById`) consumidas por `campanhas` (`CampaignDetail`, `GET /context`) e `sessoes` (`SessionEngine`), sem expor endpoint `GET` dedicado no roteador de cenários. 🟢
- Suportar os modos híbridos `tilemap` (com temas de tileset `tavern`, `forest`, `dungeon`, `custom`) e `image_grid` (exigindo `backgroundImageUrl`), compartilhando a mesma grade lógica de camadas (`ground`, `obstacles`, `dynamicElements`, `atmosphere`) e pontos de entrada (`spawnPoints`). 🟢
- Promover automaticamente o primeiro cenário criado em uma campanha a `campaigns.current_scenario_id` e limpar essa referência quando o cenário atual é excluído. 🟢
- Expor o endpoint global de upload de imagens de cenário (`POST /api/uploads/scenario-image`) delegando validação de arquivo e gravação à sub-unit `cenarios/upload-imagens/`. 🟢

## Regras de Negócio

- **Isolamento por campanha e Mestre (RN-01):** todas as mutações de cenário (`POST`, `PATCH`, `DELETE`) exigem `campaigns.requireOwned(campaignId, req.master!.id)` antes de acessar `scenarios_2d`, e as consultas/exclusões filtram `id` e `campaign_id` (`scenario.routes.ts:39,51,62`, `scenario.repository.ts:50-64,144,182`). 🟢
- **Modos híbridos `tilemap` vs `image_grid` (RN-08):** todo cenário opera em `mode = 'tilemap'` ou `mode = 'image_grid'`; quando `mode === 'image_grid'`, `backgroundImageUrl` não-vazio é obrigatório tanto na criação quanto na atualização, lançando `400 VALIDATION_ERROR` (`Cenários com imagem personalizada exigem uma imagem de fundo enviada.`) caso contrário (`scenario.repository.ts:79-81,149-153`). 🟢
- **Dimensões da grade e valores padrão:** `gridWidth` deve ser inteiro em `6..40` (padrão `16`), `gridHeight` inteiro em `6..30` (padrão `12`), `name` string trimmed de `2..100` caracteres, `tilesetTheme` em `tavern | forest | dungeon | custom` (padrão `'tavern'`) e `atmosphere` em `default | night | fog | tension` (padrão `'default'`) (`packages/shared/src/schemas.ts:4-6,83-104`). 🟢
- **Inicialização e validação parcial de `ground` (ACH-09):** na criação, se `layers.ground` for enviado com `layers.ground.length === gridHeight`, a matriz é aceita como está **sem validar se cada linha possui largura igual a `gridWidth`** nem se os IDs de tile pertencem ao `tilesetTheme`; caso contrário, é gerada uma grade preenchida com tile `0` via `createEmptyGroundGrid(gridWidth, gridHeight, 0)` (`scenario.repository.ts:85-88`, `packages/shared/src/tilesets.ts:97-99`). 🟢
- **Ponto de entrada (`spawnPoints`) padrão:** se `spawnPoints` for omitido ou vazio na criação, o repositório persiste automaticamente `[{ x: 1, y: 1, label: 'Entrada' }]` (`scenario.repository.ts:97-100`). 🟢
- **Ausência de validação espacial em camadas e spawns:** coordenadas `(x, y)` de `obstacles`, `dynamicElements` e `spawnPoints` exigem apenas inteiros `>= 0`, sem checagem contra `gridWidth`/`gridHeight` na criação ou edição; ao redimensionar um cenário em `PATCH`, `ground` tampouco é revalidado ou redimensionado (`packages/shared/src/schemas.ts:62-88`, `scenario.repository.ts:156-175`). 🟢
- **Promoção automática do primeiro cenário (IR-03):** ao criar um cenário, `campaigns.current_scenario_id` é atualizado com `COALESCE(current_scenario_id, ?)` (junto com `campaigns.updated_at`), promovendo o primeiro cenário da campanha como atual sem sobrescrever um cenário já selecionado (`scenario.repository.ts:122-125`). 🟢
- **Limpeza incompleta na exclusão — sessão órfã (ACH-09):** `delete()` remove a linha em `scenarios_2d` (lançando `404 NOT_FOUND` se `changes === 0`) e zera `campaigns.current_scenario_id` caso apontasse para o cenário excluído (`CASE WHEN current_scenario_id = ? THEN NULL ELSE current_scenario_id END`), **mas não atualiza `live_sessions.active_scenario_id`**, deixando sessões com referência órfã (`scenario.repository.ts:180-191`, `001_initial_schema.sql:80`). 🟢 Em sessões ativas, `SessionEngine` resolve `activeScenario` como `null` (removendo limite superior do grid na movimentação) e `closeSession` pode gravar o ID órfão de volta em `campaigns.current_scenario_id` (`session-engine.ts:531-565,642-645,671-673`). 🟢
- **Reaplicação de defaults em subcampos de `layers` no `PATCH` (ACH-06 / IR-18):** em `UpdateScenarioSchema = CreateScenarioSchema.partial()` (Zod `^3.24.2`), campos de nível raiz omitidos (`gridWidth`, `gridHeight`, `tilesetTheme`, `backgroundImageUrl`, `layers`, `spawnPoints`) retornam `undefined` (`.partial()` envolve `ZodDefault` em `ZodOptional`) e são preservados por `?? existing.*` em `ScenarioRepository.update` (portanto um `PATCH` que envie apenas `{ name }` em cenário `image_grid` preserva `backgroundImageUrl` e funciona); **porém**, se o cliente enviar um objeto `layers` parcial (ex.: `{ layers: { atmosphere: 'night' } }`), `ScenarioLayersSchema` (não-parcial) preenche `ground: []`, `obstacles: []` e `dynamicElements: []`, e `ScenarioRepository.update` substitui `layers_json` integralmente, apagando as camadas omitidas (`packages/shared/src/schemas.ts:83-106`, `scenario.routes.ts:52-53`, `scenario.repository.ts:149-174`). 🟢
- **Catalogação de tiles sólidos para colisão:** os 4 temas (`tavern`, `forest`, `dungeon`, `custom`) definem tiles com propriedade `solid: boolean` em `TILESET_THEMES`; apenas em modo `tilemap` o `SessionEngine` consulta `tileDef.solid` para bloquear movimento de jogadores, enquanto `obstacles` bloqueiam em ambos os modos (`packages/shared/src/tilesets.ts:27-76`, `session-engine.ts:550-562`). 🟢
- **Exclusão não remove imagem em disco nem notifica sessão ao vivo:** excluir um cenário ou alterar seu `backgroundImageUrl` não apaga o arquivo correspondente em `UPLOAD_DIR` (`scenario.repository.ts:156-191`), e mutações em cenários via HTTP não disparam broadcast WebSocket para sessões ativas (`apps/server/src/app.ts:65`). 🟢
- **Vazamento potencial de `dynamicElements` ocultos (ACH-02):** `DynamicElementSchema` nasce com `visible: false` por padrão (`schemas.ts:73`), mas todo o objeto `layers.dynamicElements` do cenário ativo é incluído integralmente na projeção pública `PublicSessionState.activeScenario` (`session-engine.ts:671-673,730`). 🟢
- **Política desejada para exclusão/edição durante sessão ativa (decisão validada para evolução — ACH-09):** no código legado atual, `ScenarioRepository.update` e `ScenarioRepository.delete` (`scenario.repository.ts:130-191`) operam sem verificar `live_sessions.active_scenario_id`, sem bloquear exclusão em sessão ativa e sem notificar clientes via WebSocket. Decisão validada para evolução/reimplementação: bloquear a exclusão de cenários utilizados por sessões abertas; permitir edições controladas, notificando os clientes via WebSocket (`onScenarioChanged`) e revalidando/reposicionando posições caso o grid seja alterado ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-15]). 🟢

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Criar cenário 2D em modo `tilemap` ou `image_grid` vinculado a uma campanha do Mestre 🟢 | Must | `POST /api/campaigns/:campaignId/scenarios` valida posse e schema Zod, exige `backgroundImageUrl` em `image_grid`, normaliza `ground` e `spawnPoints`, promove 1º cenário a `current_scenario_id` e responde `201` com `{ scenario }`. |
| RF-02 | Atualizar cenário 2D existente da campanha 🟢 | Must | `PATCH /api/campaigns/:campaignId/scenarios/:scenarioId` valida posse e schema, impede estado `image_grid` sem `backgroundImageUrl`, persiste alterações, atualiza `updated_at` do cenário e da campanha e responde `200` com `{ scenario }`. |
| RF-03 | Excluir cenário 2D da campanha e limpar referência ativa da campanha 🟢 | Must | `DELETE /api/campaigns/:campaignId/scenarios/:scenarioId` valida posse, remove registro em `scenarios_2d`, zera `campaigns.current_scenario_id` se coincidir e responde `200` com `{ deletedId }`. |
| RF-04 | Listar cenários da campanha ordenados por criação (`created_at ASC`) e consultar cenário por ID para consumidores internos 🟢 | Must | `ScenarioRepository.listByCampaign` e `findById` desserializam `layers_json` e `spawn_points_json` para `Scenario2D`, alimentando `CampaignDetail`, `GET /context` e `SessionEngine`. |
| RF-05 | Fornecer catálogo compartilhado de tilesets (`tavern`, `forest`, `dungeon`, `custom`), ícones de elementos dinâmicos e gerador de grade vazia 🟢 | Must | `packages/shared/src/tilesets.ts` expõe `TILESET_THEMES`, `DYNAMIC_ELEMENT_ICONS` e `createEmptyGroundGrid` usados pelo servidor e pelo editor web. |
| RF-06 | Receber upload validado de imagem de fundo para cenários `image_grid` 🟢 | Must | `POST /api/uploads/scenario-image` valida campo `image`, limite de 5 MB, MIME e magic bytes e retorna `201` com `{ url, mimeType, sizeBytes }` (detalhado em `cenarios/upload-imagens/`). |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | Todas as rotas de cenários passam pelo middleware `masterAuth` e todas as rotas `/campaigns/:campaignId/scenarios*` validam propriedade da campanha via `campaigns.requireOwned` | `apps/server/src/app.ts:65`, `apps/server/src/modules/scenarios/scenario.routes.ts:39,51,62` | 🟢 |
| Segurança | Payloads JSON de criação/atualização limitados a 2 MB globalmente e validados na borda com schemas Zod (limites explícitos de grid `6..40 x 6..30`, nome `2..100`, labels `<= 60..80`) | `apps/server/src/app.ts:41`, `packages/shared/src/schemas.ts:62-106`, `apps/server/src/modules/scenarios/scenario.routes.ts:40,52` | 🟢 |
| Integridade | Exclusão em cascata de cenários ao excluir a campanha (`REFERENCES campaigns(id) ON DELETE CASCADE`) com `PRAGMA foreign_keys = ON` e índice dedicado `idx_scenarios_campaign(campaign_id)` | `apps/server/src/db/migrations/001_initial_schema.sql:46-59,112` | 🟢 |
| Observabilidade | Criação de cenário e upload de imagem emitem logs estruturados JSON (`scenario.created`, `scenario.image_uploaded`); `PATCH` e `DELETE` não emitem logs | `apps/server/src/modules/scenarios/scenario.routes.ts:30,42,49-68` | 🟢 |

> Inferido a partir do código. Validar com equipe de operações.

## Critérios de Aceitação

```gherkin
# Fluxo 1: Criação de cenário tilemap e promoção automática (feliz e falha)
Dado uma campanha pertencente ao Mestre sem cenário atual (currentScenarioId = null)
Quando o Mestre envia POST /api/campaigns/:campaignId/scenarios com name "Salão da Taverna", mode "tilemap", gridWidth 12, gridHeight 10 e tilesetTheme "tavern"
Então a API responde 201 com { scenario } contendo ground de 10 linhas por 12 colunas e spawnPoints padrão [{ x: 1, y: 1, label: "Entrada" }]
E campaigns.current_scenario_id passa a apontar para scenario.id

Dado uma campanha pertencente ao Mestre
Quando o Mestre envia POST /api/campaigns/:campaignId/scenarios com mode "tilemap" e gridWidth 50 (acima do máximo 40)
Então a API responde 400 com código VALIDATION_ERROR e nenhum cenário é inserido

# Fluxo 2: Criação de cenário image_grid (feliz e falha)
Dado uma imagem previamente enviada retornando url "/uploads/mapa.png"
Quando o Mestre envia POST /api/campaigns/:campaignId/scenarios com name "Mapa Ilustrado", mode "image_grid", tilesetTheme "custom" e backgroundImageUrl "/uploads/mapa.png"
Então a API responde 201 com { scenario } contendo mode "image_grid", backgroundImageUrl "/uploads/mapa.png" e ground preenchido com zeros no tamanho do grid

Dado uma campanha pertencente ao Mestre
Quando o Mestre envia POST /api/campaigns/:campaignId/scenarios com name "Mapa Sem Fundo", mode "image_grid" e backgroundImageUrl nulo ou omitido
Então a API responde 400 com código VALIDATION_ERROR e mensagem "Cenários com imagem personalizada exigem uma imagem de fundo enviada."

# Fluxo 3: Atualização de cenário (feliz e falha)
Dado um cenário existente na campanha do Mestre
Quando o Mestre envia PATCH /api/campaigns/:campaignId/scenarios/:scenarioId com payload completo válido alterando name e obstacles
Então a API responde 200 com { scenario } atualizado e campaigns.updated_at é atualizado

Dado um cenário existente na campanha do Mestre (ou um scenarioId inexistente)
Quando o Mestre envia PATCH /api/campaigns/:campaignId/scenarios/id-inexistente com payload válido
Então a API responde 404 com código NOT_FOUND e mensagem "Cenário 2D não encontrado."

Dado um cenário existente em modo tilemap
Quando o Mestre envia PATCH /api/campaigns/:campaignId/scenarios/:scenarioId alterando mode para "image_grid" sem backgroundImageUrl
Então a API responde 400 com código VALIDATION_ERROR e mensagem "Cenários com imagem personalizada exigem uma imagem de fundo enviada."

# Fluxo 4: Exclusão de cenário (feliz e falha)
Dado um cenário que é o currentScenarioId da campanha
Quando o Mestre envia DELETE /api/campaigns/:campaignId/scenarios/:scenarioId
Então a API responde 200 com { deletedId: scenarioId }, o registro é removido de scenarios_2d e campaigns.current_scenario_id passa a ser null

Dado um scenarioId inexistente ou pertencente a outra campanha
Quando o Mestre envia DELETE /api/campaigns/:campaignId/scenarios/:scenarioId
Então a API responde 404 com código NOT_FOUND e mensagem "Cenário 2D não encontrado."
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|-----------|--------|---------------|
| CRUD de cenários híbridos (`tilemap` e `image_grid`) com isolamento por campanha (RF-01, RF-02, RF-03) 🟢 | Must | Núcleo da preparação de mapas 2D e pré-requisito para visualização e colisão em sessões ao vivo; criação coberta por `apps/server/tests/master-api.test.ts:145-178`. |
| Leitura por campanha e por ID (`listByCampaign`, `findById`) e catálogo `TILESET_THEMES` (RF-04, RF-05) 🟢 | Must | Consumidos diretamente por `campanhas` (`buildCampaignDetail`, `GET /context`) e `sessoes` (`SessionEngine.changeScenario`, `handlePlayerMove`, `getPublicState`). |
| Upload validado de imagem de fundo (RF-06) 🟢 | Must | Pré-requisito obrigatório para o modo `image_grid` (RN-08); coberto por `apps/server/tests/master-api.test.ts:125-142`. |
| Promoção automática do primeiro cenário a `current_scenario_id` e limpeza na exclusão (IR-03) 🟢 | Should | Melhora ergonomia na preparação e início de sessão sem exigir seleção manual prévia, mas `PATCH /campaigns/:id` permite definir `currentScenarioId` manualmente. |
| Correção de `UpdateScenarioSchema.layers` parcial profundo sem defaults (ACH-06), bloqueio de exclusão em sessão aberta com edição controlada/revalidação de grid (ACH-09) e validação integral do objeto final 🟢 | Should | Ainda não implementadas no legado (que sobrescreve subcampos omitidos de `layers` e permite `DELETE` deixando `live_sessions.active_scenario_id` órfão); decisões validadas: `PATCH` parcial profundo preservando subcampos omitidos e validando objeto final completo; bloquear exclusão de cenários em sessões abertas e permitir edições controladas com `onScenarioChanged` e revalidação/reposicionamento de posições quando o grid mudar ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-13, questions.md#pergunta-15]). |
| Limpeza de arquivos de imagem órfãos em disco (DT-13) e notificação WebSocket em tempo real ao editar cenário (`onScenarioChanged`) 🟢 | Could | Ausentes no legado; decisões validadas: combinar exclusão imediata via `AssetStorage.delete` (checando referências) com GC periódico e cotas de armazenamento, e notificar clientes via WebSocket (`onScenarioChanged`) em edições controladas de cenário ativo ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-15, questions.md#pergunta-16]). |

> Prioridade inferida por frequência de chamada, posição na cadeia de dependências (`campanhas` e `sessoes`) e cobertura em `apps/server/tests/master-api.test.ts`.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `apps/server/src/modules/scenarios/scenario.repository.ts` | `ScenarioRepository` (`listByCampaign`, `findById`, `create`, `update`, `delete`), `mapScenario` | 🟢 |
| `apps/server/src/modules/scenarios/scenario.routes.ts` | `createScenarioRoutes` (`POST /uploads/scenario-image`, `POST /campaigns/:campaignId/scenarios`, `PATCH /campaigns/:campaignId/scenarios/:scenarioId`, `DELETE /campaigns/:campaignId/scenarios/:scenarioId`) | 🟢 |
| `apps/server/src/storage/asset-storage.ts` | `AssetStorage`, `LocalAssetStorage`, `hasValidMagicBytes`, `MAX_SCENARIO_IMAGE_BYTES`, `ALLOWED_IMAGE_MIMES` | 🟢 |
| `packages/shared/src/schemas.ts` | `ScenarioModeSchema`, `TilesetThemeSchema`, `AtmosphereSchema`, `GridObstacleSchema`, `DynamicElementSchema`, `SpawnPointSchema`, `ScenarioLayersSchema`, `CreateScenarioSchema`, `UpdateScenarioSchema`, `Scenario2D` | 🟢 |
| `packages/shared/src/tilesets.ts` | `TILESET_THEMES`, `DYNAMIC_ELEMENT_ICONS`, `createEmptyGroundGrid` | 🟢 |
| `apps/server/src/db/migrations/001_initial_schema.sql` | Tabela `scenarios_2d`, índice `idx_scenarios_campaign`, colunas `campaigns.current_scenario_id` e `live_sessions.active_scenario_id` | 🟢 |
| `apps/server/src/app.ts` | Montagem de `/uploads` estático e `createScenarioRoutes` sob `/api` + `masterAuth` | 🟢 |
| `apps/server/tests/master-api.test.ts` | Testes de integração de upload de imagem (rejeição 415 e PNG 201) e criação de cenários `tilemap` e `image_grid` (sem testes de `PATCH` ou `DELETE`) | 🟢 |
