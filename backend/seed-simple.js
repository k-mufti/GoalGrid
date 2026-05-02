import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname } from 'path';

const DB_PATH = './data/goalgrid.db';

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

console.log('🌱 Simple seed script...');

// Clear existing data
db.exec('DELETE FROM points_ledger');
db.exec('DELETE FROM task_instances');
db.exec('DELETE FROM task_templates');
db.exec('DELETE FROM goals');
db.exec('DELETE FROM rewards');

// Create basic schema if needed
db.exec(`
  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('long-term', 'short-term', 'forever')),
    goal_type TEXT NOT NULL DEFAULT 'habit',
    color TEXT NOT NULL DEFAULT '#007bff',
    target_date TEXT,
    urgency TEXT CHECK(urgency IN ('today', 'this-week', 'asap', NULL)),
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    metric_name TEXT,
    metric_unit TEXT,
    metric_target REAL,
    metric_period TEXT CHECK(metric_period IN ('daily', 'weekly', 'none', NULL))
  );
`);

// Add some test goals
const goals = [
  { name: 'Weight Loss', goal_type: 'milestone', color: '#10b981', metric_name: 'Weight', metric_unit: 'lbs', metric_target: 165, metric_period: 'weekly' },
  { name: 'Quran Reading', goal_type: 'habit', color: '#8b5cf6', metric_name: 'Days Read', metric_unit: 'days', metric_target: 7, metric_period: 'weekly' },
  { name: 'UIC CS', goal_type: 'project', color: '#3b82f6' },
  { name: 'Fitness', goal_type: 'habit', color: '#ef4444', metric_name: 'Workouts', metric_unit: 'sessions', metric_target: 4, metric_period: 'weekly' },
  { name: 'Portfolio', goal_type: 'project', color: '#ec4899' }
];

const goalIds = [];
for (const goal of goals) {
  const result = db.prepare(`
    INSERT INTO goals (name, type, goal_type, color, metric_name, metric_unit, metric_target, metric_period) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(goal.name, 'forever', goal.goal_type, goal.color, goal.metric_name || null, goal.metric_unit || null, goal.metric_target || null, goal.metric_period || null);
  goalIds.push(result.lastInsertRowid);
}

console.log(`✅ Created ${goalIds.length} goals`);

// Add some task templates
const templates = [
  { goal_id: goalIds[0], title: 'Weigh In', task_type: 'tracker', contributes_value: 1, feeds_goal_metric: 1, tags: 'tracking,weight' },
  { goal_id: goalIds[0], title: 'Log Calories', task_type: 'tracker', contributes_value: 50, feeds_goal_metric: 0, tags: 'nutrition,calories' },
  { goal_id: goalIds[1], title: 'Read Quran', task_type: 'todo', points: 10, tags: 'reading,daily' },
  { goal_id: goalIds[2], title: 'CS 301 Lecture', task_type: 'time-block', start_time: '09:00', end_time: '10:15', tags: 'CS301,class' },
  { goal_id: goalIds[3], title: 'Morning Workout', task_type: 'time-block', start_time: '06:00', end_time: '07:00', tags: 'strength,gym' },
  { goal_id: goalIds[4], title: 'Design Wireframes', task_type: 'todo', points: 30, tags: 'design,ui' }
];

// Create task_templates table if needed
db.exec(`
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
`);

// Add missing columns if they don't exist
try { db.exec('ALTER TABLE task_templates ADD COLUMN contributes_value REAL'); } catch(e) {}
try { db.exec('ALTER TABLE task_templates ADD COLUMN task_type TEXT NOT NULL DEFAULT "todo"'); } catch(e) {}
try { db.exec('ALTER TABLE task_templates ADD COLUMN visibility TEXT NOT NULL DEFAULT "daily"'); } catch(e) {}
try { db.exec('ALTER TABLE task_templates ADD COLUMN default_duration INTEGER'); } catch(e) {}
try { db.exec('ALTER TABLE task_templates ADD COLUMN feeds_goal_metric INTEGER NOT NULL DEFAULT 0'); } catch(e) {}
try { db.exec('ALTER TABLE task_templates ADD COLUMN tags TEXT DEFAULT ""'); } catch(e) {}

for (const tpl of templates) {
  db.prepare(`
    INSERT INTO task_templates (goal_id, title, task_type, points, start_time, end_time, contributes_value, feeds_goal_metric, tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(tpl.goal_id, tpl.title, tpl.task_type, tpl.points || 10, tpl.start_time || null, tpl.end_time || null, tpl.contributes_value || null, tpl.feeds_goal_metric || 0, tpl.tags || '');
}

console.log(`✅ Created ${templates.length} task templates`);

// Add today's instances
const today = new Date().toISOString().split('T')[0];
db.exec(`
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
`);

// Add missing columns if they don't exist
try { db.exec('ALTER TABLE task_instances ADD COLUMN contributes_value REAL'); } catch(e) {}
try { db.exec('ALTER TABLE task_instances ADD COLUMN task_type TEXT NOT NULL DEFAULT "todo"'); } catch(e) {}
try { db.exec('ALTER TABLE task_instances ADD COLUMN visibility TEXT NOT NULL DEFAULT "daily"'); } catch(e) {}
try { db.exec('ALTER TABLE task_instances ADD COLUMN default_duration INTEGER'); } catch(e) {}
try { db.exec('ALTER TABLE task_instances ADD COLUMN tags TEXT DEFAULT ""'); } catch(e) {}

let instanceCount = 0;
for (const tpl of templates) {
  if (tpl.task_type === 'time-block' || Math.random() < 0.7) {
    const cv = tpl.task_type === 'tracker' ? 0 : (tpl.contributes_value || null);
    db.prepare(`
      INSERT INTO task_instances (template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, task_type, visibility, default_duration, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(null, tpl.goal_id, tpl.title, today, tpl.start_time, tpl.end_time, tpl.points || 10, cv, tpl.task_type, 'daily', tpl.contributes_value || null, tpl.tags || '');
    instanceCount++;
  }
}

console.log(`✅ Created ${instanceCount} task instances for today`);

// Add rewards
db.exec(`
  CREATE TABLE IF NOT EXISTS rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    cost INTEGER NOT NULL,
    type TEXT NOT NULL DEFAULT 'reusable' CHECK(type IN ('reusable', 'one-time')),
    redeemed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const rewards = [
  { name: 'Watch Movie', cost: 20, type: 'reusable' },
  { name: 'Order Dessert', cost: 50, type: 'reusable' },
  { name: 'New Book', cost: 100, type: 'reusable' }
];

for (const reward of rewards) {
  db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run(reward.name, reward.cost, reward.type);
}

console.log(`✅ Created ${rewards.length} rewards`);

console.log('');
console.log('🎉 Test data seeded successfully!');
console.log('');
console.log('📊 Summary:');
console.log(`   • ${goals.length} goals`);
console.log(`   • ${templates.length} task templates`);
console.log(`   • ${instanceCount} task instances`);
console.log(`   • ${rewards.length} rewards`);
console.log('');
console.log('🎯 Created goals:');
goals.forEach((g, i) => console.log(`   ${i+1}. ${g.name} (${g.goal_type})`));

db.close();
