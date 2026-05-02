import db from './database.js';

console.log('🌱 Seeding edge-case + realistic demo data...');

// Clear existing data (respect FK order)
db.exec('DELETE FROM points_ledger');
db.exec('DELETE FROM task_instances');
db.exec('DELETE FROM task_templates');
db.exec('DELETE FROM rewards');
db.exec('DELETE FROM goals');

const pad2 = (n) => String(n).padStart(2, '0');
const formatDate = (d) => d.toISOString().split('T')[0];
const addDays = (d, days) => {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
};

// Deterministic-ish PRNG so reruns are stable
let SEED = 1337;
const rand = () => {
  SEED = (SEED * 48271) % 0x7fffffff;
  return SEED / 0x7fffffff;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const maybe = (p) => rand() < p;

const today = new Date();
const todayStr = formatDate(today);
const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const dow = (dateStr) => dayNames[new Date(dateStr + 'T00:00:00').getDay()];

const colors = [
  '#0ea5e9', '#10b981', '#84cc16', '#a855f7', '#6366f1', '#f59e0b', '#f97316', '#ef4444',
  '#14b8a6', '#64748b', '#ec4899', '#d946ef', '#22c55e', '#0284c7', '#7c3aed', '#fb7185',
];

const goalTypeSpecs = [
  // Milestones
  {
    name: 'Pay off credit card',
    type: 'short-term',
    goal_type: 'milestone',
    metric: { metric_name: 'Balance', metric_unit: '$', metric_target: 0, metric_period: 'none' },
    notes: 'Focus on principal payments; track weekly.',
  },
  {
    name: 'Half marathon prep',
    type: 'long-term',
    goal_type: 'milestone',
    metric: { metric_name: 'Miles', metric_unit: 'mi', metric_target: 250, metric_period: 'weekly' },
    notes: 'Build volume gradually. Some runs overlap with strength training.',
  },
  {
    name: 'Drink water',
    type: 'forever',
    goal_type: 'milestone',
    metric: { metric_name: 'Water', metric_unit: 'oz', metric_target: 64, metric_period: 'daily' },
    notes: 'Edge case: many tracker increments per day.',
  },
  // Habits
  {
    name: 'Read books',
    type: 'long-term',
    goal_type: 'habit',
    metric: { metric_name: 'Minutes', metric_unit: 'min', metric_target: 150, metric_period: 'weekly' },
    notes: 'Mix of scheduled and timeless tasks.',
  },
  {
    name: 'Practice Spanish',
    type: 'forever',
    goal_type: 'habit',
    metric: { metric_name: 'Lessons', metric_unit: 'lessons', metric_target: 5, metric_period: 'weekly' },
    notes: 'Short daily time-block + optional speaking practice.',
  },
  {
    name: 'Daily prayers',
    type: 'forever',
    goal_type: 'habit',
    metric: { metric_name: 'Prayers', metric_unit: 'count', metric_target: 5, metric_period: 'daily' },
    notes: 'Many small tasks per day; good for UI density.',
  },
  {
    name: 'Strength training',
    type: 'forever',
    goal_type: 'habit',
    metric: { metric_name: 'Workouts', metric_unit: 'sessions', metric_target: 4, metric_period: 'weekly' },
    notes: 'Overlaps + flexible blocks.',
  },
  // Projects
  {
    name: 'Portfolio website',
    type: 'short-term',
    goal_type: 'project',
    metric: null,
    notes: 'Edge case: many checklist items + tags.',
  },
  {
    name: 'Spring semester: CS courses',
    type: 'short-term',
    goal_type: 'project',
    metric: null,
    notes: 'Recurring lectures + labs + optional office hours.',
  },
  {
    name: 'Organize home',
    type: 'short-term',
    goal_type: 'project',
    metric: null,
    notes: 'Large, chunky tasks; some zero-point tasks.',
  },
];

// Add more variety automatically
const extraGoals = [
  { name: 'Learn to cook 20 recipes', goal_type: 'project', type: 'long-term', notes: 'Rotate between prep and cooking sessions.' },
  { name: 'Meditate', goal_type: 'habit', type: 'forever', notes: 'Very short daily block; good for streaks.' },
  { name: 'LeetCode practice', goal_type: 'habit', type: 'forever', notes: 'Optional tasks with varied points.' },
  { name: 'Build a small side business', goal_type: 'project', type: 'long-term', notes: 'Outreach + deep work blocks.' },
  { name: 'Save for a trip', goal_type: 'milestone', type: 'long-term', notes: 'Tracker with irregular deposits.' },
  { name: 'Sleep routine', goal_type: 'habit', type: 'forever', notes: 'Edge case: late-night time blocks.' },
  { name: 'Skincare', goal_type: 'habit', type: 'forever', notes: 'Tiny tasks, low points.' },
  { name: 'Photography portfolio', goal_type: 'project', type: 'long-term', notes: 'Occasional big creative sessions.' },
];

const insertedGoals = [];
const insertGoalStmt = db.prepare(
  `INSERT INTO goals
   (name, type, goal_type, color, notes, metric_name, metric_unit, metric_target, metric_period, target_date)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

const insertGoal = ({ name, type, goal_type, notes, metric, target_date }) => {
  const color = pick(colors);
  const row = insertGoalStmt.run(
    name,
    type,
    goal_type,
    color,
    notes || '',
    metric?.metric_name ?? null,
    metric?.metric_unit ?? null,
    metric?.metric_target ?? null,
    metric?.metric_period ?? null,
    target_date ?? null
  );
  insertedGoals.push({ id: row.lastInsertRowid, name, type, goal_type, color });
  return row.lastInsertRowid;
};

// Base goal set
for (const g of goalTypeSpecs) {
  const targetDate = maybe(0.5) ? formatDate(addDays(today, Math.floor(rand() * 240) + 30)) : null;
  insertGoal({ ...g, target_date: g.goal_type === 'project' || g.goal_type === 'milestone' ? targetDate : null });
}

// Extra + edge-case goals
for (const g of extraGoals) {
  let metric = null;
  if (g.goal_type !== 'project' && maybe(0.75)) {
    metric = {
      metric_name: pick(['Sessions', 'Minutes', 'Tasks', 'Checks']),
      metric_unit: pick(['sessions', 'min', 'tasks', 'checks']),
      metric_target: pick([1, 3, 5, 10, 30, 60, 120]),
      metric_period: pick(['daily', 'weekly', 'none']),
    };
  }
  insertGoal({
    name: g.name,
    type: g.type,
    goal_type: g.goal_type,
    notes: g.notes,
    metric,
    target_date: maybe(0.35) ? formatDate(addDays(today, Math.floor(rand() * 365) + 14)) : null,
  });
}

// A few UI torture-test goals (long names, weird spacing, etc.)
insertGoal({
  name: 'Extremely Long Goal Name — This is intentionally very long to test truncation, wrapping, and layout in goal cards',
  type: 'long-term',
  goal_type: 'project',
  notes: 'Also includes punctuation, em dashes, and a lot of words.',
  metric: null,
  target_date: formatDate(addDays(today, 180)),
});
insertGoal({
  name: '  Goal With Leading/Trailing Spaces  ',
  type: 'short-term',
  goal_type: 'habit',
  notes: 'Edge case: name has extra spaces.',
  metric: { metric_name: 'Checks', metric_unit: 'checks', metric_target: 3, metric_period: 'weekly' },
  target_date: null,
});

console.log(`✅ Created ${insertedGoals.length} goals`);

// ─────────────────────────────────────────────────────────────────────────────
// Templates
// ─────────────────────────────────────────────────────────────────────────────

const insertTpl = db.prepare(
  `INSERT INTO task_templates
   (goal_id, title, start_time, end_time, points, is_repeating, repeat_days, contributes_value, task_type, visibility, default_duration, feeds_goal_metric, tags)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

const tagsPool = [
  'study', 'health', 'finance', 'deep-work', 'admin', 'home', 'errands', 'creative', 'social',
  'reading', 'writing', 'code', 'gym', 'run', 'meal-prep', 'tracking', 'mindfulness',
  'CS301', 'CS362', 'CS423', 'CS440', 'homework', 'project', 'optional', 'flex',
];

const makeTags = (count, opts = {}) => {
  const tags = new Set();
  while (tags.size < count) tags.add(pick(tagsPool));
  let s = Array.from(tags).join(',');
  if (opts.weird) {
    // edge cases: extra spaces, duplicate separators
    s = ` ${s} , , ${pick(tagsPool)}  `;
  }
  return s;
};

const makeTime = (h, m) => `${pad2(h)}:${pad2(m)}`;

const createdTemplateIds = [];
let templateCount = 0;

const addTemplate = (goalId, data) => {
  const row = insertTpl.run(
    goalId,
    data.title,
    data.start_time ?? null,
    data.end_time ?? null,
    data.points ?? 10,
    data.is_repeating ? 1 : 0,
    data.repeat_days ?? '',
    data.contributes_value ?? null,
    data.task_type ?? 'todo',
    data.visibility ?? 'daily',
    data.default_duration ?? null,
    data.feeds_goal_metric ? 1 : 0,
    data.tags ?? ''
  );
  createdTemplateIds.push(row.lastInsertRowid);
  templateCount++;
  return row.lastInsertRowid;
};

// Per-goal handcrafted templates for realism + edge cases
for (const g of insertedGoals) {
  const gid = g.id;

  // Always add at least one daily timeless todo
  addTemplate(gid, {
    title: `Daily check-in: ${g.name}`.slice(0, 80),
    points: pick([0, 5, 10, 15]),
    is_repeating: true,
    repeat_days: 'daily',
    task_type: 'todo',
    visibility: 'daily',
    tags: makeTags(pick([1, 2, 3])),
  });

  // Add an optional backlog todo with high points
  addTemplate(gid, {
    title: `Backlog item — ${pick(['plan', 'research', 'organize', 'refactor', 'review'])}`,
    points: pick([25, 40, 60, 100, 250]),
    is_repeating: false,
    task_type: 'todo',
    visibility: 'optional',
    tags: makeTags(pick([2, 3, 4]), { weird: maybe(0.2) }),
  });

  // Trackers for measurable-ish goals and random others
  if (g.goal_type !== 'project' && maybe(0.8)) {
    addTemplate(gid, {
      title: pick(['Log progress', 'Tracker entry', 'Record metric', 'Measure + note']),
      points: pick([0, 0, 5]),
      is_repeating: true,
      repeat_days: pick(['daily', 'monday,wednesday,friday', 'tuesday,thursday', 'saturday,sunday']),
      task_type: 'tracker',
      visibility: 'daily',
      contributes_value: pick([1, 1, 2, 5, 8, 10, 16, 64, 1000]),
      feeds_goal_metric: maybe(0.6),
      tags: `tracking,${makeTags(1)}`,
    });
  }

  // Time-blocks: some fixed, some flexible
  if (maybe(0.65)) {
    // fixed scheduled
    const startH = pick([5, 6, 7, 8, 9, 10, 18, 19, 20, 22, 23]);
    const startM = pick([0, 15, 30, 45]);
    const durationMin = pick([15, 30, 45, 60, 75, 90, 120]);
    const endTotal = startH * 60 + startM + durationMin;
    const endH = Math.min(23, Math.floor(endTotal / 60));
    const endM = endTotal % 60;
    addTemplate(gid, {
      title: pick(['Focus block', 'Session', 'Work block', 'Practice block']),
      points: pick([5, 10, 15, 20, 30]),
      is_repeating: true,
      repeat_days: pick(['daily', 'monday,wednesday,friday', 'tuesday,thursday', 'saturday']),
      task_type: 'time-block',
      visibility: 'daily',
      start_time: makeTime(startH, startM),
      end_time: makeTime(endH, endM),
      tags: makeTags(pick([1, 2, 3])),
    });
  }
  if (maybe(0.65)) {
    // flexible unscheduled block
    addTemplate(gid, {
      title: pick(['Flexible block', 'Drag-in task', 'Optional scheduled block']),
      points: pick([0, 10, 15, 25]),
      is_repeating: false,
      task_type: 'time-block',
      visibility: pick(['flexible', 'optional', 'flexible']),
      default_duration: pick([15, 30, 45, 60, 90, 120]),
      tags: `flex,${makeTags(pick([1, 2]))}`,
    });
  }

  // One “long title” template to stress list layout
  if (maybe(0.25)) {
    addTemplate(gid, {
      title:
        'Long task title to test wrapping: draft, revise, and finalize a detailed outline with multiple constraints and subtasks before starting execution',
      points: pick([10, 20, 30]),
      is_repeating: false,
      task_type: 'todo',
      visibility: 'optional',
      tags: makeTags(4, { weird: true }),
    });
  }
}

console.log(`✅ Created ${templateCount} task templates`);

// ─────────────────────────────────────────────────────────────────────────────
// Rewards
// ─────────────────────────────────────────────────────────────────────────────

const rewards = [
  { name: 'Coffee shop drink', cost: 25, type: 'reusable' },
  { name: 'Movie night', cost: 60, type: 'reusable' },
  { name: 'Nice dinner', cost: 200, type: 'reusable' },
  { name: 'New book', cost: 120, type: 'reusable' },
  { name: 'One-time: Buy a game', cost: 700, type: 'one-time' },
  { name: 'One-time: Weekend trip', cost: 2500, type: 'one-time' },
  { name: 'Big one-time: Upgrade gadget', cost: 9000, type: 'one-time' },
];

const insertReward = db.prepare('INSERT INTO rewards (name, cost, type, redeemed) VALUES (?, ?, ?, ?)');
const rewardIds = rewards.map((r) => insertReward.run(r.name, r.cost, r.type, 0).lastInsertRowid);
// Mark one one-time reward as already redeemed to test that state
db.prepare('UPDATE rewards SET redeemed = 1 WHERE id = ?').run(rewardIds[rewardIds.length - 1]);

console.log(`✅ Created ${rewards.length} rewards (1 pre-redeemed)`);

// ─────────────────────────────────────────────────────────────────────────────
// Instances (history + today edge cases)
// ─────────────────────────────────────────────────────────────────────────────

const allTemplates = db.prepare('SELECT * FROM task_templates').all();
const insertInst = db.prepare(
  `INSERT INTO task_instances
   (template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, status, task_type, visibility, default_duration, tags)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
);

const addLedger = db.prepare(
  'INSERT INTO points_ledger (amount, reason, task_instance_id, reward_id, created_at) VALUES (?, ?, ?, ?, ?)'
);

const startHistory = addDays(today, -180);
const dates = [];
for (let i = 0; i <= 180; i++) dates.push(formatDate(addDays(startHistory, i)));

let instanceCount = 0;
let ledgerCount = 0;
let pointsEarned = 0;
let pointsSpent = 0;

for (const date of dates) {
  const isToday = date === todayStr;
  const day = dow(date);

  for (const tpl of allTemplates) {
    // Generate repeating templates on schedule
    if (!tpl.is_repeating) continue;

    const repeatDays = (tpl.repeat_days || '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
    const shouldGenerate = repeatDays.length === 0 || repeatDays.includes('daily') || repeatDays.includes(day);
    if (!shouldGenerate) continue;

    // Keep density reasonable historically; today slightly denser
    const skipP = isToday ? 0.05 : 0.25;
    if (rand() < skipP) continue;

    // Status distribution
    let status = 'pending';
    if (!isToday) {
      const r = rand();
      if (r < 0.72) status = 'completed';
      else if (r < 0.86) status = 'skipped';
    } else {
      const r = rand();
      if (r < 0.18) status = 'completed';
      else if (r < 0.22) status = 'skipped';
    }

    // Trackers contribute a value when completed
    let contributesValue = null;
    if (tpl.task_type === 'tracker' && status === 'completed') {
      const base = tpl.contributes_value ?? 1;
      contributesValue = base * pick([1, 1, 1, 2, 3]);
    }

    // Some tasks intentionally have zero points
    const points = tpl.points ?? 10;

    const row = insertInst.run(
      tpl.id,
      tpl.goal_id,
      tpl.title,
      date,
      tpl.start_time ?? null,
      tpl.end_time ?? null,
      points,
      contributesValue,
      status,
      tpl.task_type ?? 'todo',
      tpl.visibility ?? 'daily',
      tpl.default_duration ?? null,
      tpl.tags ?? ''
    );
    instanceCount++;

    if (status === 'completed' && points > 0) {
      addLedger.run(points, `Completed: ${tpl.title}`, row.lastInsertRowid, null, `${date}T12:00:00`);
      ledgerCount++;
      pointsEarned += points;
    }
  }
}

// Add today-only overlap stress test blocks (same goal, different goals)
const someGoal = insertedGoals[Math.floor(rand() * insertedGoals.length)];
const overlapBlocks = [
  { title: 'Overlap A (09:00–11:00)', start: '09:00', end: '11:00', points: 20 },
  { title: 'Overlap B (09:30–10:30)', start: '09:30', end: '10:30', points: 15 },
  { title: 'Overlap C (10:00–12:00)', start: '10:00', end: '12:00', points: 25 },
  { title: 'Overlap D (10:15–11:15)', start: '10:15', end: '11:15', points: 10 },
];
for (const b of overlapBlocks) {
  const row = insertInst.run(
    null,
    someGoal.id,
    b.title,
    todayStr,
    b.start,
    b.end,
    b.points,
    null,
    'pending',
    'time-block',
    'daily',
    null,
    'overlap,calendar'
  );
  instanceCount++;
  // Mark one as completed to test mixed states in same overlap cluster
  if (b.title.includes('B')) {
    db.prepare("UPDATE task_instances SET status = 'completed' WHERE id = ?").run(row.lastInsertRowid);
    addLedger.run(b.points, `Completed: ${b.title}`, row.lastInsertRowid, null, `${todayStr}T13:00:00`);
    ledgerCount++;
    pointsEarned += b.points;
  }
}

// Add a few redemptions to points ledger (spend points)
const redeemable = db.prepare("SELECT id, cost, name FROM rewards WHERE redeemed = 0 ORDER BY cost ASC").all();
for (const r of redeemable.slice(0, 3)) {
  if (maybe(0.6)) {
    addLedger.run(-r.cost, `Redeemed: ${r.name}`, null, r.id, `${todayStr}T18:00:00`);
    ledgerCount++;
    pointsSpent += r.cost;
    if (r.name.startsWith('One-time')) db.prepare('UPDATE rewards SET redeemed = 1 WHERE id = ?').run(r.id);
  }
}

console.log('🎉 EDGE-CASE TEST DATA SEEDED');
console.log('');
console.log('📊 Summary:');
console.log(`   • ${insertedGoals.length} goals`);
console.log(`   • ${templateCount} task templates`);
console.log(`   • ${instanceCount} task instances (≈6 months history + overlap stress tests today)`);
console.log(`   • ${rewards.length} rewards`);
console.log(`   • ${ledgerCount} ledger rows`);
console.log(`   • +${pointsEarned} points earned, -${pointsSpent} points spent`);

