# Regression Watch: Painel e Fluxo do Mestre de Campanha

> Identificador da feature: `001-painel-do-mestre`
> Data: `2026-12-03`
> Cenário: **greenfield** (âncora `prd.md` + specs SDD em `_reversa_sdd/sdd/`). Não há regras 🟢 extraídas de código legado para vigiar ainda; os itens abaixo ficam em "Observações" sem peso de regressão até a primeira extração `/reversa` sobre o código recém-criado.

## Watch Principal (Regras 🟢 Vigentes)

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| *(vazio — projeto greenfield sem extração prévia 🟢)* | - | - | - | - |

## Observações (RFs 🟡 implementados nesta feature)

| ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação |
|---|---|---|---|---|
| W001 | `_reversa_sdd/sdd/campaign-character-management.md#6.1` (RF-01, RF-02, RF-03) | Campanhas isoladas por `owner_id`, marcos obrigatórios ordenados e snapshot completo de retomada persistidos em SQLite | presença | Campanhas compartilhando dados entre si ou perda de marcos/snapshot ao reabrir |
| W002 | `_reversa_sdd/sdd/ai-story-scenario-assistant.md#9` (RF-04, RF-05) | Cenários 2D híbridos (`tilemap` e `image_grid` com upload ≤ 5 MB) e contrato `GET /api/campaigns/:id/context` com `CampaignMemory` preservados | presença | Rejeição indevida de imagem válida, aceitação de arquivo > 5 MB ou ausência de `memory`/marcos no `/context` |
| W003 | `_reversa_sdd/sdd/realtime-session-turn-control.md#6.1` (RF-06, RF-07, RF-09) | Sessão inicia sempre em `LOCKED_NARRATION`, rejeita ações travadas (`ACTION_LOCKED`), gera dados no servidor (`crypto.randomInt`) e trava automaticamente após queda do mestre (> 10 s) | presença | Ação de jogador aceita com turno travado ou sessão permanecer destravada após timeout do mestre |
| W004 | `_reversa_sdd/sdd/shared-tabletop-2d.md#6.1` (RF-08 / RN-06) | Projeção pública `toPublicSessionState` (`session:state`) filtra 100% de `privateNotes` e `loreSummary` nos canais públicos | ausência | Presença de `privateNotes` ou notas secretas no payload emitido para `session:<id>:public` |

## Histórico de re-extrações

> *(Vazio — será preenchido automaticamente quando `/reversa` for executado sobre o código criado.)*

## Arquivadas

> *(Vazio)*
