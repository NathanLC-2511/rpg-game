# ADR-001: Monorepo npm workspaces com pacote shared

- **Status:** Aceito (retroativo) · **Confiança:** 🟡 INFERIDO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `package.json`, `packages/shared/package.json`, `investigation.md` §4

## Contexto
Backend, frontend e contratos precisam compartilhar tipos e validações; o projeto roda localmente para um Mestre iniciante e deve poder ir à web depois.

## Decisão
Monorepo com `packages/shared`, `apps/server` e `apps/web` (npm workspaces, TypeScript ESM, `tsconfig.base.json`). O `shared` é compilado para `dist/` e consumido como `@rpg-game/shared` (`npm run build` ordena shared → web → server).

## Consequências
(+) Um único contrato Zod/TS para HTTP, WebSocket e UI. (−) O `shared` precisa ser compilado antes de testar (`npm test` já faz). (−) Sem CI para impor a ordem de build.
