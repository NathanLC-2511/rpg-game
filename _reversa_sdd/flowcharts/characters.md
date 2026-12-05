# Fluxogramas — módulo `characters`

> Arqueólogo · 2026-12-04 · Fonte: `character.repository.ts`, `character.routes.ts`. 🟢

```mermaid
flowchart TD
  C[POST /campaigns/:id/characters] --> V[Zod CreateCharacterSchema: defaults hero-knight, hp 20, pos 1,1]
  V --> M[Mescla atributos com DEFAULT_ATTRIBUTES]
  M --> I[INSERT + toca campaigns.updated_at]
  I --> B[onCharacterChanged -> broadcast à sessão ativa]
  U[PATCH] --> U1[UpdateCharacterSchema = partial reaplica defaults ACH-06]
  U1 --> U2[merge raso de attributes]
  U2 --> B
  D[DELETE] --> D1[remove personagem]
  D1 --> D2[CASCADE remove session_participants do personagem]
  D2 --> B
```

## Posição e colisão
```mermaid
flowchart LR
  Eng[SessionEngine] -->|updatePosition| Repo[(characters.pos_x,pos_y)]
  Repo -->|listByCampaign| Col[Checagem TILE_OCCUPIED]
```
Todos os personagens nascem em (1,1) e só são verificados contra colisão ao se moverem; todos os personagens da **campanha** (não só os participantes) contam como ocupantes.
