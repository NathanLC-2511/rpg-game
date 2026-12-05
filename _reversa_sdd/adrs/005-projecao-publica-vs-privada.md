# ADR-005: Projeção pública vs. privada do estado da sessão

- **Status:** Aceito (retroativo) · **Confiança:** 🟡 INFERIDO (intenção declarada; implementação parcial)
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `session-engine.ts:664-752`, `schemas.ts:292-328`, `investigation.md` §3

## Contexto
RN-06: notas privadas, lore e marcos nunca podem chegar à mesa/jogadores.

## Decisão
Dois DTOs: `PublicSessionState` (broadcast à sala pública) e `MasterSessionState` (= público + `privateNotes`, `loreSummary`, `milestones`, `recentEvents`) enviado só à sala master. `player_token` nunca entra em DTO.

## Consequências
(+) Vazamento de notas impedido por construção para clientes legítimos (testado). (−) `MasterSessionState extends PublicSessionState`: o compilador não impede campos privados no público. (−) O público carrega o cenário completo (elementos ocultos — ACH-02) e `dynamicOverrides.npcs` completo (ACH-15). (−) A proteção depende de o papel MASTER ser autêntico (ACH-01).
