# Data Delta: Painel e Fluxo do Mestre de Campanha

> Identificador: `001-painel-do-mestre`
> Data: `2026-12-03`
> Origem conceitual: `_reversa_sdd/sdd/campaign-character-management.md#9`, `_reversa_sdd/sdd/ai-story-scenario-assistant.md#9`, `_reversa_sdd/sdd/realtime-session-turn-control.md#9`

## 1. Resumo do delta

🟡 Projeto greenfield: criação do esquema relacional inicial (`001_initial_schema.sql`) em SQLite (`node:sqlite`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`). Todas as entidades planejadas nas specs SDD para a área do mestre são materializadas com ajustes decorrentes do `/reversa-clarify`:

- Inclusão da tabela `users` e chave `owner_id` em `campaigns` (suporte nativo a acesso local agora e login por e-mail/senha depois).
- Extensão de `scenarios_2d` para suportar formato híbrido (`mode = 'tilemap' | 'image_grid'`, `background_image_url`, camada `dynamic_elements`).
- Criação de `campaign_memory` para memória narrativa ("Bíblia da Campanha") e notas privadas isoladas da visão pública.

## 2. Tabelas e campos

### 2.1 `users` (nova — preparo para autenticação futura)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `id` | `TEXT` | `PRIMARY KEY` | UUID ou `local-master-1` em modo local |
| `name` | `TEXT` | `NOT NULL` | Nome de exibição do mestre |
| `email` | `TEXT` | `UNIQUE` | Nulo em modo local; preenchido quando `AUTH_MODE=credentials` |
| `password_hash` | `TEXT` | `NULL` | Hash seguro (scrypt/argon2) reservado para autenticação futura |
| `role` | `TEXT` | `NOT NULL DEFAULT 'master'` | Papel do usuário (`master`) |
| `created_at` | `TEXT` | `NOT NULL` | Timestamp ISO 8601 UTC |

### 2.2 `campaigns` (nova — derivada de `Campaign`)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `owner_id` | `TEXT` | `NOT NULL REFERENCES users(id)` | Proprietário da campanha |
| `title` | `TEXT` | `NOT NULL` | 3 a 100 caracteres |
| `theme` | `TEXT` | `NOT NULL` | Tema narrativo (ex.: Fantasia Medieval) |
| `summary` | `TEXT` | `NOT NULL DEFAULT ''` | Resumo inicial da campanha |
| `basic_rules` | `TEXT` | `NOT NULL DEFAULT ''` | Regras básicas combinadas com o grupo |
| `status` | `TEXT` | `NOT NULL DEFAULT 'active'` | `active` \| `archived` |
| `current_scenario_id` | `TEXT` | `NULL` | Último cenário ativo salvo na campanha |
| `snapshot_json` | `TEXT` | `NULL` | Retrato completo salvo ao clicar em "Salvar Progresso" ou encerrar sessão |
| `created_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC (último salvamento) |

### 2.3 `story_milestones` (nova — derivada de `StoryMilestone`)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `campaign_id` | `TEXT` | `NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE` | Campanha dona |
| `order_index` | `INTEGER` | `NOT NULL` | Posição ordenada (0..N) |
| `title` | `TEXT` | `NOT NULL` | Título curto da etapa crucial |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Objetivo e condição de conclusão |
| `is_completed` | `INTEGER` | `NOT NULL DEFAULT 0` | `0` pendente, `1` concluído |
| `completed_at` | `TEXT` | `NULL` | ISO 8601 UTC da conclusão |

### 2.4 `campaign_memory` (nova — derivada de `CampaignMemory`)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `campaign_id` | `TEXT` | `PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE` | Relação 1:1 com campanha |
| `lore_summary` | `TEXT` | `NOT NULL DEFAULT ''` | Resumo consolidado do universo e eventos ("Bíblia da Campanha") |
| `private_notes` | `TEXT` | `NOT NULL DEFAULT ''` | Notas secretas do mestre (jamais enviadas à mesa/jogadores) |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC |

### 2.5 `scenarios_2d` (nova — derivada de `Scenario2D` + modo híbrido Q3)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `campaign_id` | `TEXT` | `NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE` | Campanha dona |
| `name` | `TEXT` | `NOT NULL` | Nome do local/mapa |
| `mode` | `TEXT` | `NOT NULL` | `tilemap` (grade de peças pixel art) \| `image_grid` (imagem de fundo + grade) |
| `grid_width` | `INTEGER` | `NOT NULL DEFAULT 16` | Largura da grade em células (6 a 40) |
| `grid_height` | `INTEGER` | `NOT NULL DEFAULT 12` | Altura da grade em células (6 a 30) |
| `tileset_theme` | `TEXT` | `NOT NULL DEFAULT 'tavern'` | Conjunto visual pixel art (`tavern`, `forest`, `dungeon`, `custom`) |
| `background_image_url` | `TEXT` | `NULL` | URL relativa `/uploads/<uuid>.<ext>` quando `mode = 'image_grid'` |
| `layers_json` | `TEXT` | `NOT NULL` | JSON com `{ ground, obstacles, dynamicElements, atmosphere }` |
| `spawn_points_json` | `TEXT` | `NOT NULL DEFAULT '[]'` | JSON com lista de `{ x, y, label }` |
| `created_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC |

### 2.6 `characters` (nova — derivada de `Character`)

| Campo | Tipo SQL | Restrições | Descrição |
|-------|----------|-----------|-----------|
| `id` | `TEXT` | `PRIMARY KEY` | UUID |
| `campaign_id` | `TEXT` | `NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE` | Campanha dona |
| `name` | `TEXT` | `NOT NULL` | 2 a 50 caracteres |
| `archetype` | `TEXT` | `NOT NULL DEFAULT 'Aventureiro'` | Papel narrativo |
| `sprite_id` | `TEXT` | `NOT NULL DEFAULT 'hero-1'` | ID do sprite pixel art no catálogo |
| `attributes_json` | `TEXT` | `NOT NULL DEFAULT '{}'` | Atributos básicos (`hp`, `maxHp`, `strength`, `agility`, `intelligence`, `charisma`) |
| `notes` | `TEXT` | `NOT NULL DEFAULT ''` | Traço narrativo ou observações |
| `pos_x` | `INTEGER` | `NOT NULL DEFAULT 0` | Última coordenada X salva |
| `pos_y` | `INTEGER` | `NOT NULL DEFAULT 0` | Última coordenada Y salva |
| `updated_at` | `TEXT` | `NOT NULL` | ISO 8601 UTC |

### 2.7 `live_sessions`, `session_participants` e `session_events` (novas — derivadas de `realtime-session-turn-control.md#9`)

- **`live_sessions`**: `id` (PK), `campaign_id` (FK), `room_code` (UNIQUE 6 chars), `control_mode` (`LOCKED_NARRATION` | `PLAYER_TURN` | `FREE_EXPLORATION`), `active_player_id` (NULL), `active_scenario_id` (NULL), `dynamic_overrides_json` (`{}`), `status` (`active` | `paused` | `closed`), `created_at`, `closed_at`.
- **`session_participants`**: `id` (PK), `session_id` (FK CASCADE), `character_id` (FK), `player_name`, `player_token` (UNIQUE), `connection_status` (`online` | `disconnected`), `can_move` (0/1), `can_roll_dice` (0/1), `requested_dice` (NULL | `D4`..`D20`), `last_seen_at`.
- **`session_events`**: `id` (PK), `session_id` (FK CASCADE), `type` (`MODE_CHANGED` | `PERMISSIONS_CHANGED` | `MOVE` | `DICE_ROLL` | `SCENARIO_CHANGED` | `DYNAMIC_UPDATE` | `MASTER_DISCONNECTED` | `SESSION_CLOSED`), `actor_role`, `actor_id`, `payload_json`, `created_at`.

## 3. Índices planejados

- `idx_campaigns_owner_status` em `campaigns(owner_id, status)` — listagem rápida de campanhas ativas/arquivadas.
- `idx_milestones_campaign_order` em `story_milestones(campaign_id, order_index)` — ordenação garantida dos marcos.
- `idx_scenarios_campaign` em `scenarios_2d(campaign_id)` — troca instantânea de cenários ao vivo.
- `idx_sessions_room_code` em `live_sessions(room_code)` — entrada de jogadores em O(1).
- `idx_events_session_created` em `session_events(session_id, created_at)` — histórico de auditoria por sessão.

## 4. Migrações

- **Migração `001_initial_schema.sql`:** cria `schema_migrations`, as 9 tabelas acima, todos os índices e faz `INSERT OR IGNORE` do usuário padrão `local-master-1` (`name = 'Mestre Local'`, `role = 'master'`).
- **Compatibilidade futura:** quando `AUTH_MODE=credentials` for ativado ou a feature `002` (Assistente de IA) for adicionada, novas migrações (`002_*.sql`) acrescentarão tabelas (ex.: `ai_generation_logs`, `story_scenes`) sem alterar nem invalidar registros existentes.
