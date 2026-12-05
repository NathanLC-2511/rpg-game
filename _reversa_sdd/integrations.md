# Integrações e Interfaces

> Arquiteto · 2026-12-04 · 🟢 salvo indicação.

## 1. Externas
**Nenhuma em operação.** Reservada: provedor de IA em nuvem via `AI_PROVIDER` + `AI_API_KEY` (feature 002) 🔴 — não lidas por nenhum código.

## 2. Interfaces produzidas

### 2.1 REST `/api` (JSON; erros `{error:{code,message,details?}}`)
| Método | Caminho | Sucesso | Principais erros |
|---|---|---|---|
| GET | `/health` | `{status,authMode,publicBaseUrl}` | — |
| GET/POST | `/campaigns` | 200 `{campaigns}` / 201 `{campaign:CampaignDetail}` | 400 |
| GET/PATCH | `/campaigns/:id` | 200 | 404, 400 |
| POST | `/campaigns/:id/snapshot` | `{savedAt,campaignId}` | 404, 400 |
| PUT | `/campaigns/:id/memory` | `{memory}` | 404, 400 |
| GET | `/campaigns/:id/context` | `CampaignContextPayload` | 404 |
| POST | `/campaigns/:id/milestones` | 201 `{milestone}` | 404, 400 |
| PUT | `/campaigns/:id/milestones/reorder` | `{milestones}` | 400 |
| PATCH/DELETE | `/campaigns/:id/milestones/:mid` | 200 | 404 |
| POST | `/uploads/scenario-image` (multipart `image`) | 201 `{url,mimeType,sizeBytes}` | 400, 413, 415 |
| POST | `/campaigns/:id/scenarios` | 201 `{scenario}` | 400, 404 |
| PATCH/DELETE | `/campaigns/:id/scenarios/:sid` | 200 | 400, 404 |
| POST | `/campaigns/:id/characters` | 201 `{character}` | 400, 404 |
| PATCH/DELETE | `/campaigns/:id/characters/:cid` | 200 | 400, 404 |
| POST | `/campaigns/:id/sessions` | 201 nova / 200 existente `{session}` | 404 |
| POST | `/sessions/:sid/close` | `{sessionId,status,savedAt}` | 404 |
| POST | `/sessions/:sid/participants` | 201 `{participant:{id,playerToken,…}}` | 404, 409 (`SESSION_CLOSED`,`ROOM_FULL`) |
| POST | `/sessions/:sid/participants/:pid/release` | `{participantId,released}` | 404 |
Estáticos: `/uploads/*` (nosniff, cache 1 dia); demais GET → `index.html` da SPA.
Não há OpenAPI no repositório 🟢 (será gerado pelo Redator, se aplicável).

### 2.2 Socket.IO namespace `/session`
| Direção | Evento | Payload | Papéis |
|---|---|---|---|
| C→S | handshake | `auth{role, sessionId|roomCode, playerToken?}` | todos |
| C→S | `master:set_control_mode` | `{mode, activePlayerId?}` | HOST_MASTER |
| C→S | `master:set_player_permissions` | `{participantId, canMove, canRollDice, requestedDice?}` | HOST_MASTER |
| C→S | `master:change_scenario` | `{scenarioId}` | HOST_MASTER |
| C→S | `master:update_dynamic_scene` | `{elementVisibility?, atmosphere?, npcs?}` | HOST_MASTER |
| C→S | `master:move_token` | `{tokenId, tokenType, x, y}` | HOST_MASTER |
| C→S | `master:heartbeat` | — | HOST_MASTER |
| C→S | `player:move` | `{direction}` | PLAYER (token) |
| C→S | `player:roll_dice` | `{diceType}` | PLAYER (token) |
| S→C | `session:state` | `PublicSessionState` | sala pública |
| S→C | `session:master_state` | `MasterSessionState` | sala master |
| S→C | `session:master_status` | `{connected, reason?}` | sala pública |
| S→C | `session:dice_rolled` | `DiceRollEvent` | pública + master |
| S→C | `session:closed` | `{sessionId,savedAt,message}` | pública + master |
| S→C | `session:error` | `{code,message}` | socket individual |
Comandos usam *ack* `{ok, error?:{code,message}, state?, roll?}`.

## 3. Interfaces consumidas
Nenhuma API externa. Dependências de plataforma: `node:sqlite`, `node:crypto`, `node:os` (IP da LAN), sistema de arquivos local.

## 4. Dívidas técnicas
| # | Dívida | Tipo | Impacto | Conf. |
|---|---|---|---|---|
| DT-01 | Papel `HOST_MASTER` sem autenticação (ACH-01) e `sessionId` público | Segurança | Crítico | 🟢 |
| DT-02 | Vazamento de elementos/NPCs ocultos no estado público (ACH-02, ACH-15) | Segurança/privacidade | Alto | 🟢 |
| DT-03 | Sem cliente de jogador/mesa e sem rota `/join` (ACH-10) | Funcionalidade | Alto | 🟢 |
| DT-04 | Entrada de jogador atrás de `masterAuth` (ACH-03) | Arquitetura de auth | Alto | 🟢 |
| DT-05 | `snapshot_json` write-only (ACH-05) | Funcionalidade | Média | 🟢 |
| DT-06 | `SessionEngine` (753 l) escreve em agregados alheios e mistura estado volátil/persistido | Design | Média | 🟢 |
| DT-07 | Estado volátil (`masterConnectedMap`, timers) perdido no restart; sem recuperação | Confiabilidade | Média | 🟡 |
| DT-08 | `Update*Schema = partial()` reaplica defaults (ACH-06) | Correção | Média | 🟡 |
| DT-09 | Referências lógicas sem FK (`current_scenario_id`, `active_scenario_id`, `active_player_id`); sem `UNIQUE(session_id,character_id)` | Integridade | Média | 🟢 |
| DT-10 | Enums e JSON sem `CHECK` no banco | Integridade | Baixa | 🟡 |
| DT-11 | Testes: 3 cenários monolíticos no servidor; **zero** no web e no shared; sem CI/CD | Qualidade | Alta | 🟢 |
| DT-12 | Sem rate limit, sem CORS restritivo (`origin:'*'` no Socket.IO, `cors()` aberto), bind em `0.0.0.0` | Segurança | Média | 🟢 |
| DT-13 | Uploads órfãos e sem limpeza; upload global (não ligado à campanha) | Operação | Baixa | 🟡 |
| DT-14 | Migrações sem transação; sem rollback; `schema_migrations` criada em dois lugares | Operação | Baixa | 🟡 |
| DT-15 | Páginas web gigantes (`CampaignPrepPage` 769 l, `LiveSessionPage` 590 l) sem estado compartilhado/cache | Manutenibilidade | Média | 🟡 |
| DT-16 | Heartbeat decorativo (ver ADR-010); `status='paused'` morto | Clareza | Baixa | 🟢 |
| DT-17 | `AUTH_MODE` inválido ⇒ `local`; 500 vaza `err.message` | Segurança | Baixa | 🟡 |
| DT-18 | Dependência em `node:sqlite` (Node ≥ 24) sem `engines` em `package.json` | Operação | Baixa | 🟡 (verificar) |
