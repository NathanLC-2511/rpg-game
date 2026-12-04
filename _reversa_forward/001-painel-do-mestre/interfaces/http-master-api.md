# Interface: API HTTP do Painel do Mestre (`http-master-api`)

> Identificador: `001-painel-do-mestre`
> Tipo: HTTP REST (JSON + Multipart Upload)
> Base URL: `/api` (mesma origem do servidor web; configurável via `PORT` / `HOST`)
> Timeout padrão cliente: `5000ms` (dispara fallback de rascunho local + retry no frontend)

## Convenções globais

- **Identidade do mestre:** Middleware `resolveMasterIdentity` injeta `req.master = { id, name, role: 'master' }`. Em `AUTH_MODE=local`, resolve para `local-master-1`; em modo futuro `credentials`, valida token/cookie de sessão retornando `401 UNAUTHORIZED` se ausente.
- **Formato padrão de erro:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "O título da campanha deve ter entre 3 e 100 caracteres.",
      "details": [{ "field": "title", "message": "Mínimo de 3 caracteres" }]
    }
  }
  ```
- **Códigos HTTP comuns:** `200 OK`, `201 Created`, `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `500 INTERNAL_ERROR`.

---

## 1. Campanhas (`RF-01`, `RF-03`, `RF-05`)

### `GET /api/campaigns?status=active|archived`
- **Descrição:** Lista campanhas isoladas do mestre autenticado (`owner_id`).
- **Response `200`:** `{ "campaigns": [{ "id", "title", "theme", "summary", "status", "currentScenarioId", "updatedAt", "counts": { "milestones", "completedMilestones", "scenarios", "characters" } }] }`
- **Idempotência:** Sim (leitura).

### `POST /api/campaigns`
- **Request:**
  ```json
  {
    "title": "A Taverna Sombria",
    "theme": "Fantasia Medieval",
    "summary": "Um grupo se reúne na noite de tempestade.",
    "basicRules": "Use D20 para testes difíceis."
  }
  ```
- **Validação:** `title` obrigatório (3–100 chars), `theme` obrigatório (2–60 chars).
- **Response `201`:** Objeto completo da campanha + `campaign_memory` inicial criada automaticamente.

### `GET /api/campaigns/:campaignId`
- **Response `200`:** Campanha completa com `milestones`, `memory`, `scenarios`, `characters` e `activeSession` (se houver).

### `PATCH /api/campaigns/:campaignId`
- **Request:** Campos parciais (`title`, `theme`, `summary`, `basicRules`, `status`, `currentScenarioId`).
- **Response `200`:** Campanha atualizada.

### `POST /api/campaigns/:campaignId/snapshot`
- **Descrição:** Salva explicitamente o retrato completo de progresso da campanha (`RF-03`).
- **Request:** `{ "currentScenarioId"?: string, "sessionNotes"?: string }`
- **Response `200`:** `{ "savedAt": "2026-12-03T23:30:00.000Z", "campaignId": "..." }`
- **Idempotência:** Sim (sobrescreve último snapshot com novo timestamp).

### `PUT /api/campaigns/:campaignId/memory`
- **Descrição:** Atualiza "Bíblia da Campanha" (`loreSummary`, `privateNotes`) (`RF-05`).
- **Response `200`:** `{ "campaignId", "loreSummary", "privateNotes", "updatedAt" }`

### `GET /api/campaigns/:campaignId/context`
- **Descrição:** Contrato estruturado de contexto pronto para o Assistente de IA (feature `002`) e para a sessão (`RF-05`, P95 < 300ms).
- **Response `200`:**
  ```json
  {
    "campaign": { "id", "title", "theme", "summary", "basicRules" },
    "memory": { "loreSummary", "privateNotes" },
    "milestones": [{ "id", "orderIndex", "title", "description", "isCompleted" }],
    "characters": [{ "id", "name", "archetype", "attributes", "notes" }],
    "scenarios": [{ "id", "name", "mode", "tilesetTheme" }]
  }
  ```

---

## 2. Marcos Obrigatórios (`RF-02`)

### `POST /api/campaigns/:campaignId/milestones`
- **Request:** `{ "title": "Encontrar a chave", "description": "Escondida no porão" }`
- **Response `201`:** Marco criado no final da ordenação atual.

### `PATCH /api/campaigns/:campaignId/milestones/:milestoneId`
- **Request:** `{ "title"?: string, "description"?: string, "isCompleted"?: boolean }`
- **Response `200`:** Marco atualizado (preenche/limpa `completedAt`).

### `PUT /api/campaigns/:campaignId/milestones/reorder`
- **Request:** `{ "orderedIds": ["id-2", "id-1", "id-3"] }`
- **Response `200`:** Lista de marcos com `orderIndex` renumerado atomicamente em transação SQL.
- **Idempotência:** Sim.

### `DELETE /api/campaigns/:campaignId/milestones/:milestoneId`
- **Response `200`:** `{ "deletedId": "..." }`

---

## 3. Cenários 2D Híbridos e Uploads (`RF-04`)

### `POST /api/campaigns/:campaignId/scenarios`
- **Request:**
  ```json
  {
    "name": "Salão da Taverna",
    "mode": "tilemap",
    "gridWidth": 16,
    "gridHeight": 12,
    "tilesetTheme": "tavern",
    "backgroundImageUrl": null,
    "layers": {
      "ground": [[0, 0]],
      "obstacles": [{ "x": 3, "y": 4, "type": "wall" }],
      "dynamicElements": [{ "id": "el-1", "label": "Alçapão", "x": 8, "y": 5, "visible": false, "icon": "trapdoor" }],
      "atmosphere": "default"
    },
    "spawnPoints": [{ "x": 2, "y": 2, "label": "Entrada" }]
  }
  ```
- **Response `201`:** Cenário validado e salvo.

### `PATCH /api/campaigns/:campaignId/scenarios/:scenarioId`
- **Descrição:** Atualiza grade, obstáculos, elementos dinâmicos, spawn points ou imagem associada.
- **Response `200`:** Cenário atualizado.

### `DELETE /api/campaigns/:campaignId/scenarios/:scenarioId`
- **Response `200`:** `{ "deletedId": "..." }` (se era `currentScenarioId`, limpa referência na campanha).

### `POST /api/uploads/scenario-image`
- **Tipo:** `multipart/form-data` com campo `image`.
- **Regras:** Apenas `image/png`, `image/jpeg`, `image/webp`; tamanho máximo `5 * 1024 * 1024` bytes (5 MB).
- **Response `201`:** `{ "url": "/uploads/<uuid>.png", "mimeType": "image/png", "sizeBytes": 420120 }`
- **Erros:** `413 PAYLOAD_TOO_LARGE` (> 5 MB), `415 UNSUPPORTED_MEDIA_TYPE` (extensão/MIME inválido).

---

## 4. Personagens da Campanha — Gestão pelo Mestre (`RF-09`)

### `POST /api/campaigns/:campaignId/characters`
- **Request:** `{ "name", "archetype", "spriteId", "attributes": { "hp", "maxHp", "strength", "agility", "intelligence", "charisma" }, "notes" }`
- **Response `201`:** Personagem criado.

### `PATCH /api/campaigns/:campaignId/characters/:characterId`
- **Descrição:** Edição de atributos, nome, posição ou notas com precedência do mestre (propaga atualização na sessão se houver sala ativa).
- **Response `200`:** Personagem atualizado.

### `DELETE /api/campaigns/:campaignId/characters/:characterId`
- **Response `200`:** `{ "deletedId": "..." }`

---

## 5. Ciclo de Vida da Sessão Ao Vivo (`RF-06`, `RF-09`)

### `POST /api/campaigns/:campaignId/sessions`
- **Descrição:** Abre sessão ao vivo em modo inicial obrigatório `LOCKED_NARRATION` com código único de 6 caracteres (`A-Z0-9` sem caracteres ambíguos `O/0/I/1`). Se já existir sessão `active` para a campanha, retorna a sessão existente (idempotente).
- **Response `201` / `200`:** `{ "session": { "id", "campaignId", "roomCode", "inviteUrl", "controlMode": "LOCKED_NARRATION", "activeScenarioId", "status": "active" } }`

### `POST /api/sessions/:sessionId/close`
- **Descrição:** Salva snapshot completo de volta na campanha, registra evento `SESSION_CLOSED`, notifica clientes conectados e encerra a sala (`RF-06`).
- **Response `200`:** `{ "sessionId", "status": "closed", "savedAt": "..." }`
- **Idempotência:** Sim (se já encerrada, retorna `200` com estado encerrado).

### `POST /api/sessions/:sessionId/participants/:participantId/release`
- **Descrição:** Desvincula token de aparelho desconectado liberando o personagem para reconexão em novo celular (`RF-09`).
- **Response `200`:** `{ "participantId", "released": true }`
