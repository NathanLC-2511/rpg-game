# Campanhas, Contratos Externos

> Especificação operacional das 11 rotas HTTP expostas pelo módulo `campaigns` (`apps/server/src/modules/campaigns/campaign.routes.ts`).
> Prefixo base: `/api` (montado em `apps/server/src/app.ts:63-64`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Convenções Transversais

- **Content-Type:** `application/json` (limite de payload: `2mb`, `apps/server/src/app.ts:41`). 🟢
- **Autenticação (`masterAuth`):** aplicada a todas as rotas sob `/api`. Em `AUTH_MODE=local`, injeta `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`; em `AUTH_MODE=credentials`, sempre retorna `401 UNAUTHORIZED` (`apps/server/src/middleware/master-identity.ts:18-39`). 🟢
- **Envelope de erro padrão (`errorHandler`):** `apps/server/src/utils/errors.ts:17-69` 🟢
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | NOT_FOUND | UNAUTHORIZED | INTERNAL_ERROR",
      "message": "Mensagem legível",
      "details": [{ "field": "title", "message": "..." }]
    }
  }
  ```

---

## 1. `GET /api/campaigns` 🟢

- **Origem:** `campaign.routes.ts:28-36`
- **Query Params:**
  - `status`: `'active' | 'archived'` (opcional; qualquer valor ausente ou inválido faz fallback para `'active'` via `CampaignStatusSchema.catch('active')`).
- **Resposta `200 OK`:**
  ```json
  {
    "campaigns": [
      {
        "id": "uuid",
        "ownerId": "local-master-1",
        "title": "string",
        "theme": "string",
        "summary": "string",
        "basicRules": "string",
        "status": "active | archived",
        "currentScenarioId": "uuid | null",
        "createdAt": "ISO-8601",
        "updatedAt": "ISO-8601",
        "counts": {
          "milestones": 0,
          "completedMilestones": 0,
          "scenarios": 0,
          "characters": 0
        }
      }
    ]
  }
  ```
- **Erros:** `401 UNAUTHORIZED` (modo `credentials`).

---

## 2. `POST /api/campaigns` 🟢

- **Origem:** `campaign.routes.ts:38-48`, `packages/shared/src/schemas.ts:21-26`
- **Body (`CreateCampaignSchema`):**
  ```json
  {
    "title": "string (trim, 3..100, obrigatório)",
    "theme": "string (trim, 2..60, obrigatório)",
    "summary": "string (trim, <=2000, padrão '')",
    "basicRules": "string (trim, <=4000, padrão '')"
  }
  ```
- **Resposta `201 Created`:** `{ "campaign": CampaignDetail }` (ver contrato da rota 3).
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

---

## 3. `GET /api/campaigns/:campaignId` 🟢

- **Origem:** `campaign.routes.ts:50-57,200-228`
- **Path Params:** `campaignId: string`
- **Resposta `200 OK` (`CampaignDetail`):**
  ```json
  {
    "campaign": {
      "id": "uuid",
      "ownerId": "string",
      "title": "string",
      "theme": "string",
      "summary": "string",
      "basicRules": "string",
      "status": "active | archived",
      "currentScenarioId": "uuid | null",
      "createdAt": "ISO-8601",
      "updatedAt": "ISO-8601",
      "milestones": "StoryMilestone[]",
      "memory": {
        "campaignId": "uuid",
        "loreSummary": "string",
        "privateNotes": "string",
        "updatedAt": "ISO-8601"
      },
      "scenarios": "Scenario2D[]",
      "characters": "Character[]",
      "activeSession": {
        "id": "uuid",
        "roomCode": "string(6)",
        "inviteUrl": "string",
        "controlMode": "LOCKED_NARRATION | PLAYER_TURN | FREE_EXPLORATION",
        "status": "active | paused | closed"
      }
    }
  }
  ```
  > `activeSession` é `null` quando não há sessão `active` para a campanha (`campaign.routes.ts:218-226`). 🟢
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (`Campanha não encontrada.`).

---

## 4. `PATCH /api/campaigns/:campaignId` 🟢

- **Origem:** `campaign.routes.ts:59-68`, `packages/shared/src/schemas.ts:28-35`
- **Body (`UpdateCampaignSchema` — todos os campos opcionais):**
  ```json
  {
    "title": "string (trim, 3..100)",
    "theme": "string (trim, 2..60)",
    "summary": "string (trim, <=2000)",
    "basicRules": "string (trim, <=4000)",
    "status": "active | archived",
    "currentScenarioId": "string | null"
  }
  ```
  > Nota (`ACH-07`): `currentScenarioId` não valida existência ou pertencimento do cenário à campanha (`campaign.repository.ts:155-174`, `001_initial_schema.sql:23`). 🟢
- **Resposta `200 OK`:** `{ "campaign": Campaign }` (sem `counts` e sem sub-recursos de `CampaignDetail`).
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 5. `POST /api/campaigns/:campaignId/snapshot` 🟢

- **Origem:** `campaign.routes.ts:70-92`, `packages/shared/src/schemas.ts:37-40`
- **Body (`SaveSnapshotSchema` — body vazio aceito via `req.body || {}`):**
  ```json
  {
    "currentScenarioId": "string | null (opcional)",
    "sessionNotes": "string (<=4000, opcional)"
  }
  ```
- **Efeito colateral persistido (`campaigns.snapshot_json`):** grava `{ milestones, memory, characters, currentScenarioId, sessionNotes, savedAt }`. 🟢
- **Resposta `200 OK`:**
  ```json
  {
    "savedAt": "ISO-8601",
    "campaignId": "uuid"
  }
  ```
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 6. `PUT /api/campaigns/:campaignId/memory` 🟢

- **Origem:** `campaign.routes.ts:94-104`, `packages/shared/src/schemas.ts:42-45`
- **Body (`UpdateMemorySchema` — ambos obrigatórios):**
  ```json
  {
    "loreSummary": "string (<=20000)",
    "privateNotes": "string (<=20000)"
  }
  ```
- **Resposta `200 OK`:** `{ "memory": { "campaignId": "uuid", "loreSummary": "string", "privateNotes": "string", "updatedAt": "ISO-8601" } }`.
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 7. `GET /api/campaigns/:campaignId/context` 🟢

- **Origem:** `campaign.routes.ts:106-152`, `packages/shared/src/schemas.ts:344-376`
- **Finalidade:** contrato reservado de contexto estruturado para o futuro assistente de IA (feature 002). 🟢
- **Resposta `200 OK` (`CampaignContextPayload` — retornado diretamente na raiz, sem wrapper):**
  ```json
  {
    "campaign": {
      "id": "uuid",
      "title": "string",
      "theme": "string",
      "summary": "string",
      "basicRules": "string"
    },
    "memory": {
      "loreSummary": "string",
      "privateNotes": "string"
    },
    "milestones": [
      {
        "id": "uuid",
        "orderIndex": 0,
        "title": "string",
        "description": "string",
        "isCompleted": false
      }
    ],
    "characters": [
      {
        "id": "uuid",
        "name": "string",
        "archetype": "string",
        "attributes": { "hp": 20, "maxHp": 20, "strength": 10, "agility": 10, "intelligence": 10, "charisma": 10 },
        "notes": "string"
      }
    ],
    "scenarios": [
      {
        "id": "uuid",
        "name": "string",
        "mode": "tilemap | image_grid",
        "tilesetTheme": "tavern | forest | dungeon | custom"
      }
    ]
  }
  ```
  > Atenção: no código legado atual, `memory.privateNotes` é incluído incondicionalmente no payload (`campaign.routes.ts:124`); decisão validada para evolução/reimplementação (Feature 002): exigir opt-in explícito para enviar `memory.privateNotes` a provedores de IA em nuvem (não compartilhar informações privadas por padrão) e implementar orçamento de tokens, sumarização automática e inclusão de `recentEvents` da sessão ao vivo no `CampaignContextPayload` ([Validado pelo stakeholder em 2026-12-04 — questions.md#pergunta-12]). 🟢
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 8. `POST /api/campaigns/:campaignId/milestones` 🟢

- **Origem:** `campaign.routes.ts:154-163`, `packages/shared/src/schemas.ts:47-50`
- **Body (`CreateMilestoneSchema`):**
  ```json
  {
    "title": "string (trim, 2..120, obrigatório)",
    "description": "string (trim, <=1000, padrão '')"
  }
  ```
- **Resposta `201 Created`:** `{ "milestone": StoryMilestone }`.
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 9. `PUT /api/campaigns/:campaignId/milestones/reorder` 🟢

- **Origem:** `campaign.routes.ts:165-174`, `packages/shared/src/schemas.ts:58-60`
- **Body (`ReorderMilestonesSchema`):**
  ```json
  {
    "orderedIds": ["uuid-1", "uuid-2"]
  }
  ```
  > Exige array não vazio (`min(1)`) de strings não vazias. IDs omitidos da campanha são preservados e anexados ao fim (`campaign.repository.ts:320-326`). 🟢
- **Resposta `200 OK`:** `{ "milestones": StoryMilestone[] }`.
- **Erros:** `400 VALIDATION_ERROR` (schema inválido ou ID não pertencente à campanha), `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha).

---

## 10. `PATCH /api/campaigns/:campaignId/milestones/:milestoneId` 🟢

- **Origem:** `campaign.routes.ts:176-185`, `packages/shared/src/schemas.ts:52-56`
- **Body (`UpdateMilestoneSchema` — todos opcionais):**
  ```json
  {
    "title": "string (trim, 2..120)",
    "description": "string (trim, <=1000)",
    "isCompleted": true
  }
  ```
- **Resposta `200 OK`:** `{ "milestone": StoryMilestone }`.
- **Erros:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha ou marco).

---

## 11. `DELETE /api/campaigns/:campaignId/milestones/:milestoneId` 🟢

- **Origem:** `campaign.routes.ts:187-195`
- **Resposta `200 OK`:** `{ "deletedId": "uuid" }`.
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha ou marco).
