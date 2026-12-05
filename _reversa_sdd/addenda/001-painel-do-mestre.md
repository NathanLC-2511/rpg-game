# Adendo de Convergência: Painel e Fluxo do Mestre de Campanha

> Identificador da feature: `001-painel-do-mestre`
> Data: `2026-12-03T23:55:01-03:00`
> Cenário: `greenfield`

## Vigência

Vigente desde 2026-12-03.
Superado pela re-extração de 2026-12-04.

## Resumo da entrega

Entrega da base operacional da área do Mestre de Campanha em monorepo TypeScript (`packages/shared`, `apps/server`, `apps/web`) servido em porta única: criação, isolamento, salvamento e retomada de múltiplas campanhas com marcos obrigatórios de progressão, edição manual da Bíblia da Campanha (lore + notas privadas) com contrato estruturado de contexto pronto para o Assistente de IA na feature `002`, editor híbrido de cenários 2D em pixel art (grade de tilesets pré-definidos e upload de imagem personalizada até 5 MB), gestão de personagens e Painel Ao Vivo de Sessão conectado via Socket.IO com controle autoritativo de turnos (`LOCKED_NARRATION`, `PLAYER_TURN`, `FREE_EXPLORATION`), permissões granulares, troca dinâmica de cenários e trava automática por queda do mestre (> 10 s).

- **Ações concluídas:** 20 de 20 (`T001`–`T020`), com `typecheck`, `build` e 3/3 suítes de testes aprovados.

## Impacto por artefato da extração

| Artefato | Seção | Tipo de impacto | Delta |
|---|---|---|---|
| `_reversa_sdd/prd.md` | `#4. Escopo (in)` | `componente-novo` | Escopo inicial materializado para a área do Mestre em porta única local/web (`AUTH_MODE=local`, cenários híbridos grade + imagem), com Assistente de IA via API em nuvem formalmente sequenciado para a feature `002` (ver `legacy-impact.md`). |
| `_reversa_sdd/sdd/campaign-character-management.md` | `#6. Requisitos Funcionais` | `componente-novo` | RF-01, RF-02, RF-03, RF-05 e RF-09 implementados em SQLite nativo (`node:sqlite`, WAL) e interface React guiada (`CampaignsPage`, `CampaignPrepPage`) com `owner_id` pronto para autenticação futura por e-mail/senha. |
| `_reversa_sdd/sdd/ai-story-scenario-assistant.md` | `#9. Modelo de Dados` | `componente-novo` | Base estrutural `CampaignMemory`, `Scenario2D` híbrido (`tilemap` \| `image_grid` com upload ≤ 5 MB) e contrato `GET /api/campaigns/:id/context` implementados; geração ativa por API de IA em nuvem permanece pendente para a feature `002`. |
| `_reversa_sdd/sdd/shared-tabletop-2d.md` | `#6. Requisitos Funcionais` | `componente-novo` | Renderizador pixel art HTML5 Canvas 2D (`PixelMapCanvas`), editor híbrido (`ScenarioEditorCanvas`) e evento público `session:state` somente leitura (filtrando notas privadas) implementados como base para a futura rota dedicada da Mesa Compartilhada. |
| `_reversa_sdd/sdd/realtime-session-turn-control.md` | `#6. Requisitos Funcionais` | `componente-novo` | RF-06, RF-07 e RF-08 implementados no `SessionEngine`, gateway Socket.IO `/session` e `LiveSessionPage`, incluindo código de 6 caracteres, máquina de estados autoritativa, `crypto.randomInt`, heartbeat de 10 s com auto-lock e encerramento salvando snapshot. |

## Regras sob vigilância

- Observações registradas em cenário greenfield (sem peso de regressão até a primeira extração `/reversa` sobre o código criado): `W001`, `W002`, `W003`, `W004` — ver `_reversa_forward/001-painel-do-mestre/regression-watch.md`.

## Fontes

- `_reversa_forward/001-painel-do-mestre/requirements.md`
- `_reversa_forward/001-painel-do-mestre/roadmap.md`
- `_reversa_forward/001-painel-do-mestre/actions.md`
- `_reversa_forward/001-painel-do-mestre/progress.jsonl`
- `_reversa_forward/001-painel-do-mestre/legacy-impact.md`
- `_reversa_forward/001-painel-do-mestre/regression-watch.md`
