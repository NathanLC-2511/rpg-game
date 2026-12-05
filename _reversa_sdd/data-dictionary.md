# Dicionário de Dados — RPG Game

> Gerado pelo Arqueólogo em 2026-12-04. Fonte: `001_initial_schema.sql`, `packages/shared/src/schemas.ts`, repositórios e `session-engine.ts`. Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA.
> A análise profunda do banco (índices, cardinalidades, ERD) é do Arquiteto/Data Master.

## 1. Entidades persistidas (SQLite)

Todas as PKs são `TEXT` (UUID v4 via `crypto.randomUUID()`, exceto `users.id='local-master-1'`). Datas em ISO-8601 UTC (`TEXT`). Booleanos como `INTEGER 0/1`. Campos `*_json` guardam JSON serializado. 🟢

### 1.1 `users`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | — | seed `local-master-1` |
| name | TEXT | sim | — | seed `Mestre Local` |
| email | TEXT UNIQUE | não | NULL | reservado a `credentials` |
| password_hash | TEXT | não | NULL | reservado; nenhum código lê/grava 🟢 |
| role | TEXT | sim | `'master'` | único valor usado |
| created_at | TEXT | sim | — | seed `2026-12-03T00:00:00.000Z` |

### 1.2 `campaigns`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | — | |
| owner_id | TEXT FK→users | sim | — | sem `ON DELETE` (restrito) |
| title | TEXT | sim | — | 3–100 (Zod) |
| theme | TEXT | sim | — | 2–60 |
| summary | TEXT | sim | `''` | ≤2000 |
| basic_rules | TEXT | sim | `''` | ≤4000 |
| status | TEXT | sim | `'active'` | `active`\|`archived` (sem CHECK no SQL) |
| current_scenario_id | TEXT | não | NULL | **sem FK** para `scenarios_2d` |
| snapshot_json | TEXT | não | NULL | escrito por `saveSnapshot`; **nunca lido** (ACH-05) |
| created_at / updated_at | TEXT | sim | — | `updated_at` tocado por qualquer alteração de filhos |
Índice: `idx_campaigns_owner_status(owner_id,status)`.

Estrutura de `snapshot_json` 🟢: `{ milestones: StoryMilestone[], memory: CampaignMemory, characters: Character[], currentScenarioId, sessionNotes? (rota) | sessionId? (fechamento), savedAt }`.

### 1.3 `story_milestones`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | |
| campaign_id | TEXT FK | sim | | `ON DELETE CASCADE` |
| order_index | INTEGER | sim | MAX+1 (0 se vazio) | pode ter buracos após delete |
| title | TEXT | sim | | 2–120 |
| description | TEXT | sim | `''` | ≤1000 |
| is_completed | INTEGER | sim | 0 | |
| completed_at | TEXT | não | NULL | setado/limpo ao alternar |
Índice: `idx_milestones_campaign_order(campaign_id, order_index)`.

### 1.4 `campaign_memory` (1:1 com campanha)
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| campaign_id | TEXT PK/FK | sim | | CASCADE |
| lore_summary | TEXT | sim | `''` | ≤20000; "Bíblia da Campanha" |
| private_notes | TEXT | sim | `''` | ≤20000; **segredo do Mestre**, nunca em estado público |
| updated_at | TEXT | sim | | |

### 1.5 `scenarios_2d`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | |
| campaign_id | TEXT FK | sim | | CASCADE |
| name | TEXT | sim | | 2–100 |
| mode | TEXT | sim | | `tilemap`\|`image_grid` |
| grid_width | INTEGER | sim | 16 | Zod 6–40 |
| grid_height | INTEGER | sim | 12 | Zod 6–30 |
| tileset_theme | TEXT | sim | `'tavern'` | `tavern`\|`forest`\|`dungeon`\|`custom` |
| background_image_url | TEXT | não | NULL | obrigatório se `image_grid` (validado em código) |
| layers_json | TEXT | sim | | ver `ScenarioLayers` |
| spawn_points_json | TEXT | sim | `'[]'` | repositório garante ≥1 (padrão `[{x:1,y:1,label:'Entrada'}]`) |
| created_at / updated_at | TEXT | sim | | |
Índice: `idx_scenarios_campaign(campaign_id)`.

### 1.6 `characters`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | |
| campaign_id | TEXT FK | sim | | CASCADE |
| name | TEXT | sim | | 2–50 |
| archetype | TEXT | sim | `'Aventureiro'` | 2–50 |
| sprite_id | TEXT | sim | `'hero-knight'` | não validado contra `SPRITE_CATALOG` 🟡 |
| attributes_json | TEXT | sim | `'{}'` | mesclado com `DEFAULT_ATTRIBUTES` na leitura |
| notes | TEXT | sim | `''` | ≤1000 |
| pos_x / pos_y | INTEGER | sim | 1 / 1 | sem validação contra grid 🟡 |
| updated_at | TEXT | sim | | |

### 1.7 `live_sessions`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | exposto em `PublicSessionState.sessionId` (ACH-01) |
| campaign_id | TEXT FK | sim | | CASCADE |
| room_code | TEXT UNIQUE | sim | | 6 chars, alfabeto sem `I O 0 1` |
| control_mode | TEXT | sim | `'LOCKED_NARRATION'` | enum `ControlMode` (sem CHECK) |
| active_player_id | TEXT | não | NULL | id de **participante** (não de personagem); sem FK |
| active_scenario_id | TEXT | não | NULL | sem FK (pode ficar órfão) |
| dynamic_overrides_json | TEXT | sim | `'{}'` | `{elementVisibility, atmosphere, npcs[]}` |
| status | TEXT | sim | `'active'` | usados: `active`, `closed` (`paused` nunca) |
| created_at | TEXT | sim | | |
| closed_at | TEXT | não | NULL | |
Índice: `idx_sessions_room_code`. Uma campanha tem no máximo **uma** sessão `active` por regra de código (não por constraint) 🟡.

### 1.8 `session_participants`
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | |
| session_id | TEXT FK | sim | | CASCADE |
| character_id | TEXT FK | sim | | CASCADE (apagar personagem remove participante) |
| player_name | TEXT | sim | | 1–60 |
| player_token | TEXT UNIQUE | sim | | `randomBytes(24).hex` (48 hex); credencial do jogador; **nunca** vai ao estado público |
| connection_status | TEXT | sim | `'online'` | `online`\|`disconnected` |
| can_move / can_roll_dice | INTEGER | sim | 0 | |
| requested_dice | TEXT | não | NULL | `DiceType`; restringe rolagem |
| last_seen_at | TEXT | sim | | usado como ordenação (`ASC`) da lista de participantes |
Unicidade lógica `(session_id, character_id)` garantida só em código (sem constraint) 🟡.

### 1.9 `session_events` (log de auditoria)
| Campo | Tipo | Obrig. | Padrão | Notas |
|---|---|---|---|---|
| id | TEXT PK | sim | | |
| session_id | TEXT FK | sim | | CASCADE |
| type | TEXT | sim | | `MODE_CHANGED`, `PERMISSIONS_CHANGED`, `SCENARIO_CHANGED`, `DYNAMIC_UPDATE`, `MOVE`, `DICE_ROLL`, `MASTER_DISCONNECTED`, `SESSION_CLOSED` |
| actor_role | TEXT | sim | | `HOST_MASTER`\|`PLAYER`\|`SYSTEM` |
| actor_id | TEXT | sim | | `master`, id do dono, id do participante ou `server` |
| payload_json | TEXT | sim | `'{}'` | por tipo (ver §3) |
| created_at | TEXT | sim | | índice `(session_id, created_at)` |
Leitura: `listRecentEvents` ordena `created_at DESC LIMIT 25` (empates de mesmo milissegundo sem desempate 🟡).

### 1.10 `schema_migrations`
`version TEXT PK` (nome do arquivo), `applied_at TEXT`. Criada duas vezes (SQL e código) — idempotente. 🟢

## 2. Estruturas JSON embutidas

### 2.1 `ScenarioLayers` (`layers_json`)
| Campo | Tipo | Padrão | Regras |
|---|---|---|---|
| ground | `number[][]` (linhas × colunas, `[y][x]`) | `[]` → grade vazia com tile `0` | ids de tile do tema; só tilemap usa |
| obstacles | `{x:int≥0, y:int≥0, type:string='wall'}[]` | `[]` | bloqueiam movimento (todos os modos) |
| dynamicElements | `{id, label(1–80), x, y, visible=false, icon='clue'}[]` | `[]` | reveláveis pelo Mestre |
| atmosphere | `default\|night\|fog\|tension` | `default` | |

### 2.2 `SpawnPoint` — `{x, y, label ≤60 = 'Entrada'}`.
### 2.3 `dynamic_overrides_json` — `{elementVisibility: Record<elementId, boolean>, atmosphere, npcs: NpcToken[]}`; `NpcToken = {id, name(1–60), spriteId='npc-guard', x, y, visible=true}`.
### 2.4 `CharacterAttributes` — `hp 0–999 (20)`, `maxHp 1–999 (20)`, `strength/agility/intelligence/charisma 1–30 (10)`. Não há validação `hp ≤ maxHp` 🟡.

## 3. Payloads de eventos (`session_events.payload_json`) 🟢
| type | payload |
|---|---|
| `MODE_CHANGED` | `{mode, activePlayerId}` ou `{mode:'LOCKED_NARRATION', reason:'SESSION_STARTED'}` |
| `PERMISSIONS_CHANGED` | `{participantId, canMove, canRollDice, requestedDice}` |
| `SCENARIO_CHANGED` | `{scenarioId, scenarioName}` |
| `DYNAMIC_UPDATE` | `{atmosphere, npcCount}` (**não registra** visibilidade dos elementos) |
| `MOVE` | mestre: `{tokenId, tokenType, x, y}`; jogador: `{characterId, x, y}` |
| `DICE_ROLL` | `{characterId, characterName, diceType, result}` |
| `MASTER_DISCONNECTED` | `{reason}` |
| `SESSION_CLOSED` | `{savedAt}` |

## 4. Estado volátil (não persistido) 🟢
| Estrutura | Local | Perda em restart |
|---|---|---|
| `masterConnectedMap: Map<sessionId, boolean>` | `SessionEngine` | volta ao padrão `true` (`?? true`) mesmo sem Mestre conectado 🟡 |
| `lastRollMap: Map<sessionId, DiceRollEvent>` | `SessionEngine` | `lastDiceRoll` volta `null` |
| `masterSockets: Map<sessionId, Set<socketId>>`, `masterDropTimers` | `SessionGateway` | sessões ativas pós-restart nunca disparam o auto-lock até o Mestre reconectar e cair 🟡 |

## 5. Constantes e enums de domínio 🟢
| Nome | Valor | Local |
|---|---|---|
| `MAX_PLAYERS_PER_SESSION` | 8 | `session-engine.ts` |
| `ROOM_CODE_ALPHABET` | `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 chars) | idem |
| tentativas de código | 20 | idem |
| `MAX_SCENARIO_IMAGE_BYTES` | 5 242 880 | `asset-storage.ts` |
| MIME de imagem | `image/png→.png`, `image/jpeg→.jpg`, `image/webp→.webp` | idem |
| `JSON body limit` | 2 MB | `app.ts` |
| Heartbeat do cliente | 3000 ms | `LiveSessionPage.tsx` |
| Timeout padrão de fetch | 5000 ms (upload 15000) | `api/client.ts` |
| Eventos recentes no estado do Mestre | 25 | `session-engine.ts` |

## 6. Códigos de erro 🟢
`NOT_FOUND`(404), `VALIDATION_ERROR`(400), `UNAUTHORIZED`(401), `OUT_OF_BOUNDS`(400), `SESSION_CLOSED`(409), `ROOM_FULL`(409), `ROOM_CODE_EXHAUSTED`(500), `UNSUPPORTED_MEDIA_TYPE`(415), `PAYLOAD_TOO_LARGE`(413), `UPLOAD_ERROR`(400), `INTERNAL_ERROR`(500). Socket (ack): `FORBIDDEN`, `COMMAND_FAILED`, `ACTION_LOCKED`, `INVALID_DICE`, `TILE_BLOCKED`, `TILE_OCCUPIED`, `OUT_OF_BOUNDS`, `NOT_FOUND`, `VALIDATION_ERROR`, `INVALID_HANDSHAKE`.

## 7. Contratos de leitura (DTOs) 🟢
`PublicSessionState` (mesa/jogadores), `MasterSessionState` (= público + `privateNotes`, `loreSummary`, `milestones`, `recentEvents`), `CampaignDetail`, `CampaignContextPayload`, `SessionTokenView`, `PublicParticipant` (**sem** `player_token`). Campos de `PublicSessionState`: `sessionId, campaignId, campaignTitle, roomCode, inviteUrl, status, controlMode, activePlayerId, activeScenario(Scenario2D completo), dynamicOverrides, tokens[], participants[], masterConnected, lastDiceRoll`.

> 🟡 `inviteUrl = <PUBLIC_BASE_URL>/join/<ROOM_CODE>` — rota inexistente no frontend (ACH-10).
