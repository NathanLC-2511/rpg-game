# Fluxogramas — módulo `server-core`

> Arqueólogo · 2026-12-04 · Fonte: `index.ts`, `app.ts`, `config/env.ts`, `db/database.ts`, `middleware/`, `utils/errors.ts`. 🟢

## 1. Inicialização
```mermaid
flowchart TD
  I[index.ts] --> A[createServerApp]
  A --> B[loadConfig env + overrides]
  B --> C[mkdir UPLOAD_DIR]
  C --> D[openDatabase: FK ON, WAL, runMigrations]
  D --> E[Express + http + Socket.IO cors *]
  E --> F[Repositórios, Storage, SessionEngine, SessionGateway]
  F --> G[cors, json 2MB, /api/health, /uploads]
  G --> H[4 routers /api com masterAuth]
  H --> J{apps/web/dist existe?}
  J -- sim --> K[static + SPA fallback exceto api, uploads, socket.io]
  J -- não --> L[segue sem frontend]
  K --> M[errorHandler]
  L --> M
  M --> N[httpServer.listen PORT HOST]
```

## 2. Migrations
```mermaid
flowchart TD
  A[runMigrations] --> B[lista *.sql ordenados]
  B --> C[CREATE schema_migrations se não existe]
  C --> D{arquivo já aplicado?}
  D -- sim --> E[pula]
  D -- não --> F[db.exec SQL sem transação] --> G[INSERT schema_migrations]
```

## 3. Identidade
```mermaid
flowchart TD
  R[Requisição /api] --> A{AUTH_MODE}
  A -- local --> L[req.master = local-master-1]
  A -- credentials --> B{Authorization Bearer?}
  B -- não --> U1[401 UNAUTHORIZED]
  B -- sim --> U2[401 sem provedor de sessão]
```

## 4. Tratamento de erros
```mermaid
flowchart TD
  E[err] --> A{HttpError?}
  A -- sim --> R1[status, code, message, details]
  A -- não --> B{ZodError?}
  B -- sim --> R2[400 VALIDATION_ERROR com details por campo]
  B -- não --> C{MulterError?}
  C -- sim --> R3[413 se LIMIT_FILE_SIZE, senão 400 UPLOAD_ERROR]
  C -- não --> R4[500 INTERNAL_ERROR com err.message]
```
