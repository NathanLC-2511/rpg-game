# ADR-011: Timeout de 5 s e rascunhos locais no cliente

- **Status:** Aceito (retroativo) · **Confiança:** 🟢 CONFIRMADO
- **Data da decisão:** 2026-12-03 (única entrega: commit `5b7ba35`)
- **Fontes:** `api/client.ts`, `draftStorage.ts`, `CampaignsPage.tsx`, `CampaignPrepPage.tsx`

## Contexto
Confiabilidade percebida para Mestre iniciante: falhas de rede não podem perder o que foi digitado (RNF Confiabilidade).

## Decisão
`request()` aborta após 5 s (upload 15 s) e a UI grava rascunho em `localStorage` (`rpg_draft:*`) para nova campanha, memória e snapshot; o rascunho é recuperado na próxima abertura.

## Consequências
(+) Nada digitado se perde. (−) O rascunho de memória **sempre** prevalece sobre o servidor ao reabrir, podendo sobrescrever edição mais nova de outro dispositivo. (−) 5 s pode abortar requisições que o servidor ainda conclui (duplicação em retry de criação).
