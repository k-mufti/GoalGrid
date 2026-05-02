import db from './database.js';

console.log('🌱 Seeding test data...');

// Clear existing data
db.exec('DELETE FROM points_ledger');
db.exec('DELETE FROM task_instances');
db.exec('DELETE FROM task_templates');
db.exec('DELETE FROM goals');
db.exec('DELETE FROM rewards');

const today = new Date().toISOString().split('T')[0];

// ─── Goal 1: Diet (Milestone) ───
const dietGoal = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Diet', 'long-term', 'milestone', '#10b981', 'Lose weight for health', 'Weight', 'lbs', 160, 'weekly');

// Track Weight (feeds goal metric)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(dietGoal.lastInsertRowid, 'Track Weight', 0, 1, 'monday', 1, 'tracker', 'daily', 1, '');

// Track Calories (standalone tracker)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(dietGoal.lastInsertRowid, 'Log Calories', 0, 1, 'daily', 100, 'tracker', 'daily', 0, '');

// Meal prep (to-do)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
).run(dietGoal.lastInsertRowid, 'Meal Prep', 15, 1, 'sunday', 'todo', 'daily', 'weekly-prep');

// ─── Goal 2: UIC (Project) ───
const uicGoal = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes) VALUES (?, ?, ?, ?, ?)'
).run('UIC', 'short-term', 'project', '#3b82f6', 'Spring 2026 semester');

// Class time blocks
db.prepare(
  'INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'CS 423', '09:30', '10:45', 1, 'tuesday,thursday', 'time-block', 'daily', 'CS423');

db.prepare(
  'INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'CS 440', '14:00', '15:15', 1, 'monday,wednesday,friday', 'time-block', 'daily', 'CS440');

// Homework tasks (optional to-dos with tags)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'Finish HW3', 20, 0, 'todo', 'optional', 'CS423,homework');

db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'Project Milestone 2', 30, 0, 'todo', 'optional', 'CS440,project');

// Study blocks (flexible time blocks)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, is_repeating, task_type, visibility, default_duration, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'Study CS 423', 0, 'time-block', 'flexible', 90, 'CS423,study');

db.prepare(
  'INSERT INTO task_templates (goal_id, title, is_repeating, task_type, visibility, default_duration, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
).run(uicGoal.lastInsertRowid, 'Study CS 440', 0, 'time-block', 'flexible', 60, 'CS440,study');

// ─── Goal 3: Quran (Habit) ───
const quranGoal = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Quran', 'forever', 'habit', '#8b5cf6', 'Daily Quran reading habit', 'Days', 'days', 5, 'weekly');

// Daily reading to-dos
db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
).run(quranGoal.lastInsertRowid, 'Read Quran', 10, 1, 'daily', 'todo', 'daily', 'daily-reading');

db.prepare(
  'INSERT INTO task_templates (goal_id, title, points, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
).run(quranGoal.lastInsertRowid, 'Memorize Quran', 15, 1, 'daily', 'todo', 'optional', 'memorization');

// ─── Goal 4: Fitness (Habit with weekly target) ───
const fitnessGoal = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Fitness', 'forever', 'habit', '#ef4444', 'Stay active and healthy', 'Workouts', 'sessions', 4, 'weekly');

// Workout time blocks
db.prepare(
  'INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(fitnessGoal.lastInsertRowid, 'Morning Workout', '06:00', '07:00', 1, 'monday,wednesday,friday', 'time-block', 'daily', 'strength');

db.prepare(
  'INSERT INTO task_templates (goal_id, title, is_repeating, task_type, visibility, default_duration, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
).run(fitnessGoal.lastInsertRowid, 'Cardio Session', 0, 'time-block', 'flexible', 45, 'cardio');

// Track steps (tracker)
db.prepare(
  'INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run(fitnessGoal.lastInsertRowid, 'Log Steps', 1, 'daily', 1000, 'tracker', 'daily', 0, 'tracking');

// ─── Goal 5: Portfolio Website (Project with task checklist) ───
const portfolioGoal = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, target_date, notes) VALUES (?, ?, ?, ?, ?, ?)'
).run('Portfolio Website', 'short-term', 'project', '#f59e0b', '2026-04-30', 'Build and deploy personal portfolio');

// Project tasks (optional to-dos - checklist items)
const projectTasks = [
  'Design wireframes',
  'Set up React project',
  'Build homepage',
  'Add projects section',
  'Add contact form',
  'Deploy to Netlify',
  'Add analytics',
  'SEO optimization'
];

projectTasks.forEach(task => {
  db.prepare(
    'INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(portfolioGoal.lastInsertRowid, task, 25, 0, 'todo', 'optional', 'project-task');
});

// ─── Generate today's instances ───
console.log('📅 Generating today\'s task instances...');

const templates = db.prepare("SELECT * FROM task_templates WHERE visibility = 'daily' AND is_repeating = 1").all();
const dayOfWeek = new Date(today + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

for (const tpl of templates) {
  const repeatDays = tpl.repeat_days ? tpl.repeat_days.split(',').map(d => d.trim().toLowerCase()) : [];
  const shouldGenerate = repeatDays.length === 0 || repeatDays.includes('daily') || repeatDays.includes(dayOfWeek);
  
  if (shouldGenerate) {
    const instanceCV = tpl.task_type === 'tracker' ? 0 : (tpl.contributes_value || null);
    db.prepare(
      'INSERT INTO task_instances (template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, task_type, visibility, default_duration, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(tpl.id, tpl.goal_id, tpl.title, today, tpl.start_time, tpl.end_time, tpl.points, instanceCV, tpl.task_type || 'todo', tpl.visibility || 'daily', tpl.contributes_value || null, tpl.tags || '');
  }
}

// ─── Add some rewards ───
db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run('Watch Movie', 20, 'reusable');
db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run('Order Dessert', 50, 'reusable');
db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run('Buy New Game', 500, 'one-time');
db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run('Weekend Trip', 2000, 'one-time');

// ─── Simulate some completed tasks for points ───
const instances = db.prepare('SELECT * FROM task_instances WHERE scheduled_date = ? AND task_type = ?').all(today, 'todo');
if (instances.length > 0) {
  // Complete first 2 tasks
  for (let i = 0; i < Math.min(2, instances.length); i++) {
    const inst = instances[i];
    db.prepare("UPDATE task_instances SET status = 'completed' WHERE id = ?").run(inst.id);
    db.prepare('INSERT INTO points_ledger (amount, reason, task_instance_id) VALUES (?, ?, ?)').run(inst.points, `Completed: ${inst.title}`, inst.id);
  }
}

console.log('✅ Test data seeded successfully!');
console.log('');
console.log('📊 Summary:');
console.log(`   - 5 goals (Milestone, Habit, Project types)`);
console.log(`   - Multiple task templates (time blocks, to-dos, trackers)`);
console.log(`   - Task tags for organization`);
console.log(`   - Goal metrics (Weight, Days, Workouts)`);
console.log(`   - feeds_goal_metric trackers`);
console.log(`   - Today's instances generated`);
console.log(`   - 4 rewards added`);
console.log('');
