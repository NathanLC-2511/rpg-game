# Fluxogramas — módulo `scenarios`

> Arqueólogo · 2026-12-04 · Fonte: `scenario.repository.ts`, `scenario.routes.ts`, `asset-storage.ts`. 🟢

## 1. Upload de imagem
```mermaid
flowchart TD
  A[POST /api/uploads/scenario-image campo image] --> B{multer: > 5 MB?}
  B -- sim --> E1[413 PAYLOAD_TOO_LARGE]
  B -- não --> C{Arquivo presente?}
  C -- não --> E2[400 VALIDATION_ERROR]
  C -- sim --> D{MIME permitido e magic bytes válidos?}
  D -- não --> E3[415 UNSUPPORTED_MEDIA_TYPE]
  D -- sim --> F[Grava uuid.ext em UPLOAD_DIR]
  F --> G[201 url /uploads/arquivo]
```

## 2. Criação / atualização de cenário
```mermaid
flowchart TD
  A[POST ou PATCH cenário] --> B[Zod: grid 6-40 x 6-30, defaults]
  B --> C{mode == image_grid e sem backgroundImageUrl?}
  C -- sim --> E[400 VALIDATION_ERROR]
  C -- não --> D{ground.length == gridHeight?}
  D -- sim --> G[usa ground enviado - largura não verificada]
  D -- não --> H[gera grade vazia tile 0]
  G --> I[spawnPoints vazio -> Entrada 1,1]
  H --> I
  I --> J[INSERT/UPDATE]
  J --> K{POST?}
  K -- sim --> L["campaigns.current_scenario_id = COALESCE(atual, novo)"]
```

## 3. Exclusão
```mermaid
flowchart LR
  D[DELETE cenário] --> A[remove linha]
  A --> B[campaigns.current_scenario_id = NULL se era o atual]
  A -.não trata.-> C[live_sessions.active_scenario_id órfão ACH-09]
```
