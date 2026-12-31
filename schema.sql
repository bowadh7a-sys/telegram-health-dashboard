-- HEALTH Health Dashboard — Cloudflare D1 Schema
-- D1 is SQLite-compatible; AUTOINCREMENT is supported but removed where not strictly needed.
-- No PRAGMA statements — D1 manages its own journaling.
-- schema version 1

CREATE TABLE IF NOT EXISTS meals (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    date        TEXT    NOT NULL,
    time        TEXT    NOT NULL,
    description TEXT,
    calories    REAL,
    protein_g   REAL,
    carbs_g     REAL,
    fat_g       REAL,
    raw_input   TEXT,
    confidence  TEXT    NOT NULL DEFAULT 'unknown'
);

CREATE TABLE IF NOT EXISTS inbody (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    date                TEXT    NOT NULL UNIQUE,
    weight_kg           REAL,
    smm_kg              REAL,
    fat_mass_kg         REAL,
    fat_pct             REAL,
    bmi                 REAL,
    visceral_fat_level  INTEGER,
    bmr_kcal            INTEGER,
    inbody_score        INTEGER,
    tbw_l               REAL
);

CREATE TABLE IF NOT EXISTS garmin_daily (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    date              TEXT    NOT NULL UNIQUE,
    steps             INTEGER,
    active_calories   INTEGER,
    total_calories    INTEGER,
    sleep_score       INTEGER,
    sleep_hours       REAL,
    hrv               INTEGER,
    resting_hr        INTEGER,
    stress_avg        INTEGER,
    body_battery_end  INTEGER,
    source            TEXT
);

CREATE TABLE IF NOT EXISTS supplements (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    date  TEXT    NOT NULL,
    name  TEXT    NOT NULL,
    taken INTEGER DEFAULT 0,
    UNIQUE(date, name)
);

CREATE TABLE IF NOT EXISTS lab_results (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    date        TEXT    NOT NULL,
    test_name   TEXT    NOT NULL,
    value       REAL,
    value_text  TEXT,
    unit        TEXT,
    ref_low     REAL,
    ref_high    REAL,
    ref_text    TEXT,
    status      TEXT,
    category    TEXT,
    source      TEXT,
    UNIQUE(date, test_name)
);

CREATE TABLE IF NOT EXISTS medical_reports (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    date        TEXT    NOT NULL,
    report_type TEXT    NOT NULL,
    title       TEXT,
    raw_text    TEXT,
    file_path   TEXT,
    source      TEXT,
    created_at  TEXT    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activities (
    id           INTEGER PRIMARY KEY,
    date         TEXT    NOT NULL,
    name         TEXT,
    type         TEXT,
    duration_min REAL,
    calories     REAL,
    avg_hr       REAL,
    max_hr       REAL,
    source TEXT NOT NULL DEFAULT 'Unknown',
    start_time TEXT,
    active_calories REAL,
    distance_km REAL,
    screenshot_key TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS activities_screenshot_key ON activities(screenshot_key);

-- Manual workout split tags (Push/Pull/Legs/Arms/Cardio ...). Day-level and
-- decoupled from Garmin so tagging works even before an activity has synced.
CREATE TABLE IF NOT EXISTS workout_tags (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    date       TEXT NOT NULL,
    split      TEXT NOT NULL,
    note       TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(date, split)
);

CREATE TABLE IF NOT EXISTS daily_snapshots (
    date       TEXT PRIMARY KEY,
    data       TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Product library: learned nutrition-label items, macros stored PER BASE SERVING
-- so consumed portions can be scaled (e.g. base 250ml -> drank 200ml -> x0.8).
CREATE TABLE IF NOT EXISTS products (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name_key     TEXT    NOT NULL UNIQUE,
    display_name TEXT,
    base_qty     REAL,
    base_unit    TEXT,
    calories     REAL,
    protein_g    REAL,
    carbs_g      REAL,
    fat_g        REAL,
    package_qty  REAL,
    aliases      TEXT,
    updated_at   TEXT    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS day_modes (
    date       TEXT PRIMARY KEY,
    mode       TEXT NOT NULL CHECK(mode IN ('food_off')),
    note       TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Cheat meals are deviation markers only. They intentionally carry no macros
-- and do not affect meal totals or calorie/protein adherence.
CREATE TABLE IF NOT EXISTS cheat_meals (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    date       TEXT NOT NULL,
    time       TEXT NOT NULL,
    note       TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cheat_meals_date ON cheat_meals(date);

CREATE TABLE IF NOT EXISTS vacation_periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  CHECK(start_date <= end_date),
  UNIQUE(start_date, end_date)
);

CREATE TABLE IF NOT EXISTS health_chat_turns (
  chat_id TEXT NOT NULL,
  message_id INTEGER NOT NULL,
  user_text TEXT NOT NULL,
  assistant_text TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (chat_id, message_id)
);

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
