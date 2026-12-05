# Personagens, Tarefas de Implementação

> Especificação de tarefas executáveis para reimplementar a unit `personagens` a partir do legado (`apps/server/src/modules/characters`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Pré-requisitos

- [ ] Contratos Zod e tipos (`CharacterAttributesSchema`, `CreateCharacterSchema`, `UpdateCharacterSchema`, `CharacterAttributes`, `Character`) disponíveis em `@rpg-game/shared` (`packages/shared/src/schemas.ts:108-134,192,247-258`)
- [ ] Banco SQLite com `PRAGMA foreign_keys = ON` e tabelas `campaigns`, `characters` e `session_participants` (com `ON DELETE CASCADE`) aplicadas (`apps/server/src/db/database.ts:13`, `apps/server/src/db/migrations/001_initial_schema.sql:61-98`)
- [ ] `CampaignRepository.requireOwned`, `HttpError`, `errorHandler` e middleware `masterAuth` (`req.master`) disponíveis
- [ ] Callback `gateway.broadcastCampaignUpdate(campaignId)` disponível no `SessionGateway` para injeção em `onCharacterChanged` (`apps/server/src/app.ts:72`, `apps/server/src/modules/sessions/session.gateway.ts:63-68`)

## Tarefas

> Cada tarefa referencia o arquivo do legado de onde o comportamento foi extraído.

- [ ] T-01, Implementar `DEFAULT_ATTRIBUTES`, mapeador `mapCharacter(row)` e classe base `CharacterRepository(db)`
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:6-44`
  - Critério de pronto: `mapCharacter` converte colunas `snake_case` → `camelCase` e faz merge `{ ...DEFAULT_ATTRIBUTES, ...JSON.parse(row.attributes_json || '{}') }` garantindo todos os 6 atributos preenchidos mesmo quando `attributes_json` for `'{}'` ou parcial.
  - Confiança: 🟢

- [ ] T-02, Implementar consultas `listByCampaign(campaignId)` e `findById(characterId, campaignId?)`
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:46-60`
  - Critério de pronto: `listByCampaign` retorna `Character[]` filtrado por `campaign_id` e ordenado por `name ASC`; `findById` filtra por `id` (e `campaign_id` quando informado) retornando `Character | null`.
  - Confiança: 🟢

- [ ] T-03, Implementar criação de personagem `create(campaignId, data)`
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:62-98`
  - Critério de pronto: gera UUID via `crypto.randomUUID()`, mescla `attributes` com `DEFAULT_ATTRIBUTES`, aplica fallbacks (`'Aventureiro'`, `'hero-knight'`, `''`, `posX=1`, `posY=1`), insere em `characters`, atualiza `campaigns.updated_at` e retorna o personagem criado via `findById(id, campaignId)!`.
  - Confiança: 🟢

- [ ] T-04, Implementar atualização `update(campaignId, characterId, data)` com merge raso de `attributes`
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:100-144`
  - Critério de pronto: lança `HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.')` se o personagem não existir na campanha; aplica merge raso `{ ...existing.attributes, ...data.attributes }` quando `data.attributes` for passado e `??` para os demais campos; atualiza `characters.updated_at` e `campaigns.updated_at` e retorna o registro atualizado.
  - Confiança: 🟢

- [ ] T-05, Implementar atualização direta de coordenadas `updatePosition(characterId, posX, posY)`
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:146-150`
  - Critério de pronto: executa `UPDATE characters SET pos_x = ?, pos_y = ?, updated_at = ? WHERE id = ?` sem alterar `campaigns.updated_at` e sem lançar erro caso 0 linhas sejam afetadas (compatível com os 3 pontos de chamada em `SessionEngine`).
  - Confiança: 🟢

- [ ] T-06, Implementar exclusão `delete(campaignId, characterId)` compatível com `ON DELETE CASCADE` (IR-15)
  - Origem no legado: `apps/server/src/modules/characters/character.repository.ts:152-161`
  - Critério de pronto: executa `DELETE FROM characters WHERE id = ? AND campaign_id = ?`, lança `HttpError(404, 'NOT_FOUND', 'Personagem não encontrado.')` se `changes === 0`, atualiza `campaigns.updated_at` e retorna `{ deletedId: characterId }`; com `PRAGMA foreign_keys = ON`, remove vínculos em `session_participants` via cascade.
  - Confiança: 🟢

- [ ] T-07, Implementar factory de rotas HTTP `createCharacterRoutes(deps)` com `POST`, `PATCH`, `DELETE` e callback `onCharacterChanged`
  - Origem no legado: `apps/server/src/modules/characters/character.routes.ts:6-49`
  - Critério de pronto: as 3 rotas validam posse via `deps.campaigns.requireOwned(req.params.campaignId, req.master!.id)`, validam corpo via `CreateCharacterSchema` (`POST`) e `UpdateCharacterSchema` (`PATCH`), invocam `deps.onCharacterChanged?.(req.params.campaignId)` após mutação bem-sucedida, respondem `201`/`200`/`200` e encaminham exceções via `next(err)`.
  - Confiança: 🟢

- [ ] T-08, Integrar `createCharacterRoutes` no servidor principal conectando `onCharacterChanged` ao `SessionGateway`
  - Origem no legado: `apps/server/src/app.ts:35,66-74`
  - Critério de pronto: rotas montadas sob `/api` com middleware `masterAuth` e `onCharacterChanged: (campaignId) => gateway.broadcastCampaignUpdate(campaignId)`.
  - Confiança: 🟢

- [ ] T-09, Corrigir (ou preservar explicitamente conforme decisão) a reaplicação de defaults em `UpdateCharacterSchema` (ACH-06 / IR-18)
  - Origem no legado: `packages/shared/src/schemas.ts:108-134`
  - Critério de pronto: se corrigido, definir `UpdateCharacterSchema` (e `attributes` parcial) sem `.default(...)` para que um `PATCH` com `{ "name": "Novo" }` preserve `archetype`, `spriteId`, `attributes`, `notes`, `posX` e `posY` existentes no banco.
  - Confiança: 🟡

- [ ] T-10, Avaliar endurecimento de validações de domínio: `hp <= maxHp` (IR-17), posição contra grid do cenário (ACH-08) e proteção/limpeza de `active_player_id` na exclusão em sessão ativa (IR-15)
  - Origem no legado: `packages/shared/src/schemas.ts:108-132`, `apps/server/src/modules/characters/character.repository.ts:91-92,152-161`, `apps/server/src/db/migrations/001_initial_schema.sql:79,90`
  - Critério de pronto: decisão de produto documentada e, se aprovada, implementada com erros `400 VALIDATION_ERROR` ou limpeza explícita de `live_sessions.active_player_id`.
  - Confiança: 🔴

## Tarefas de Teste

- [ ] TT-01, Teste do happy path completo de criação (`POST` -> 201 com defaults), atualização (`PATCH` -> 200), listagem via `CampaignDetail` (ordenado por `name ASC`) e exclusão (`DELETE` -> 200 `{ deletedId }`)
- [ ] TT-02, Teste dos casos de erro principais: `400 VALIDATION_ERROR` para `name` < 2 chars ou atributos fora da faixa; `404 NOT_FOUND` para campanha inexistente/outro Mestre e para `characterId` inexistente ou de outra campanha em `PATCH`/`DELETE`
- [ ] TT-03, Teste de regressão para ACH-06/IR-18: enviar `PATCH` parcial apenas com `{ "name": "Novo Nome" }` e verificar se campos omitidos (`archetype`, `spriteId`, `attributes`, `notes`, `posX`, `posY`) foram preservados ou sobrescritos conforme especificação aprovada
- [ ] TT-04, Teste de integração do callback `onCharacterChanged`: confirmar que `POST`, `PATCH` e `DELETE` disparam `broadcastCampaignUpdate(campaignId)` (e não disparam quando a operação falha com 400/404)
- [ ] TT-05, Teste de `ON DELETE CASCADE` (IR-15): criar sessão ativa, vincular participante ao personagem, excluir o personagem via `DELETE` e verificar remoção automática em `session_participants` e atualização do estado público da sessão
- [ ] TT-06, Teste unitário de `CharacterRepository`: hidratação de `DEFAULT_ATTRIBUTES` em `mapCharacter` com `attributes_json='{}'`, merge raso de `attributes` em `update` e comportamento de `updatePosition` (incluindo preservação de `campaigns.updated_at`)

## Tarefas de Migração de Dados (se aplicável)

- [ ] TM-01, Criar tabela `characters` com FK `campaign_id REFERENCES campaigns(id) ON DELETE CASCADE` e garantir FK `session_participants.character_id REFERENCES characters(id) ON DELETE CASCADE` (`apps/server/src/db/migrations/001_initial_schema.sql:61-72,90`)
- [ ] TM-02, Avaliar criação de índice `CREATE INDEX IF NOT EXISTS idx_characters_campaign ON characters(campaign_id)` (ausente no legado `001_initial_schema.sql:110-114`, recomendado para acelerar `listByCampaign` usado nas checagens de colisão)

## Ordem Sugerida

1. **TM-01** (schema SQLite) + **T-01** (`DEFAULT_ATTRIBUTES` e `mapCharacter`) — base obrigatória para qualquer operação no banco.
2. **T-02** (`listByCampaign`, `findById`) e **T-03** (`create`) — desbloqueiam dependências imediatas de `campanhas` e `sessoes`.
3. **T-04**, **T-05** e **T-06** (`update`, `updatePosition`, `delete`) — completam o repositório.
4. **T-07** e **T-08** (`createCharacterRoutes` e montagem em `app.ts` com `onCharacterChanged`) — expõem a API HTTP e o broadcast em tempo real.
5. **TT-01..TT-06** — garantem cobertura de regressão (hoje ausente para `PATCH`, `DELETE`, cascade e broadcast).
6. **T-09**, **T-10** e **TM-02** — executar após validação humana das lacunas 🔴 sobre `ACH-06`, `IR-15`, `IR-17` e `ACH-08`.

## Lacunas Pendentes (🔴)

- **Correção de `UpdateCharacterSchema` (ACH-06 / IR-18):** decidir se `PATCH` parcial deve preservar campos omitidos removendo os `.default(...)` do schema de atualização (recomendado) ou manter o comportamento legado.
- **Validação `hp <= maxHp` (IR-17):** decidir se `hp > maxHp` deve ser bloqueado na validação ou permitido (ex.: pontos de vida temporários).
- **Validação de posição inicial/editada contra grid (ACH-08):** decidir se `create`/`update` devem validar `(posX, posY)` contra o cenário ativo da campanha e/ou evitar empilhamento de todos os personagens em `(1,1)`.
- **Exclusão de personagem em sessão ativa (IR-15):** decidir se `DELETE` deve ser bloqueado enquanto o personagem estiver vinculado a uma sessão ativa ou se, ao permitir o cascade em `session_participants`, também deve limpar `live_sessions.active_player_id` quando coincidir com o participante removido.
