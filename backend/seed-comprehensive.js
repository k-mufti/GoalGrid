import db from './database.js';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';

console.log('🌱 Seeding comprehensive test data...');

// Clear existing data
db.exec('DELETE FROM points_ledger');
db.exec('DELETE FROM task_instances');
db.exec('DELETE FROM task_templates');
db.exec('DELETE FROM goals');
db.exec('DELETE FROM rewards');

const today = new Date();
const formatDate = (d) => d.toISOString().split('T')[0];

// Helper to get random date in range
const randomDate = (start, end) => {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
  return formatDate(d);
};

// Generate dates for last 4 months
const dates = [];
for (let i = 120; i >= 0; i--) {
  const d = new Date(today);
  d.setDate(d.getDate() - i);
  dates.push(formatDate(d));
}

// ─────────────────────────────────────────────────────────────────────────────
// GOALS - 18 goals covering all types and edge cases
// ─────────────────────────────────────────────────────────────────────────────

const goals = [];

// 1. Weight Loss (Milestone with weekly metric)
const g1 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period, target_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Weight Loss', 'long-term', 'milestone', '#10b981', 'Get to healthy weight', 'Weight', 'lbs', 165, 'weekly', formatDate(new Date(today.getFullYear(), today.getMonth() + 3, 15)));
goals.push({ id: g1.lastInsertRowid, name: 'Weight Loss', color: '#10b981', type: 'milestone' });

// 2. Daily Quran Reading (Habit with weekly frequency)
const g2 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Quran Reading', 'forever', 'habit', '#8b5cf6', 'Read Quran daily', 'Days Read', 'days', 7, 'weekly');
goals.push({ id: g2.lastInsertRowid, name: 'Quran', color: '#8b5cf6', type: 'habit' });

// 3. UIC Computer Science (Project - no metric, many tasks)
const g3 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, target_date) VALUES (?, ?, ?, ?, ?, ?)'
).run('UIC CS Degree', 'long-term', 'project', '#3b82f6', 'Complete semester with good grades', formatDate(new Date(today.getFullYear(), 4, 15)));
goals.push({ id: g3.lastInsertRowid, name: 'UIC', color: '#3b82f6', type: 'project' });

// 4. Fitness/Workouts (Habit - weekly target)
const g4 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Fitness Routine', 'forever', 'habit', '#ef4444', 'Stay consistent with workouts', 'Workouts', 'sessions', 4, 'weekly');
goals.push({ id: g4.lastInsertRowid, name: 'Fitness', color: '#ef4444', type: 'habit' });

// 5. Savings Goal (Milestone - financial target)
const g5 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period, target_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Emergency Fund', 'long-term', 'milestone', '#f59e0b', 'Save 6 months expenses', 'Savings', '$', 15000, 'none', formatDate(new Date(today.getFullYear() + 1, 0, 1)));
goals.push({ id: g5.lastInsertRowid, name: 'Savings', color: '#f59e0b', type: 'milestone' });

// 6. Portfolio Website (Project with deadline)
const g6 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, target_date) VALUES (?, ?, ?, ?, ?, ?)'
).run('Build Portfolio', 'short-term', 'project', '#ec4899', 'Complete and deploy personal website', formatDate(new Date(today.getFullYear(), today.getMonth() + 1, 30)));
goals.push({ id: g6.lastInsertRowid, name: 'Portfolio', color: '#ec4899', type: 'project' });

// 7. Reading Challenge (Habit - yearly)
const g7 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Read 50 Books', 'long-term', 'habit', '#06b6d4', 'Reading challenge for the year', 'Books', 'books', 50, 'none');
goals.push({ id: g7.lastInsertRowid, name: 'Reading', color: '#06b6d4', type: 'habit' });

// 8. Learning Spanish (Milestone with periodic assessment)
const g8 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Learn Spanish', 'long-term', 'milestone', '#84cc16', 'Reach conversational fluency', 'Lessons', 'lessons', 100, 'weekly');
goals.push({ id: g8.lastInsertRowid, name: 'Spanish', color: '#84cc16', type: 'milestone' });

// 9. Home Organization (Project)
const g9 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes) VALUES (?, ?, ?, ?, ?)'
).run('Organize Home', 'short-term', 'project', '#6366f1', 'Declutter and organize every room');
goals.push({ id: g9.lastInsertRowid, name: 'Home Org', color: '#6366f1', type: 'project' });

// 10. Prayer Times (Habit - daily consistency)
const g10 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Daily Prayers', 'forever', 'habit', '#14b8a6', 'Pray all 5 salawat on time', 'Prayers', 'prayers', 5, 'daily');
goals.push({ id: g10.lastInsertRowid, name: 'Prayers', color: '#14b8a6', type: 'habit' });

// 11. Side Business (Project with milestones)
const g11 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, target_date) VALUES (?, ?, ?, ?, ?, ?)'
).run('Launch Side Business', 'long-term', 'project', '#f97316', 'Start freelance consulting', formatDate(new Date(today.getFullYear(), today.getMonth() + 6, 1)));
goals.push({ id: g11.lastInsertRowid, name: 'Business', color: '#f97316', type: 'project' });

// 12. Running (Milestone - race prep)
const g12 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period, target_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Half Marathon', 'long-term', 'milestone', '#dc2626', 'Train for and complete half marathon', 'Miles Run', 'miles', 500, 'weekly', formatDate(new Date(today.getFullYear(), 9, 15)));
goals.push({ id: g12.lastInsertRowid, name: 'Running', color: '#dc2626', type: 'milestone' });

// 13. Code Practice (Habit)
const g13 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('LeetCode Practice', 'forever', 'habit', '#64748b', 'Solve coding problems regularly', 'Problems', 'problems', 5, 'weekly');
goals.push({ id: g13.lastInsertRowid, name: 'LeetCode', color: '#64748b', type: 'habit' });

// 14. Photography (Project - portfolio building)
const g14 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes) VALUES (?, ?, ?, ?, ?)'
).run('Photography Portfolio', 'long-term', 'project', '#d946ef', 'Build photography portfolio');
goals.push({ id: g14.lastInsertRowid, name: 'Photo', color: '#d946ef', type: 'project' });

// 15. Meditation (Habit - daily)
const g15 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Daily Meditation', 'forever', 'habit', '#8b5cf6', 'Meditate every morning', 'Sessions', 'sessions', 1, 'daily');
goals.push({ id: g15.lastInsertRowid, name: 'Meditation', color: '#8b5cf6', type: 'habit' });

// 16. Water Intake (Milestone - daily target)
const g16 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Hydration Goal', 'forever', 'milestone', '#0ea5e9', 'Drink enough water daily', 'Water', 'oz', 64, 'daily');
goals.push({ id: g16.lastInsertRowid, name: 'Hydration', color: '#0ea5e9', type: 'milestone' });

// 17. Cooking Skills (Project with learning tasks)
const g17 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes) VALUES (?, ?, ?, ?, ?)'
).run('Learn to Cook', 'long-term', 'project', '#f59e0b', 'Master 30 new recipes');
goals.push({ id: g17.lastInsertRowid, name: 'Cooking', color: '#f59e0b', type: 'project' });

// 18. Networking (Habit - weekly outreach)
const g18 = db.prepare(
  'INSERT INTO goals (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
).run('Professional Network', 'forever', 'habit', '#0d9488', 'Stay connected with contacts', 'Connections', 'people', 3, 'weekly');
goals.push({ id: g18.lastInsertRowid, name: 'Network', color: '#0d9488', type: 'habit' });

console.log(`✅ Created ${goals.length} goals`);

// ─────────────────────────────────────────────────────────────────────────────
// TASK TEMPLATES - Variety of task types with tags
// ─────────────────────────────────────────────────────────────────────────────

const templates = [];

// Goal 1: Weight Loss
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[0].id, 'Weigh In', 1, 'monday', 1, 'tracker', 'daily', 1, 'tracking,weight'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[0].id, 'Log Calories', 1, 'daily', 50, 'tracker', 'daily', 0, 'nutrition,calories'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[0].id, 'Meal Prep', 1, 'sunday', 15, 'todo', 'daily', 'prep,food'));

// Goal 2: Quran
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[1].id, 'Read Quran', 1, 'daily', 10, 'todo', 'daily', 'reading,daily'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[1].id, 'Memorize Surah', 1, 'daily', 15, 'todo', 'optional', 'memorization,hifz'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[1].id, 'Quran Study Block', '20:00', '21:00', 1, 'tuesday,thursday', 'time-block', 'daily', 'study,evening'));

// Goal 3: UIC CS
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'CS 301 Lecture', '09:00', '10:15', 1, 'monday,wednesday,friday', 'time-block', 'daily', 'CS301,class'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'CS 362 Lab', '13:00', '15:00', 1, 'tuesday,thursday', 'time-block', 'daily', 'CS362,lab'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'Office Hours', '15:30', '17:00', 1, 'wednesday', 'time-block', 'optional', 'help,office'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'CS 301 HW', 0, '', 25, 'todo', 'optional', 'CS301,homework'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'CS 362 Project', 0, '', 50, 'todo', 'optional', 'CS362,project'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, default_duration, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[2].id, 'Study Session', 0, 90, 'time-block', 'flexible', 'study,flexible'));

// Goal 4: Fitness
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[3].id, 'Morning Workout', '06:00', '07:00', 1, 'monday,wednesday,friday', 'time-block', 'daily', 'strength,gym'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, default_duration, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[3].id, 'Cardio', 30, 0, 'time-block', 'flexible', 'cardio,run'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[3].id, 'Log Workout', 1, 'daily', 1, 'tracker', 'daily', 1, 'tracking,workout'));

// Goal 5: Savings
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[4].id, 'Transfer to Savings', 1, 'friday', 100, 'tracker', 'daily', 1, 'money,finance'));

// Goal 6: Portfolio
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[5].id, 'Design Wireframes', 30, 0, 'todo', 'optional', 'design,ui'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[5].id, 'Set up React', 20, 0, 'todo', 'optional', 'code,setup'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[5].id, 'Build Homepage', 40, 0, 'todo', 'optional', 'code,dev'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[5].id, 'Add Projects', 35, 0, 'todo', 'optional', 'code,content'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[5].id, 'Deploy Site', 50, 0, 'todo', 'optional', 'deploy,launch'));

// Goal 7: Reading
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[6].id, 'Read 30 mins', 1, 'daily', 10, 'todo', 'daily', 'reading,books'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[6].id, 'Finish Book', 50, 1, 'sunday', 'todo', 'optional', 'reading,milestone'));

// Goal 8: Spanish
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[7].id, 'Duolingo Lesson', '08:00', '08:30', 1, 'daily', 'time-block', 'daily', 'app,study'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[7].id, 'Spanish Homework', 1, 'tuesday,thursday', 20, 'todo', 'daily', 'homework,class'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[7].id, 'Practice Conversation', 1, 'saturday', 30, 'todo', 'optional', 'speaking,practice'));

// Goal 9: Home Organization
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[8].id, 'Declutter Kitchen', 40, 0, 'todo', 'optional', 'kitchen,room'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[8].id, 'Organize Bedroom', 40, 0, 'todo', 'optional', 'bedroom,room'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[8].id, 'Clean Garage', 60, 0, 'todo', 'optional', 'garage,storage'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[8].id, 'Tidy Up', 15, 1, 'daily', 'todo', 'daily', 'daily,clean'));

// Goal 10: Prayers
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[9].id, 'Fajr', 1, 'daily', 5, 'todo', 'daily', 'fajr,morning'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[9].id, 'Dhuhr', 1, 'daily', 5, 'todo', 'daily', 'dhuhr,noon'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[9].id, 'Asr', 1, 'daily', 5, 'todo', 'daily', 'asr,afternoon'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[9].id, 'Maghrib', 1, 'daily', 5, 'todo', 'daily', 'maghrib,evening'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[9].id, 'Isha', 1, 'daily', 5, 'todo', 'daily', 'isha,night'));

// Goal 11: Side Business
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[10].id, 'Create Business Plan', 50, 0, 'todo', 'optional', 'planning,startup'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[10].id, 'Register LLC', 40, 0, 'todo', 'optional', 'legal,setup'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[10].id, 'Build Website', 60, 0, 'todo', 'optional', 'website,dev'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, points, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(goals[10].id, 'Client Outreach', 30, 1, 'monday,wednesday,friday', 'todo', 'daily', 'sales,marketing'));

// Goal 12: Half Marathon
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[11].id, 'Morning Run', '05:30', '06:30', 1, 'tuesday,thursday,saturday', 'time-block', 'daily', 'run,training'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[11].id, 'Log Miles', 1, 'daily', 3, 'tracker', 'daily', 1, 'tracking,run'));

// Goal 13: LeetCode
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[12].id, 'Solve Easy Problem', 15, 0, 'todo', 'optional', 'easy,practice'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[12].id, 'Solve Medium Problem', 30, 0, 'todo', 'optional', 'medium,practice'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[12].id, 'Solve Hard Problem', 50, 0, 'todo', 'optional', 'hard,practice'));

// Goal 14: Photography
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[13].id, 'Photo Shoot', 40, 0, 'todo', 'optional', 'shoot,camera'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[13].id, 'Edit Photos', 30, 0, 'todo', 'optional', 'edit,lightroom'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[13].id, 'Update Portfolio', 35, 0, 'todo', 'optional', 'website,update'));

// Goal 15: Meditation
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, start_time, end_time, is_repeating, repeat_days, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[14].id, 'Morning Meditation', '05:30', '06:00', 1, 'daily', 'time-block', 'daily', 'mindfulness,morning'));

// Goal 16: Hydration
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, is_repeating, repeat_days, contributes_value, task_type, visibility, feeds_goal_metric, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(goals[15].id, 'Log Water', 1, 'daily', 8, 'tracker', 'daily', 1, 'water,health'));

// Goal 17: Cooking
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[16].id, 'Try New Recipe', 25, 0, 'todo', 'optional', 'recipe,cook'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[16].id, 'Watch Cooking Tutorial', 15, 0, 'todo', 'optional', 'learn,video'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[16].id, 'Meal Plan', 20, 0, 'todo', 'optional', 'plan,prep'));

// Goal 18: Networking
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[17].id, 'LinkedIn Post', 20, 0, 'todo', 'optional', 'social,content'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[17].id, 'Message Contact', 15, 0, 'todo', 'optional', 'outreach,network'));
templates.push(db.prepare('INSERT INTO task_templates (goal_id, title, points, is_repeating, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?)').run(goals[17].id, 'Attend Event', 40, 0, 'todo', 'optional', 'event,meetup'));

console.log(`✅ Created ${templates.length} task templates`);

// ─────────────────────────────────────────────────────────────────────────────
// REWARDS
// ─────────────────────────────────────────────────────────────────────────────
const rewards = [
  { name: 'Watch Movie', cost: 20, type: 'reusable' },
  { name: 'Order Dessert', cost: 50, type: 'reusable' },
  { name: 'Buy Coffee', cost: 30, type: 'reusable' },
  { name: 'New Book', cost: 100, type: 'reusable' },
  { name: 'Massage/Spa', cost: 300, type: 'one-time' },
  { name: 'New Game', cost: 500, type: 'one-time' },
  { name: 'Weekend Trip', cost: 2000, type: 'one-time' },
  { name: 'New Phone', cost: 5000, type: 'one-time' },
];

rewards.forEach(r => {
  db.prepare('INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)').run(r.name, r.cost, r.type);
});

console.log(`✅ Created ${rewards.length} rewards`);

// ─────────────────────────────────────────────────────────────────────────────
// HISTORICAL TASK INSTANCES (4 months back)
// ─────────────────────────────────────────────────────────────────────────────

console.log('📅 Generating historical task instances (4 months)...');

// Get all templates with their info
const allTemplates = db.prepare('SELECT * FROM task_templates').all();
let instanceCount = 0;
let pointsEarned = 0;

for (const date of dates) {
  const d = new Date(date + 'T00:00:00');
  const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
  
  for (const tpl of allTemplates) {
    // Check if this template should generate for this date
    if (!tpl.is_repeating) continue;
    
    const repeatDays = tpl.repeat_days ? tpl.repeat_days.split(',').map(d => d.trim().toLowerCase()) : [];
    const shouldGenerate = repeatDays.length === 0 || repeatDays.includes('daily') || repeatDays.includes(dayOfWeek);
    
    if (!shouldGenerate) continue;
    
    // Randomly skip some days (20% chance) to create realistic gaps
    if (Math.random() < 0.2) continue;
    
    // Determine status (70% completed historically, 30% pending/skipped)
    let status = 'pending';
    if (date !== formatDate(today)) {
      const rand = Math.random();
      if (rand < 0.7) status = 'completed';
      else if (rand < 0.85) status = 'skipped';
    }
    
    // For trackers, set a realistic value
    let contributesValue = null;
    if (tpl.task_type === 'tracker' && status === 'completed') {
      const step = tpl.contributes_value || 1;
      // Sometimes do multiple increments
      contributesValue = Math.random() < 0.3 ? step * 2 : step;
    }
    
    const result = db.prepare(
      'INSERT INTO task_instances (template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, status, task_type, visibility, default_duration, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      tpl.id, tpl.goal_id, tpl.title, date, tpl.start_time, tpl.end_time, 
      tpl.points, contributesValue, status, tpl.task_type, tpl.visibility || 'daily',
      tpl.default_duration, tpl.tags || ''
    );
    
    instanceCount++;
    
    // Add points for completed tasks
    if (status === 'completed' && tpl.points > 0) {
      db.prepare('INSERT INTO points_ledger (amount, reason, task_instance_id) VALUES (?, ?, ?)')
        .run(tpl.points, `Completed: ${tpl.title}`, result.lastInsertRowid);
      pointsEarned += tpl.points;
    }
  }
}

console.log(`✅ Created ${instanceCount} task instances`);
console.log(`✅ Generated ${pointsEarned} points in ledger`);

// ─────────────────────────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────────────────────────
console.log('');
console.log('🎉 COMPREHENSIVE TEST DATA SEEDED!');
console.log('');
console.log('📊 Summary:');
console.log(`   • ${goals.length} goals (Milestone, Habit, Project types)`);
console.log(`   • ${templates.length} task templates`);
console.log(`   • ${instanceCount} task instances (4 months of history)`);
console.log(`   • ${rewards.length} rewards`);
console.log(`   • ${pointsEarned} total points earned`);
console.log('');
console.log('🎯 Goal Types:');
goals.forEach(g => console.log(`   • ${g.name} (${g.type})`));
console.log('');
console.log('🏷️  Tags used: tracking, weight, nutrition, calories, prep, food, reading,');
console.log('    daily, memorization, hifz, study, evening, CS301, class, CS362, lab,');
console.log('    homework, project, flexible, strength, gym, cardio, run, money,');
console.log('    finance, design, ui, code, setup, dev, deploy, launch, books,');
console.log('    app, kitchen, bedroom, garage, clean, fajr, dhuhr, asr, maghrib,');
console.log('    isha, planning, startup, legal, sales, marketing, easy, medium,');
console.log('    hard, shoot, camera, edit, lightroom, mindfulness, water, health,');
console.log('    recipe, cook, learn, social, content, outreach, event, meetup');
