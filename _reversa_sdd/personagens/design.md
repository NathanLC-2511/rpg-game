# Personagens, Design Técnico

> Especificação de design técnico da unit `personagens` (módulo legado `apps/server/src/modules/characters`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Interface

### Endpoints HTTP (montados sob `/api` com middleware `masterAuth`) 🟢

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/campaigns/:campaignId/characters` | Path `campaignId: string`, Body `CreateCharacterSchema` | `{ character: Character }` | 201, 400, 401, 404 |
| PATCH | `/api/campaigns/:campaignId/characters/:characterId` | Path `campaignId`, `characterId`, Body `UpdateCharacterSchema` | `{ character: Character }` | 200, 400, 401, 404 |
| DELETE | `/api/campaigns/:campaignId/characters/:characterId` | Path `campaignId`, `characterId` | `{ deletedId: string }` | 200, 401, 404 |

> Não há rotas `GET` neste módulo; personagens são lidos via `CampaignDetail.characters` (`GET /api/campaigns/:campaignId`), `CampaignContextPayload.characters` (`GET /api/campaigns/:campaignId/context`) ou `PublicSessionState.tokens` / `participants`. 🟢

### Classes e Funções (`character.repository.ts` e `character.routes.ts`) 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `createCharacterRoutes` | `(deps: { campaigns: CampaignRepository; characters: CharacterRepository; onCharacterChanged?: (campaignId: string) => void })` | `Router` | Registra `POST`, `PATCH` e `DELETE` com validação de posse, Zod e propagação de erro via `next(err)` (`character.routes.ts:6-49`). |
| `mapCharacter` | `(row: CharacterRow)` | `Character` | Converte `snake_case` → `camelCase` e faz merge `{ ...DEFAULT_ATTRIBUTES, ...JSON.parse(row.attributes_json || '{}') }` (`character.repository.ts:28-41`). |
| `CharacterRepository.listByCampaign` | `(campaignId: string)` | `Character[]` | Executa `SELECT * FROM characters WHERE campaign_id = ? ORDER BY name ASC` (`character.repository.ts:46-51`). |
| `CharacterRepository.findById` | `(characterId: string, campaignId?: string)` | `Character \| null` | Filtra por `id` e, quando `campaignId` é fornecido, também por `campaign_id` (`character.repository.ts:53-60`). |
| `CharacterRepository.create` | `(campaignId: string, data)` | `Character` | Gera UUID (`crypto.randomUUID()`), mescla `attributes` com `DEFAULT_ATTRIBUTES`, aplica defaults (`'Aventureiro'`, `'hero-knight'`, `''`, `1`, `1`), insere e atualiza `campaigns.updated_at` (`character.repository.ts:62-98`). |
| `CharacterRepository.update` | `(campaignId: string, characterId: string, data)` | `Character` | Busca `existing` (404 se ausente), faz merge raso em `attributes` (`{ ...existing.attributes, ...data.attributes }`), aplica `??` nos demais campos e atualiza `campaigns.updated_at` (`character.repository.ts:100-144`). |
| `CharacterRepository.updatePosition` | `(characterId: string, posX: number, posY: number)` | `void` | Executa `UPDATE characters SET pos_x = ?, pos_y = ?, updated_at = ? WHERE id = ?` sem validação nem atualização de `campaigns.updated_at` (`character.repository.ts:146-150`). |
| `CharacterRepository.delete` | `(campaignId: string, characterId: string)` | `{ deletedId: string }` | Deleta filtrando `id` e `campaign_id`; lança `HttpError(404)` se `result.changes === 0`; atualiza `campaigns.updated_at` (`character.repository.ts:152-161`). |

## Fluxo Principal

### Criação de personagem (`POST /api/campaigns/:campaignId/characters`) 🟢
1. Middleware `masterAuth` popula `req.master` (`apps/server/src/app.ts:66-74`).
2. Rota chama `deps.campaigns.requireOwned(req.params.campaignId, req.master!.id)` para garantir que a campanha existe e pertence ao Mestre (`character.routes.ts:15`).
3. `CreateCharacterSchema.parse(req.body)` valida o corpo e preenche defaults (`archetype`, `spriteId`, `attributes`, `notes`, `posX=1`, `posY=1`) (`character.routes.ts:16`, `packages/shared/src/schemas.ts:117-132`).
4. `CharacterRepository.create` gera UUID, mescla `attributes` com `DEFAULT_ATTRIBUTES`, insere a linha em `characters`, atualiza `campaigns.updated_at` e relê o registro com `findById(id, campaignId)!` (`character.repository.ts:74-97`).
5. `deps.onCharacterChanged?.(req.params.campaignId)` invoca `gateway.broadcastCampaignUpdate(campaignId)`, que verifica se há sessão ativa e emite `session:state` e `session:master_state` (`character.routes.ts:18`, `app.ts:72`, `session.gateway.ts:63-68`).
6. Rota responde HTTP `201` com `{ character }` (`character.routes.ts:19`).

### Atualização de personagem (`PATCH /api/campaigns/:campaignId/characters/:characterId`) 🟢
1. `masterAuth` e `deps.campaigns.requireOwned` validam acesso à campanha (`character.routes.ts:27`).
2. `UpdateCharacterSchema.parse(req.body)` valida o corpo — **atenção (ACH-06/IR-18):** campos omitidos com `.default(...)` em `CreateCharacterSchema` são preenchidos pelo Zod antes de chegar ao repositório (`character.routes.ts:28`, `schemas.ts:134`).
3. `CharacterRepository.update` carrega o registro existente (ou lança `404`), executa merge raso em `attributes`, atualiza todas as colunas de `characters`, toca `campaigns.updated_at` e relê o personagem (`character.repository.ts:113-143`).
4. `deps.onCharacterChanged?.(req.params.campaignId)` sincroniza eventual sessão ativa e a rota responde HTTP `200` com `{ character }` (`character.routes.ts:30-31`).

### Exclusão de personagem (`DELETE /api/campaigns/:campaignId/characters/:characterId`) 🟢
1. `masterAuth` e `deps.campaigns.requireOwned` validam acesso à campanha (`character.routes.ts:39`).
2. `CharacterRepository.delete` executa `DELETE FROM characters WHERE id = ? AND campaign_id = ?`; com `PRAGMA foreign_keys = ON`, o SQLite dispara `ON DELETE CASCADE` em `session_participants(character_id)` (IR-15) (`character.repository.ts:153-155`, `001_initial_schema.sql:90`, `database.ts:13`).
3. Se `result.changes === 0`, lança `HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.')`; caso contrário, atualiza `campaigns.updated_at` (`character.repository.ts:156-160`).
4. `deps.onCharacterChanged?.(req.params.campaignId)` dispara broadcast à sessão ativa (já sem o token e o participante) e a rota responde HTTP `200` com `{ deletedId }` (`character.routes.ts:41-42`).

## Fluxos Alternativos

- **Falha de posse ou campanha inexistente:** `campaigns.requireOwned` lança `HttpError(404, 'NOT_FOUND', 'Campanha não encontrada.')` antes mesmo de validar `req.body` (`character.routes.ts:15,27,39`). 🟢
- **Erro de validação Zod:** `CreateCharacterSchema.parse` ou `UpdateCharacterSchema.parse` lança `ZodError`, capturado e encaminhado via `next(err)` ao `errorHandler` → `400 VALIDATION_ERROR` com `details` (`character.routes.ts:20-22,32-34`, `utils/errors.ts:29-41`). 🟢
- **Personagem inexistente ou de outra campanha em `PATCH`/`DELETE`:** lança `HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.')`; `onCharacterChanged` não é chamado (`character.repository.ts:114-116,156-158`). 🟢
- **Sem sessão ativa no `onCharacterChanged`:** `gateway.broadcastCampaignUpdate` consulta `engine.findActiveByCampaign(campaignId)`; recebendo `null`, retorna sem emitir eventos (`session.gateway.ts:63-68`). 🟢
- **JSON malformado em `attributes_json` no banco:** `mapCharacter` chama `JSON.parse(row.attributes_json || '{}')` sem `try/catch`; um JSON corrompido lançaria `SyntaxError` (HTTP `500 INTERNAL_ERROR`) (`character.repository.ts:35`). 🟡
- **Movimentação via `SessionEngine`:** `changeScenario` (reposicionamento fora do grid), `moveTokenByMaster` e `handlePlayerMove` chamam `characters.updatePosition(id, x, y)` diretamente, ignorando validação na camada do repositório e sem acionar `onCharacterChanged` (o próprio `SessionGateway` faz o broadcast) (`session-engine.ts:419,493,573`). 🟢

## Dependências

- **`node:sqlite` (`DatabaseSync`) e `node:crypto`** — persistência síncrona direta em `characters` (e `UPDATE campaigns SET updated_at`) e geração de UUID v4 (`character.repository.ts:1-2,74`). 🟢
- **`@rpg-game/shared`** — schemas Zod (`CharacterAttributesSchema`, `CreateCharacterSchema`, `UpdateCharacterSchema`) e tipos (`Character`, `CharacterAttributes`) (`character.repository.ts:3`, `character.routes.ts:2`). 🟢
- **`CampaignRepository` (`campanhas`)** — usado nas 3 rotas para `requireOwned(campaignId, req.master!.id)` (`character.routes.ts:3,15,27,39`). 🟢
- **`HttpError` (`nucleo-servidor`)** — padronização de respostas 404 no repositório (`character.repository.ts:4,115,157`). 🟢
- **`SessionGateway.broadcastCampaignUpdate` (`sessoes`, via callback `onCharacterChanged`)** — acoplamento invertido via função opcional injetada em `app.ts:72` para evitar dependência direta do módulo `characters` sobre `SessionGateway`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Inversão de dependência por callback `onCharacterChanged?: (campaignId: string) => void` para notificar a sessão sem importar `SessionGateway` nas rotas de personagem | `apps/server/src/modules/characters/character.routes.ts:9,18,30,41`, `apps/server/src/app.ts:72` | 🟢 |
| Atributos armazenados como blob JSON (`attributes_json`) com fallback em memória (`DEFAULT_ATTRIBUTES`) na criação e leitura, facilitando adição futura de atributos sem migração SQL | `apps/server/src/modules/characters/character.repository.ts:19-26,35,76`, `001_initial_schema.sql:67` | 🟡 |
| Duplicação de defaults em 3 camadas: SQLite (`DEFAULT`), Zod (`CreateCharacterSchema`) e repositório (`DEFAULT_ATTRIBUTES` / `||` / `??`) | `001_initial_schema.sql:65-70`, `packages/shared/src/schemas.ts:108-132`, `character.repository.ts:19-26,87-92` | 🟢 |
| `UpdateCharacterSchema` derivado por `CreateCharacterSchema.partial()` em vez de schema explícito sem defaults, causando bug de reaplicação de defaults (ACH-06 / IR-18) | `packages/shared/src/schemas.ts:134` | 🟢 |
| `updatePosition` separado de `update` como atalho enxuto e sem validações para o `SessionEngine` (não toca `campaigns.updated_at` nem valida existência/grid) | `apps/server/src/modules/characters/character.repository.ts:146-150`, `session-engine.ts:419,493,573` | 🟢 |
| Ausência de índice em `characters(campaign_id)` no schema SQLite (diferente de `scenarios_2d` e `story_milestones`), implicando full table scan em `listByCampaign` | `apps/server/src/db/migrations/001_initial_schema.sql:61-72,110-114` | 🟢 |
| Mutações de `characters` e `UPDATE campaigns SET updated_at` executadas em dois statements separados sem transação explícita | `apps/server/src/modules/characters/character.repository.ts:78-96,123-142,153-159` | 🟢 |

## Estado Interno

O módulo `personagens` é **stateless em memória** (`CharacterRepository` armazena apenas `this.db`). Todo estado persistido reside na tabela `characters` (`apps/server/src/db/migrations/001_initial_schema.sql:61-72`): 🟢

- **`characters`**:
  - `id TEXT PRIMARY KEY` (UUID v4)
  - `campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE`
  - `name TEXT NOT NULL`
  - `archetype TEXT NOT NULL DEFAULT 'Aventureiro'`
  - `sprite_id TEXT NOT NULL DEFAULT 'hero-knight'`
  - `attributes_json TEXT NOT NULL DEFAULT '{}'` (JSON de `CharacterAttributes`)
  - `notes TEXT NOT NULL DEFAULT ''`
  - `pos_x INTEGER NOT NULL DEFAULT 1`
  - `pos_y INTEGER NOT NULL DEFAULT 1`
  - `updated_at TEXT NOT NULL` (ISO-8601)

Efeitos colaterais em outras tabelas:
- `campaigns.updated_at` atualizado em `create`, `update` e `delete` (`character.repository.ts:96,142,159`). 🟢
- `session_participants` afetada por `ON DELETE CASCADE` ao excluir personagem (`001_initial_schema.sql:90`). 🟢

## Observabilidade

- **Logs:** o módulo **não emite nenhum log** (`logger` não é importado nem em `character.routes.ts` nem em `character.repository.ts`), diferentemente de `campaign.routes.ts` e `session.gateway.ts`. 🟢
- **Métricas e traces:** inexistentes no módulo. 🟢

## Riscos e Lacunas

- 🔴 **Sobrescrita silenciosa em `PATCH` parcial (ACH-06 / IR-18):** `UpdateCharacterSchema = CreateCharacterSchema.partial()` reaplica defaults (`archetype='Aventureiro'`, `spriteId='hero-knight'`, `attributes` padrão, `notes=''`, `posX=1`, `posY=1`) sempre que campos são omitidos no `PATCH`. Requer decisão: corrigir para schema parcial sem defaults (preservando dados existentes) ou manter compatibilidade estrita com clientes que enviam objeto completo.
- 🔴 **Exclusão de personagem durante sessão ativa e `active_player_id` órfão (IR-15):** o `ON DELETE CASCADE` apaga silenciosamente o registro em `session_participants` e invalida o `playerToken`; caso o participante excluído fosse o `live_sessions.active_player_id` (coluna sem FK em `001_initial_schema.sql:79`), o ponteiro de turno ativo permanece apontando para um participante inexistente. Requer decisão se a exclusão deve ser bloqueada em sessão ativa ou limpar `active_player_id`.
- 🔴 **Regras de domínio para `hp <= maxHp` (IR-17) e posição inicial/editada contra grid (ACH-08):** definir se `hp > maxHp` deve ser rejeitado (ou permitido para HP temporário) e se `create`/`update` devem validar `(posX, posY)` contra o cenário atual e distribuir spawns distintos em vez de empilhar todos em `(1,1)`.
- 🟡 **Ausência de índice em `characters(campaign_id)`:** consultas frequentes de `listByCampaign` (inclusive a cada movimento de jogador para checagem `TILE_OCCUPIED` em `session-engine.ts:567`) realizam varredura completa na tabela `characters`.
- 🟡 **`updatePosition` sem validação de existência ou escopo de campanha:** confia integralmente no chamador (`SessionEngine`); chamadas indevidas de futuros módulos podem gravar coordenadas negativas ou falhar silenciosamente para IDs inválidos.
- 🟡 **`mapCharacter` sem proteção para JSON corrompido:** `JSON.parse(row.attributes_json || '{}')` pode lançar erro não tratado caso o banco contenha dado inválido.
- 🟡 **Cobertura de testes insuficiente:** `master-api.test.ts` testa apenas `POST /characters`; `PATCH`, `DELETE`, cascade em sessão ativa, erros `400`/`404` e disparo de `onCharacterChanged` não possuem testes dedicados.
