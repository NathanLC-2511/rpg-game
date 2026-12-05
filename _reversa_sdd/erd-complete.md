# ERD Completo

> Arquiteto · 2026-12-04 · Fonte: `001_initial_schema.sql` + código. Detalhes de campos em [data-dictionary.md](data-dictionary.md). 🟢 salvo indicação.

```mermaid
erDiagram
  users ||--o{ campaigns : "owner_id"
  campaigns ||--o{ story_milestones : "CASCADE"
  campaigns ||--|| campaign_memory : "CASCADE 1:1"
  campaigns ||--o{ scenarios_2d : "CASCADE"
  campaigns ||--o{ characters : "CASCADE"
  campaigns ||--o{ live_sessions : "CASCADE"
  live_sessions ||--o{ session_participants : "CASCADE"
  characters ||--o{ session_participants : "CASCADE"
  live_sessions ||--o{ session_events : "CASCADE"
  scenarios_2d ||..o{ campaigns : "current_scenario_id (sem FK)"
  scenarios_2d ||..o{ live_sessions : "active_scenario_id (sem FK)"
  session_participants ||..o| live_sessions : "active_player_id (sem FK)"

  users {
    TEXT id PK
    TEXT name
    TEXT email UK
    TEXT password_hash
    TEXT role
    TEXT created_at
  }
  campaigns {
    TEXT id PK
    TEXT owner_id FK
    TEXT title
    TEXT theme
    TEXT summary
    TEXT basic_rules
    TEXT status
    TEXT current_scenario_id
    TEXT snapshot_json
    TEXT created_at
    TEXT updated_at
  }
  story_milestones {
    TEXT id PK
    TEXT campaign_id FK
    INTEGER order_index
    TEXT title
    TEXT description
    INTEGER is_completed
    TEXT completed_at
  }
  campaign_memory {
    TEXT campaign_id PK
    TEXT lore_summary
    TEXT private_notes
    TEXT updated_at
  }
  scenarios_2d {
    TEXT id PK
    TEXT campaign_id FK
    TEXT name
    TEXT mode
    INTEGER grid_width
    INTEGER grid_height
    TEXT tileset_theme
    TEXT background_image_url
    TEXT layers_json
    TEXT spawn_points_json
  }
  characters {
    TEXT id PK
    TEXT campaign_id FK
    TEXT name
    TEXT archetype
    TEXT sprite_id
    TEXT attributes_json
    TEXT notes
    INTEGER pos_x
    INTEGER pos_y
  }
  live_sessions {
    TEXT id PK
    TEXT campaign_id FK
    TEXT room_code UK
    TEXT control_mode
    TEXT active_player_id
    TEXT active_scenario_id
    TEXT dynamic_overrides_json
    TEXT status
    TEXT closed_at
  }
  session_participants {
    TEXT id PK
    TEXT session_id FK
    TEXT character_id FK
    TEXT player_name
    TEXT player_token UK
    TEXT connection_status
    INTEGER can_move
    INTEGER can_roll_dice
    TEXT requested_dice
    TEXT last_seen_at
  }
  session_events {
    TEXT id PK
    TEXT session_id FK
    TEXT type
    TEXT actor_role
    TEXT actor_id
    TEXT payload_json
    TEXT created_at
  }
  schema_migrations {
    TEXT version PK
    TEXT applied_at
  }
```

## Cardinalidades e integridade
| Relação | Card. | Observação |
|---|---|---|
| users → campaigns | 1:N | FK sem `ON DELETE` (restrito); `users` tem 1 linha seed |
| campaigns → milestones/scenarios/characters/sessions | 1:N | CASCADE |
| campaigns → campaign_memory | 1:1 | PK = FK; criada junto com a campanha (ou sob demanda em `getMemory`) |
| live_sessions → participants | 1:N, máx. 8 por código | limite só em código |
| characters → participants | 1:N no schema, **1:1 por sessão** em código | sem `UNIQUE(session_id, character_id)` 🟡 |
| `current_scenario_id`, `active_scenario_id`, `active_player_id` | referências lógicas | **sem FK** → risco de órfãos (ACH-09) |

## Índices
`idx_campaigns_owner_status`, `idx_milestones_campaign_order`, `idx_scenarios_campaign`, `idx_sessions_room_code` (redundante: `room_code` já é `UNIQUE`), `idx_events_session_created`. Faltam: `characters(campaign_id)`, `session_participants(session_id)` e `session_participants(player_token)` (este tem índice implícito do `UNIQUE`). 🟡

## Convenções
PK `TEXT` UUID; datas ISO-8601 em `TEXT`; booleanos `INTEGER`; JSON em `*_json` (sem `CHECK(json_valid)`); enums sem `CHECK` (validação só no Zod).
