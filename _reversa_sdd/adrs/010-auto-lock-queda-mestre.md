# ADR-010: Auto-lock da mesa na queda do Mestre

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `session.gateway.ts:78-97`, `session-engine.ts:223-234`, `tests/realtime-session.test.ts`

## Contexto
Evitar jogadores livres sem narrador (RN-05).

## Decisão
Ao desconectar o último socket Mestre, um timer (`MASTER_HEARTBEAT_TIMEOUT_MS=10000`) força `LOCKED_NARRATION` e avisa a mesa. Reconexão antes do timer o cancela; após o lock, o controle não é restaurado automaticamente.

## Consequências
(+) Falha segura testada. (−) O nome "heartbeat" é enganoso: `master:heartbeat` só limpa timer e a detecção é por `disconnect`; uma aba travada com socket aberto não dispara o lock. (−) Estado volátil, sem recuperação após reinício.
