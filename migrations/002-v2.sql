-- Existing v0.1 installations only. Apply once.
ALTER TABLE activities ADD COLUMN source TEXT NOT NULL DEFAULT 'Unknown';
ALTER TABLE activities ADD COLUMN start_time TEXT;
ALTER TABLE activities ADD COLUMN active_calories REAL;
ALTER TABLE activities ADD COLUMN distance_km REAL;
ALTER TABLE activities ADD COLUMN screenshot_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS activities_screenshot_key ON activities(screenshot_key);
CREATE TABLE IF NOT EXISTS health_data_preferences (key TEXT PRIMARY KEY, value_json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS health_pending_actions (
 id TEXT PRIMARY KEY, chat_id TEXT NOT NULL, message_id INTEGER NOT NULL,
 payload_json TEXT NOT NULL, preview TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','saved','cancelled')),
 expires_at INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(chat_id,message_id)
);
CREATE TABLE IF NOT EXISTS health_target_plans (
 id TEXT PRIMARY KEY, start_date TEXT NOT NULL, end_date TEXT NOT NULL,
 calories INTEGER NOT NULL, protein_min_g INTEGER NOT NULL, fat_max_g INTEGER NOT NULL,
 approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(start_date <= end_date)
);
CREATE TABLE IF NOT EXISTS health_ai_events (
 id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL, model TEXT NOT NULL,
 outcome TEXT NOT NULL CHECK(outcome IN ('ok','error')), code TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_health_ai_events_time ON health_ai_events(created_at);

CREATE TABLE IF NOT EXISTS telegram_meal_receipts (
  chat_id TEXT NOT NULL, message_id INTEGER NOT NULL,
  PRIMARY KEY(chat_id,message_id)
);
