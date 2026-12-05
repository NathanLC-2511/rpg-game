# ADR-008: Validação com Zod compartilhado na borda (HTTP e WebSocket)

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `schemas.ts`, `errors.ts`, `session.gateway.ts`

## Contexto
Todo payload externo precisa de validação única entre cliente e servidor.

## Decisão
Schemas Zod em `@rpg-game/shared` validam bodies HTTP e payloads de eventos Socket.IO; `errorHandler` converte `ZodError` em `400 VALIDATION_ERROR` com `details[]`. Tipos TS inferidos dos schemas.

## Consequências
(+) Fonte única de verdade. (−) `Update*Schema = Create*.partial()` reaplica defaults (ACH-06). (−) Erros de Zod em eventos Socket.IO viram `COMMAND_FAILED`/`VALIDATION_ERROR` com mensagem crua.
