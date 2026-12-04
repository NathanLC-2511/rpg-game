CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'master',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  theme TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  basic_rules TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  current_scenario_id TEXT,
  snapshot_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS story_milestones (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_completed INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS campaign_memory (
  campaign_id TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  lore_summary TEXT NOT NULL DEFAULT '',
  private_notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scenarios_2d (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL,
  grid_width INTEGER NOT NULL DEFAULT 16,
  grid_height INTEGER NOT NULL DEFAULT 12,
  tileset_theme TEXT NOT NULL DEFAULT 'tavern',
  background_image_url TEXT,
  layers_json TEXT NOT NULL,
  spawn_points_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS characters (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  archetype TEXT NOT NULL DEFAULT 'Aventureiro',
  sprite_id TEXT NOT NULL DEFAULT 'hero-knight',
  attributes_json TEXT NOT NULL DEFAULT '{}',
  notes TEXT NOT NULL DEFAULT '',
  pos_x INTEGER NOT NULL DEFAULT 1,
  pos_y INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS live_sessions (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  room_code TEXT NOT NULL UNIQUE,
  control_mode TEXT NOT NULL DEFAULT 'LOCKED_NARRATION',
  active_player_id TEXT,
  active_scenario_id TEXT,
  dynamic_overrides_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS session_participants (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL,
  player_token TEXT NOT NULL UNIQUE,
  connection_status TEXT NOT NULL DEFAULT 'online',
  can_move INTEGER NOT NULL DEFAULT 0,
  can_roll_dice INTEGER NOT NULL DEFAULT 0,
  requested_dice TEXT,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS session_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_campaigns_owner_status ON campaigns(owner_id, status);
CREATE INDEX IF NOT EXISTS idx_milestones_campaign_order ON story_milestones(campaign_id, order_index);
CREATE INDEX IF NOT EXISTS idx_scenarios_campaign ON scenarios_2d(campaign_id);
CREATE INDEX IF NOT EXISTS idx_sessions_room_code ON live_sessions(room_code);
CREATE INDEX IF NOT EXISTS idx_events_session_created ON session_events(session_id, created_at);

INSERT OR IGNORE INTO users (id, name, email, password_hash, role, created_at)
VALUES ('local-master-1', 'Mestre Local', NULL, NULL, 'master', '2026-12-03T00:00:00.000Z');
