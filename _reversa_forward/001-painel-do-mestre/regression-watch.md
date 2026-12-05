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

### Re-extração 2026-12-04 22:55

| ID | Veredito | Observação |
|----|----------|------------|
| W001 | 🟡 amarelo | Isolamento por `owner_id` e marcos ordenados preservados em `_reversa_sdd/campanhas/requirements.md` e `_reversa_sdd/domain.md`, porém o código atual permite 0 marcos (`RN-02` parcial) e `snapshot_json` ainda é apenas gravado sem restauração (`ACH-05`, restauração validada em `questions.md#pergunta-11`); aguarda julgamento humano. |
| W002 | 🟢 verde | Cenários 2D híbridos (`tilemap`/`image_grid` com upload ≤ 5 MB) e contrato `GET /api/campaigns/:id/context` com `CampaignMemory` preservados em `_reversa_sdd/cenarios/requirements.md`, `_reversa_sdd/cenarios/upload-imagens/requirements.md` e `_reversa_sdd/campanhas/memoria-e-contexto-ia/requirements.md`. |
| W003 | 🟢 verde | Início em `LOCKED_NARRATION`, rejeição `ACTION_LOCKED`, rolagem de dados via `crypto.randomInt` e auto-lock por desconexão do Mestre (> 10 s) preservados em `_reversa_sdd/sessoes/controle-de-turnos/requirements.md`, `_reversa_sdd/sessoes/tabuleiro-e-dados/requirements.md` e `_reversa_sdd/domain.md`. |
| W004 | 🟡 amarelo | A função real chama-se `getPublicState` (`session-engine.ts:668`, não `toPublicSessionState`). Embora filtre 100% de `privateNotes` e `loreSummary` no payload de `session:<id>:public`, foram detectadas lacunas colaterais de sigilo (`ACH-01` handshake `HOST_MASTER` sem auth e `ACH-02`/`ACH-15` elementos/NPCs ocultos no estado público, já endereçadas em `questions.md#pergunta-1` e `#pergunta-2`); aguarda julgamento humano. |

> *(Primeira re-extração completa `/reversa` sobre o código entregue na feature `001-painel-do-mestre`.)*

## Arquivadas

> *(Vazio)*
