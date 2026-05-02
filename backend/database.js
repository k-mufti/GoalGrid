import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname } from 'path';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, 'data', 'goalgrid.db');

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('long-term', 'short-term', 'forever')),
    color TEXT NOT NULL DEFAULT '#007bff',
    target_date TEXT,
    urgency TEXT CHECK(urgency IN ('today', 'this-week', 'asap', NULL)),
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS task_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    points INTEGER NOT NULL DEFAULT 10,
    is_repeating INTEGER NOT NULL DEFAULT 0,
    repeat_days TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS task_instances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER,
    goal_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    scheduled_date TEXT NOT NULL,
    start_time TEXT,
    end_time TEXT,
    points INTEGER NOT NULL DEFAULT 10,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'completed', 'skipped')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (template_id) REFERENCES task_templates(id) ON DELETE SET NULL,
    FOREIGN KEY (goal_id) REFERENCES goals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    cost INTEGER NOT NULL,
    type TEXT NOT NULL DEFAULT 'reusable' CHECK(type IN ('reusable', 'one-time')),
    redeemed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS points_ledger (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    amount INTEGER NOT NULL,
    reason TEXT NOT NULL,
    task_instance_id INTEGER,
    reward_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (task_instance_id) REFERENCES task_instances(id) ON DELETE SET NULL,
    FOREIGN KEY (reward_id) REFERENCES rewards(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS task_template_inputs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    input_type TEXT NOT NULL CHECK(input_type IN ('number', 'short_text', 'long_text', 'select')),
    unit TEXT DEFAULT '',
    required INTEGER NOT NULL DEFAULT 0,
    feeds_goal_metric INTEGER NOT NULL DEFAULT 0,
    options_json TEXT DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (template_id) REFERENCES task_templates(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS task_instance_inputs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_instance_id INTEGER NOT NULL,
    template_input_id INTEGER,
    label TEXT NOT NULL,
    input_type TEXT NOT NULL CHECK(input_type IN ('number', 'short_text', 'long_text', 'select')),
    unit TEXT DEFAULT '',
    required INTEGER NOT NULL DEFAULT 0,
    feeds_goal_metric INTEGER NOT NULL DEFAULT 0,
    options_json TEXT DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    value_text TEXT,
    value_number REAL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (task_instance_id) REFERENCES task_instances(id) ON DELETE CASCADE,
    FOREIGN KEY (template_input_id) REFERENCES task_template_inputs(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS hourly_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL,
    hour INTEGER NOT NULL,
    text TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(log_date, hour)
  );

  CREATE TABLE IF NOT EXISTS cached_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#6366f1',
    sort_order INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS daily_metrics (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_date TEXT NOT NULL,
    metric_key TEXT NOT NULL,
    value_number REAL,
    value_bool INTEGER,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(log_date, metric_key)
  );

  CREATE TABLE IF NOT EXISTS prayer_times (
    log_date TEXT PRIMARY KEY,
    fajr TEXT, dhuhr TEXT, asr TEXT, maghrib TEXT, isha TEXT,
    fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_hourly_logs_date ON hourly_logs(log_date);
  CREATE INDEX IF NOT EXISTS idx_daily_metrics_date ON daily_metrics(log_date);
  CREATE INDEX IF NOT EXISTS idx_task_instances_date ON task_instances(scheduled_date);
  CREATE INDEX IF NOT EXISTS idx_task_instances_goal ON task_instances(goal_id);
  CREATE INDEX IF NOT EXISTS idx_task_templates_goal ON task_templates(goal_id);
  CREATE INDEX IF NOT EXISTS idx_task_template_inputs_template ON task_template_inputs(template_id);
  CREATE INDEX IF NOT EXISTS idx_task_instance_inputs_instance ON task_instance_inputs(task_instance_id);
`);

// Migrations
const migrations = [
  `ALTER TABLE goals ADD COLUMN is_measurable INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE goals ADD COLUMN target_value REAL`,
  `ALTER TABLE goals ADD COLUMN target_unit TEXT DEFAULT ''`,
  `ALTER TABLE goals ADD COLUMN measurable_period TEXT CHECK(measurable_period IN ('daily', 'weekly', NULL))`,
  // Goal ordering (drag & drop)
  `ALTER TABLE goals ADD COLUMN sort_order INTEGER`,
  `ALTER TABLE task_templates ADD COLUMN contributes_value REAL`,
  `ALTER TABLE task_instances ADD COLUMN contributes_value REAL`,
  // Task type system
  `ALTER TABLE task_templates ADD COLUMN task_type TEXT NOT NULL DEFAULT 'todo'`,
  `ALTER TABLE task_templates ADD COLUMN visibility TEXT NOT NULL DEFAULT 'daily'`,
  `ALTER TABLE task_templates ADD COLUMN default_duration INTEGER`,
  `ALTER TABLE task_instances ADD COLUMN task_type TEXT NOT NULL DEFAULT 'todo'`,
  `ALTER TABLE task_instances ADD COLUMN visibility TEXT NOT NULL DEFAULT 'daily'`,
  `ALTER TABLE task_instances ADD COLUMN default_duration INTEGER`,
  // New goal type system
  `ALTER TABLE goals ADD COLUMN goal_type TEXT NOT NULL DEFAULT 'habit'`,
  `ALTER TABLE goals ADD COLUMN metric_name TEXT`,
  `ALTER TABLE goals ADD COLUMN metric_unit TEXT`,
  `ALTER TABLE goals ADD COLUMN metric_target REAL`,
  `ALTER TABLE goals ADD COLUMN metric_period TEXT CHECK(metric_period IN ('daily', 'weekly', 'none', NULL))`,
  `ALTER TABLE goals ADD COLUMN is_health_hub INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE task_templates ADD COLUMN feeds_goal_metric INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE task_templates ADD COLUMN tags TEXT DEFAULT ''`,
  `ALTER TABLE task_instances ADD COLUMN tags TEXT DEFAULT ''`,
  `ALTER TABLE task_templates ADD COLUMN sort_order INTEGER`,
  `ALTER TABLE cached_tasks ADD COLUMN color TEXT NOT NULL DEFAULT '#6366f1'`,
];

for (const sql of migrations) {
  try { db.exec(sql); } catch (e) {
    // Column already exists — safe to ignore
  }
}

export default db;
