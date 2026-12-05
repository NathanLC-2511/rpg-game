# Fluxogramas — módulo `campaigns`

> Arqueólogo · 2026-12-04 · Fonte: `campaign.repository.ts`, `campaign.routes.ts`. 🟢

## 1. Ciclo de vida da campanha
```mermaid
stateDiagram-v2
  [*] --> active: POST /campaigns (cria + campaign_memory vazia)
  active --> archived: PATCH status=archived
  archived --> active: PATCH status=active
  active --> active: edição, marcos, cenários, personagens (toca updated_at)
```

## 2. Autorização por dono nas rotas
```mermaid
flowchart TD
  A[Requisição /api/campaigns/:id/...] --> B[masterAuth injeta local-master-1]
  B --> C[requireOwned: id + owner_id]
  C -- não achou --> N[404 NOT_FOUND]
  C -- achou --> D[Zod parse do body]
  D -- inválido --> V[400 VALIDATION_ERROR]
  D -- válido --> E[Operação no repositório]
```
Exceções: `POST /campaigns/:id/sessions` (valida no engine) e `join`/`release` de participante (sem checagem de dono).

## 3. Marcos narrativos
```mermaid
flowchart TD
  C[POST milestones] --> C1[order_index = MAX+1, ou 0]
  U[PATCH milestone isCompleted] --> U1{isCompleted informado?}
  U1 -- true --> U2[completed_at = agora]
  U1 -- false --> U3[completed_at = NULL]
  U1 -- omitido --> U4[mantém]
  R[PUT milestones/reorder orderedIds] --> R1{Algum id fora da campanha?}
  R1 -- sim --> R2[400 VALIDATION_ERROR]
  R1 -- não --> R3[BEGIN: índices 0..n-1, omitidos anexados ao fim, COMMIT]
  D[DELETE milestone] --> D1[remove sem reindexar]
```
> Ordem das rotas: `PUT /milestones/reorder` precisa vir antes de `/:milestoneId`.

## 4. Snapshot e contexto
```mermaid
flowchart LR
  S[POST /snapshot] --> S1[Monta payload: marcos, memória, personagens, cenário, sessionNotes]
  S1 --> S2[UPDATE campaigns.snapshot_json + current_scenario_id]
  S2 -.nunca lido.-> X[(snapshot_json)]
  Ctx[GET /context] --> Ctx1[CampaignContextPayload inclui privateNotes]
  Ctx1 -.contrato reservado.-> AI[Feature 002: IA]
```
