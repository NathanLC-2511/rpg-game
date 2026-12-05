# Cenários, Contratos Externos

> Especificação operacional das 4 rotas HTTP expostas pelo módulo `scenarios` (`apps/server/src/modules/scenarios/scenario.routes.ts`) e da rota estática de leitura de uploads (`apps/server/src/app.ts:52-60`).
> Prefixo base da API: `/api` (montado em `apps/server/src/app.ts:65`).
> Escala de confiança: 🟢 CONFIRMADO no código · 🟡 INFERIDO · 🔴 LACUNA.

## Convenções Transversais

- **Content-Type:**
  - `application/json` (limite de payload: `2mb`, `apps/server/src/app.ts:41`) nas rotas de cenários (`/api/campaigns/:campaignId/scenarios*`). 🟢
  - `multipart/form-data` (limite de arquivo: `5 MB`, `apps/server/src/storage/asset-storage.ts:6`) na rota de upload (`/api/uploads/scenario-image`). 🟢
- **Autenticação (`masterAuth`):** aplicada a todas as 4 rotas sob `/api`. Em `AUTH_MODE=local`, injeta `req.master = { id: 'local-master-1', name: 'Mestre Local', role: 'master' }`; em `AUTH_MODE=credentials`, sempre retorna `401 UNAUTHORIZED` (`apps/server/src/middleware/master-identity.ts:18-39`, `apps/server/src/app.ts:63,65`). 🟢
  - Exceção: a rota estática `GET /uploads/:fileName` **não** passa por `masterAuth` (`apps/server/src/app.ts:52-60`). 🟢
- **Envelope de erro padrão (`errorHandler`):** `apps/server/src/utils/errors.ts:17-69` 🟢
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR | NOT_FOUND | UNAUTHORIZED | PAYLOAD_TOO_LARGE | UNSUPPORTED_MEDIA_TYPE | UPLOAD_ERROR | INTERNAL_ERROR",
      "message": "Mensagem legível",
      "details": [{ "field": "gridWidth", "message": "..." }]
    }
  }
  ```

---

## Modelo de Domínio: `Scenario2D` 🟢

Origem: `packages/shared/src/schemas.ts:62-104,232-245`, `scenario.repository.ts:28-45`.

```json
{
  "id": "uuid",
  "campaignId": "uuid",
  "name": "string (2..100)",
  "mode": "tilemap | image_grid",
  "gridWidth": 16,
  "gridHeight": 12,
  "tilesetTheme": "tavern | forest | dungeon | custom",
  "backgroundImageUrl": "/uploads/uuid.png | null",
  "layers": {
    "ground": [[0, 0]],
    "obstacles": [
      { "x": 4, "y": 4, "type": "wall" }
    ],
    "dynamicElements": [
      { "id": "trap-1", "label": "Alçapão", "x": 6, "y": 5, "visible": false, "icon": "trapdoor" }
    ],
    "atmosphere": "default | night | fog | tension"
  },
  "spawnPoints": [
    { "x": 1, "y": 1, "label": "Entrada" }
  ],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

---

## 1. `POST /api/uploads/scenario-image` 🟢

- **Origem:** `scenario.routes.ts:19-35`, `asset-storage.ts:6-65`, `utils/errors.ts:43-60`
- **Escopo:** rota global (não vinculada a `:campaignId`; exceção à RN-01). 🟢
- **Entrada (`multipart/form-data`):**
  - Campo obrigatório `image`: arquivo binário com MIME em `image/png`, `image/jpeg` ou `image/webp`, magic bytes compatíveis e tamanho `<= 5.242.880` bytes (5 MB).
- **Resposta `201 Created` (`StoredAsset`):**
  ```json
  {
    "url": "/uploads/550e8400-e29b-41d4-a716-446655440000.png",
    "mimeType": "image/png",
    "sizeBytes": 123456
  }
  ```
- **Erros:**
  - `400 VALIDATION_ERROR`: campo `image` ausente (`Nenhum arquivo de imagem enviado no campo "image".`).
  - `400 UPLOAD_ERROR`: outros erros do Multer (ex: nome de campo inesperado `LIMIT_UNEXPECTED_FILE`).
  - `401 UNAUTHORIZED`: modo `credentials`.
  - `413 PAYLOAD_TOO_LARGE`: arquivo acima de 5 MB (`A imagem excede o limite máximo de 5 MB.`).
  - `415 UNSUPPORTED_MEDIA_TYPE`: MIME não listado ou magic bytes incompatíveis (`Formato de imagem não suportado. Envie um arquivo PNG, JPG ou WEBP válido.`).

---

## 2. `POST /api/campaigns/:campaignId/scenarios` 🟢

- **Origem:** `scenario.routes.ts:37-47`, `scenario.repository.ts:66-128`, `packages/shared/src/schemas.ts:90-104`
- **Path Params:** `campaignId: string`
- **Body (`CreateScenarioSchema`):**
  ```json
  {
    "name": "string (trim, 2..100, obrigatório)",
    "mode": "tilemap | image_grid (obrigatório)",
    "gridWidth": "integer 6..40 (padrão 16)",
    "gridHeight": "integer 6..30 (padrão 12)",
    "tilesetTheme": "tavern | forest | dungeon | custom (padrão 'tavern')",
    "backgroundImageUrl": "string | null (obrigatório não-vazio quando mode='image_grid'; padrão null)",
    "layers": {
      "ground": "number[][] (int >= 0; se length !== gridHeight, regenerado com zeros)",
      "obstacles": [{ "x": "int >= 0", "y": "int >= 0", "type": "string >= 1 (padrão 'wall')" }],
      "dynamicElements": [{ "id": "string >= 1", "label": "trim 1..80", "x": "int >= 0", "y": "int >= 0", "visible": "boolean (padrão false)", "icon": "string (padrão 'clue')" }],
      "atmosphere": "default | night | fog | tension (padrão 'default')"
    },
    "spawnPoints": [
      { "x": "int >= 0", "y": "int >= 0", "label": "trim <= 60 (padrão 'Entrada')" }
    ]
  }
  ```
- **Efeitos colaterais:**
  - Se `spawnPoints` for vazio, persiste `[{ x: 1, y: 1, label: 'Entrada' }]`. 🟢
  - Atualiza `campaigns.current_scenario_id = COALESCE(current_scenario_id, newId)` e `campaigns.updated_at` (promove o 1º cenário como ativo). 🟢
  - Checagem parcial de `ground`: apenas `ground.length === gridHeight` é verificado; largura de linha não é validada (`scenario.repository.ts:85-88`). 🟢
- **Resposta `201 Created`:** `{ "scenario": Scenario2D }`.
- **Erros:** `400 VALIDATION_ERROR` (Zod ou `image_grid` sem `backgroundImageUrl`), `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha inexistente ou de outro Mestre).

---

## 3. `PATCH /api/campaigns/:campaignId/scenarios/:scenarioId` 🟢

- **Origem:** `scenario.routes.ts:49-58`, `scenario.repository.ts:130-178`, `packages/shared/src/schemas.ts:106`
- **Path Params:** `campaignId: string`, `scenarioId: string`
- **Body (`UpdateScenarioSchema = CreateScenarioSchema.partial()`):** aceita os mesmos campos de `CreateScenarioSchema` como opcionais.
  > **Atenção (`ACH-06` / `IR-18`):** em Zod `^3.24.2`, campos de nível raiz omitidos em `UpdateScenarioSchema = CreateScenarioSchema.partial()` (como `gridWidth`, `backgroundImageUrl` ou `layers`) retornam `undefined` e são preservados por `ScenarioRepository.update`; **porém**, se o objeto `layers` for enviado parcialmente (ex.: `{ "layers": { "atmosphere": "night" } }`), `ScenarioLayersSchema` preenche `ground: []`, `obstacles: []` e `dynamicElements: []`, sobrescrevendo e apagando as camadas omitidas em `layers_json` (`packages/shared/src/schemas.ts:83-106`, `scenario.repository.ts:169`). 🟢
  > **Atenção (`ACH-09`):** `layers.ground` não é revalidado nem redimensionado quando `gridWidth`/`gridHeight` mudam. 🟢
- **Efeitos colaterais:** atualiza `scenarios_2d.updated_at` e `campaigns.updated_at`; **não** dispara broadcast WebSocket para sessões ativas. 🟢
- **Resposta `200 OK`:** `{ "scenario": Scenario2D }`.
- **Erros:** `400 VALIDATION_ERROR` (Zod ou estado final `image_grid` sem `backgroundImageUrl`), `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha ou cenário `Cenário 2D não encontrado.`).

---

## 4. `DELETE /api/campaigns/:campaignId/scenarios/:scenarioId` 🟢

- **Origem:** `scenario.routes.ts:60-68`, `scenario.repository.ts:180-191`
- **Path Params:** `campaignId: string`, `scenarioId: string`
- **Efeitos colaterais:**
  - Remove a linha em `scenarios_2d`. 🟢
  - Se `campaigns.current_scenario_id === scenarioId`, redefine para `NULL` e atualiza `campaigns.updated_at`. 🟢
  - **Não** limpa `live_sessions.active_scenario_id` (`ACH-09`, referência órfã) e **não** remove o arquivo de imagem em `UPLOAD_DIR`. 🟢
- **Resposta `200 OK`:**
  ```json
  {
    "deletedId": "uuid"
  }
  ```
- **Erros:** `401 UNAUTHORIZED`, `404 NOT_FOUND` (campanha ou cenário `Cenário 2D não encontrado.`).

---

## 5. Leitura Estática de Imagens: `GET /uploads/:fileName` 🟢

- **Origem:** `apps/server/src/app.ts:52-60`
- **Autenticação:** nenhuma (pública, montada antes de `masterAuth`). 🟢
- **Cabeçalhos de resposta forçados:**
  - `X-Content-Type-Options: nosniff`
  - `Cache-Control: public, max-age=86400`
- **Resposta `200 OK`:** stream binário do arquivo salvo em `UPLOAD_DIR`.
- **Erros:** `404 Not Found` (padrão do `express.static` quando o arquivo não existe). 🟢

---

## Leitura Indireta de Cenários (outros módulos) 🟢

- **`GET /api/campaigns/:campaignId`:** inclui `campaign.scenarios: Scenario2D[]` via `ScenarioRepository.listByCampaign(campaignId)` (`campaign.routes.ts:216`). 🟢
- **`GET /api/campaigns/:campaignId/context`:** inclui `scenarios: Array<{ id, name, mode, tilesetTheme }>` via `ScenarioRepository.listByCampaign(campaignId)` (`campaign.routes.ts:112,140-145`). 🟢
- **Sessão ao vivo (`PublicSessionState.activeScenario`):** inclui o objeto completo `Scenario2D | null` via `ScenarioRepository.findById(active_scenario_id, campaign_id)` (`session-engine.ts:671-673,730`). 🟢
