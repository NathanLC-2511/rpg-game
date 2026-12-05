# Personagens, Contratos Externos

> Especificação operacional das 3 rotas HTTP expostas pelo módulo `characters` (`apps/server/src/modules/characters/character.routes.ts`) e seu contrato de saída reativa (`onCharacterChanged`).
> Prefixo base: `/api` (montado em `apps/server/src/app.ts:66-74`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Convenções Transversais

- **Content-Type:** `application/json` (limite de payload: `2mb`, `apps/server/src/app.ts:41`). 🟢
- **Autenticação (`masterAuth`):** aplicada a todas as rotas sob `/api`. Em `AUTH_MODE=local`, injeta `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`; em `AUTH_MODE=credentials`, sempre retorna `401 UNAUTHORIZED` (`apps/server/src/middleware/master-identity.ts:18-38`). 🟢
- **Autorização por campanha:** todas as rotas executam `campaigns.requireOwned(campaignId, req.master!.id)` antes de validar o corpo; campanha inexistente ou de outro Mestre responde `404 NOT_FOUND` (`Campanha não encontrada.`) (`character.routes.ts:15,27,39`). 🟢
- **Envelope de erro padrão (`errorHandler`):** `apps/server/src/utils/errors.ts:17-69` 🟢
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | NOT_FOUND | UNAUTHORIZED | INTERNAL_ERROR",
      "message": "Mensagem legível",
      "details": [{ "field": "name", "message": "..." }]
    }
  }
  ```

## Modelo `Character` (`packages/shared/src/schemas.ts:108-115,247-258`) 🟢

```json
{
  "id": "uuid",
  "campaignId": "uuid",
  "name": "string (2..50)",
  "archetype": "string (2..50, padrão 'Aventureiro')",
  "spriteId": "string (>=1, padrão 'hero-knight')",
  "attributes": {
    "hp": 20,
    "maxHp": 20,
    "strength": 10,
    "agility": 10,
    "intelligence": 10,
    "charisma": 10
  },
  "notes": "string (<=1000, padrão '')",
  "posX": 1,
  "posY": 1,
  "updatedAt": "ISO-8601"
}
```

> Não existem rotas `GET` dedicadas neste módulo; a lista de personagens da campanha é obtida via `GET /api/campaigns/:campaignId` (`campaign.characters`), `GET /api/campaigns/:campaignId/context` (`characters`) ou eventos Socket.IO da sessão ativa (`tokens` / `participants`). 🟢

---

## 1. `POST /api/campaigns/:campaignId/characters` 🟢

- **Origem:** `character.routes.ts:13-23`, `character.repository.ts:62-98`, `packages/shared/src/schemas.ts:108-132`
- **Path Params:** `campaignId: string`
- **Body (`CreateCharacterSchema`):**
  ```json
  {
    "name": "string (trim, 2..50, obrigatório)",
    "archetype": "string (trim, 2..50, opcional, padrão 'Aventureiro')",
    "spriteId": "string (>=1, opcional, padrão 'hero-knight')",
    "attributes": {
      "hp": "int 0..999 (padrão 20)",
      "maxHp": "int 1..999 (padrão 20)",
      "strength": "int 1..30 (padrão 10)",
      "agility": "int 1..30 (padrão 10)",
      "intelligence": "int 1..30 (padrão 10)",
      "charisma": "int 1..30 (padrão 10)"
    },
    "notes": "string (<=1000, opcional, padrão '')",
    "posX": "int >=0 (opcional, padrão 1)",
    "posY": "int >=0 (opcional, padrão 1)"
  }
  ```
  > Notas confirmadas:
  > - `hp <= maxHp` **não** é validado (`IR-17`, `schemas.ts:108-115`, `character.repository.ts:62-98`). 🟢
  > - `posX`/`posY` **não** são validados contra o grid do cenário ativo nem contra colisão (`ACH-08`, todos nascem em `(1,1)` se omitidos, `schemas.ts:130-131`, `character.repository.ts:91-92`). 🟢
- **Efeitos colaterais:** insere em `characters`, atualiza `campaigns.updated_at` e dispara `onCharacterChanged(campaignId)` → broadcast na sessão ativa (se existir). 🟢
- **Resposta `201 Created`:**
  ```json
  {
    "character": "Character"
  }
  ```
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (`Campanha não encontrada.`).

---

## 2. `PATCH /api/campaigns/:campaignId/characters/:characterId` 🟢

- **Origem:** `character.routes.ts:25-35`, `character.repository.ts:100-144`, `packages/shared/src/schemas.ts:134`
- **Path Params:** `campaignId: string`, `characterId: string`
- **Body (`UpdateCharacterSchema = CreateCharacterSchema.partial()`):**
  ```json
  {
    "name": "string (trim, 2..50, opcional)",
    "archetype": "string (trim, 2..50, opcional)",
    "spriteId": "string (>=1, opcional)",
    "attributes": {
      "hp": "int 0..999 (ATENÇÃO ACH-06: padrão 20 se omitido dentro de attributes)",
      "maxHp": "int 1..999 (ATENÇÃO ACH-06: padrão 20 se omitido dentro de attributes)",
      "strength": "int 1..30 (ATENÇÃO ACH-06: padrão 10 se omitido dentro de attributes)",
      "agility": "int 1..30 (ATENÇÃO ACH-06: padrão 10 se omitido dentro de attributes)",
      "intelligence": "int 1..30 (ATENÇÃO ACH-06: padrão 10 se omitido dentro de attributes)",
      "charisma": "int 1..30 (ATENÇÃO ACH-06: padrão 10 se omitido dentro de attributes)"
    },
    "notes": "string (<=1000, opcional)",
    "posX": "int >=0 (opcional)",
    "posY": "int >=0 (opcional)"
  }
  ```
  > **Atenção — Comportamento legado com defeito em `attributes` (`ACH-06` / `IR-18`):** em Zod `^3.24.2`, campos de nível raiz omitidos em `UpdateCharacterSchema = CreateCharacterSchema.partial()` retornam `undefined` e são preservados por `CharacterRepository.update`. **Porém**, quando o objeto `attributes` é enviado parcialmente (ex.: `{ "attributes": { "hp": 5 } }`), `CharacterAttributesSchema` preenche os subcampos omitidos com os valores padrão (`maxHp=20`, demais `10`), sobrescrevendo os atributos anteriores no banco apesar do merge raso em `character.repository.ts:119-121` (`packages/shared/src/schemas.ts:108-115,134`). 🟢
  > **Outras notas:** `hp <= maxHp` não é validado (`IR-17`, `schemas.ts:108-115`) e `posX`/`posY` não são validados contra o grid do cenário (`ACH-08`, `character.repository.ts:135-136`). 🟢
- **Efeitos colaterais:** atualiza `characters`, atualiza `campaigns.updated_at` e dispara `onCharacterChanged(campaignId)` → broadcast na sessão ativa (se existir). 🟢
- **Resposta `200 OK`:**
  ```json
  {
    "character": "Character"
  }
  ```
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (`Campanha não encontrada.` ou `Personagem não encontrado.`).

---

## 3. `DELETE /api/campaigns/:campaignId/characters/:characterId` 🟢

- **Origem:** `character.routes.ts:37-46`, `character.repository.ts:152-161`, `001_initial_schema.sql:90`
- **Path Params:** `campaignId: string`, `characterId: string`
- **Efeitos colaterais:**
  - Remove o personagem de `characters`. 🟢
  - Remove automaticamente qualquer registro vinculado em `session_participants` via `ON DELETE CASCADE` (`IR-15`), invalidando o `playerToken` do jogador. 🟢
  - Atualiza `campaigns.updated_at` e dispara `onCharacterChanged(campaignId)` → broadcast na sessão ativa (se existir). 🟢
  - No código legado atual, não limpa `live_sessions.active_player_id` caso o participante removido estivesse com o turno ativo; decisão validada para evolução/reimplementação: bloquear a exclusão de personagens vinculados a participantes de sessões abertas, permitindo apenas após desvinculação (`releaseParticipant`) ou encerramento da sessão ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-14]). 🟢
- **Resposta `200 OK`:**
  ```json
  {
    "deletedId": "uuid"
  }
  ```
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (`Campanha não encontrada.` ou `Personagem não encontrado.`).

---

## 4. Contrato Reativo de Saída (`onCharacterChanged`) 🟢

- **Origem:** `character.routes.ts:9,18,30,41`, `apps/server/src/app.ts:72`, `apps/server/src/modules/sessions/session.gateway.ts:38-47,63-68`
- **Disparo:** síncrono após `POST`, `PATCH` ou `DELETE` bem-sucedido.
- **Efeito em Socket.IO (namespace `/session`):** se existir sessão com `status = 'active'` para `campaignId`, emite:
  - `session:state` (`PublicSessionState`) para a sala `session:<sessionId>:public`;
  - `session:master_state` (`MasterSessionState`) para a sala `session:<sessionId>:master`.
- **Quando não há sessão ativa:** nenhuma mensagem é emitida (no-op). 🟢
