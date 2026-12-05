# Fluxogramas — módulo `shared`

> Arqueólogo · 2026-12-04 · Fonte: `packages/shared/src`. 🟢

```mermaid
flowchart LR
  S[schemas.ts Zod + tipos] --> SV[apps/server: rotas e gateway]
  S --> W[apps/web: tipos]
  T[tilesets.ts catálogo] --> SV2[server: colisão por tile solid]
  T --> W2[web: renderização e editor]
```

## Validação em duas camadas
```mermaid
flowchart TD
  UI[Formulário web: validação local] --> API[HTTP/Socket.IO]
  API --> Z[Zod do shared]
  Z -- ok --> Dom[Repositório / Engine]
  Z -- erro --> Err[VALIDATION_ERROR]
  Dom --> DB[(SQLite)]
```

## Defaults em PATCH (ACH-06)
```mermaid
flowchart TD
  P[PATCH parcial] --> Z[CreateXSchema.partial]
  Z --> D{campo ausente tem .default?}
  D -- sim --> R[Zod injeta o default]
  D -- não --> K[campo fica undefined e é preservado]
  R --> O[sobrescreve dado existente]
```
