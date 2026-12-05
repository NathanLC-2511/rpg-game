# Spec Impact Matrix

> Arquiteto · 2026-12-04 · Responde: *se eu mudar X, quais specs e componentes são impactados?* 🟢 salvo indicação. Specs: `_reversa_sdd/sdd/*.md` (greenfield) — o Redator vai regenerá-las a partir do código.

## 1. Spec SDD × componentes de código

| Spec (greenfield) | Implementação | Componentes de código | Estado |
|---|---|---|---|
| `campaign-character-management` | RF-01/02/03/05/09 | `campaigns/*`, `characters/*`, `CampaignsPage`, `CampaignPrepPage`, tabelas `campaigns`, `story_milestones`, `campaign_memory`, `characters` | 🟢 (retomada por snapshot 🟡 — ACH-05) |
| `realtime-session-turn-control` | RF-06/07/08 | `sessions/*`, `LiveSessionPage`, `api/socket.ts`, tabelas `live_sessions`, `session_participants`, `session_events` | 🟢 servidor/painel; entrada de jogador 🔴 |
| `shared-tabletop-2d` | base | `PixelMapCanvas`, `ScenarioEditorCanvas`, `scenarios/*`, `tilesets.ts`, evento `session:state` | 🟡 renderer pronto, cliente da mesa 🔴 |
| `ai-story-scenario-assistant` | estrutura de dados | `campaign_memory`, `Scenario2D`, `GET /context`, `.env.example` (AI_*) | 🟡 só contrato; geração 🔴 |
| `mobile-player-controller` | — | gateway `PLAYER`, `joinParticipant`, `player:move/roll_dice` | 🔴 sem cliente |

## 2. Componente × componente (impacto de mudança: A → B = mudar A pode quebrar B)

| Origem \ Impacta | campaigns | characters | scenarios | sessions | server-core | shared | web |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **shared** (schemas/tipos) | ● | ● | ● | ● | ● | — | ● |
| **server-core** (db/config/auth/erros) | ● | ● | ● | ● | — | ○ | ○ (contrato de erro) |
| **campaigns** | — | ○ | ○ | ● (snapshot, `requireOwned`) | ○ | ○ | ● |
| **characters** | ○ | — | ○ | ● (posição, colisão) | ○ | ○ | ● |
| **scenarios** | ○ | ○ | — | ● (grid, tiles, spawns) | ○ | ○ | ● |
| **sessions** | ● (escreve `current_scenario_id`) | ● (escreve `pos_x/pos_y`) | ○ | — | ○ | ○ | ● |
| **web** | ○ | ○ | ○ | ○ | ○ | ○ | — |
● forte (acoplamento direto/escrita cruzada) · ○ fraco/indireto · — n/a

## 3. Mudança típica × impacto

| Se mudar… | Impacta | Verificar |
|---|---|---|
| Schema Zod de cenário/personagem | rotas, repositórios, editor web, `PATCH` (defaults) | ACH-06, testes `master-api` |
| `PublicSessionState`/`MasterSessionState` | `session-engine`, gateway, `LiveSessionPage`, futuros clientes mesa/jogador | RN-06, ACH-02/15, teste de isolamento |
| Handshake/papéis do socket | gateway, `socket.ts`, testes realtime, segurança de toda a sessão | ACH-01, permissions.md |
| Modos de controle / permissões | engine, gateway, painel, specs `realtime` e `mobile` | state-machines.md, `session-engine.test` |
| Colisão/tiles sólidos | `tilesets.ts`, engine, editor | `TILE_BLOCKED/OCCUPIED` |
| Tabelas (`live_sessions`, `characters`) | migração nova, repositórios, engine, snapshot | ERD, FK lógicas |
| `AUTH_MODE` / login real | middleware, **entrada de jogadores (REST)**, rotas, SPA | ACH-03, ADR-007 |
| Upload/storage | `asset-storage`, rota, editor, retenção de arquivos | ADR-009, DT-13 |
| `GET /context` | futura IA, `privateNotes` | domain.md lacuna 6 |
| `inviteUrl`/código de sala | engine, SPA (nova rota `/join`), gateway (`roomCode`) | ACH-10, ADR-012 |

## 4. Requisitos (RF/RN) × evidência

| Item | Código | Teste | Situação |
|---|---|---|---|
| RF-01 campanhas isoladas | `campaign.repository`, `campaign.routes` | `master-api.test` | 🟢 |
| RF-02 marcos | `campaign.repository` | `master-api.test` | 🟢 (ordem não imposta) |
| RF-03 salvar/retomar | `saveSnapshot` | `master-api.test` (salvar) | 🟡 retomar não implementado |
| RF-04 cenários híbridos/upload | `scenario.*`, `asset-storage` | `master-api.test` (415/ok) | 🟢 (413 sem teste) |
| RF-05 memória/contexto | `campaign.routes` | `master-api.test` | 🟢 |
| RF-06 sessão/código/link | `session-engine`, `session.routes` | `master-api.test`, engine | 🟢 código; 🔴 link sem rota |
| RF-07 modos/permissões/dados | `session-engine`, gateway | engine, realtime | 🟢 |
| RF-08 cenário/cena dinâmica | `changeScenario`, `updateDynamicScene` | engine (EC-04) | 🟢 |
| RF-09 ficha/desvincular | `character.*`, `releaseParticipant` | `master-api.test` | 🟡 reconexão em novo aparelho |
| RN-05 trava inicial/queda | engine, gateway | realtime | 🟢 |
| RN-06 privacidade | `getPublicState` | engine, realtime | 🔴 violável (ACH-01/02/15) |
| RN-07 autoridade do servidor | engine | engine | 🟢 |
| Regression Watch W001–W004 | ver `_reversa_forward/001-painel-do-mestre/regression-watch.md` | — | W004 cita `toPublicSessionState`, função **inexistente** (o nome real é `getPublicState`) 🟢 |
