# ADR-004: SessionEngine autoritativo, separado do transporte

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `session-engine.ts`, `session.gateway.ts`, `investigation.md` §3, `tests/session-engine.test.ts`

## Contexto
RN-07 exige validação no servidor e precedência do Mestre; é preciso testar as regras sem sockets.

## Decisão
Toda regra de sessão (modos, permissões, colisão, dados, NPCs, eventos) vive em `SessionEngine`, que opera sobre o SQLite e devolve resultados `{ok, code}` ou lança `HttpError`. O `SessionGateway` só valida payload (Zod), checa papel, chama o engine e faz broadcast.

## Consequências
(+) Engine testado sem rede; dados com `crypto.randomInt` impossíveis de forjar pelo cliente. (+) SQLite síncrono serializa conflitos. (−) Engine concentra 750 linhas. (−) Mistura estado persistido e volátil (`masterConnectedMap`, `lastRollMap`).
