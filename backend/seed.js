import db from './database.js';

// ═══════════════════════════════════════════════════════════════
// GoalGrid — Full-Year Seed (365 days of rich history)
// Edge cases covered:
//   - Long unbroken streaks (40+ days)
//   - Streaks broken and resumed multiple times
//   - Zero-activity gaps (weeks with nothing)
//   - High-volume days (10+ tasks)
//   - Single-task days
//   - Mixed statuses (completed, skipped, pending)
//   - Overlapping timed tasks on the same day
//   - Timeless tasks (no start/end)
//   - Measurable: exact target, under target, over target
//   - Measurable: null contributes_value on some tasks
//   - Weekday-only and weekend-only patterns
//   - Future scheduled tasks
//   - Reward redemptions spread across the year
// ═══════════════════════════════════════════════════════════════

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().split('T')[0];
}
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
}
const today = daysAgo(0);

// Seeded PRNG for reproducible "random" patterns
let _seed = 42;
function rand() {
  _seed = (_seed * 16807 + 0) % 2147483647;
  return (_seed & 0x7fffffff) / 0x7fffffff;
}
function chance(pct) { return rand() < pct; }

console.log('Seeding GoalGrid with full-year data...');

db.exec('DELETE FROM points_ledger');
db.exec('DELETE FROM task_instances');
db.exec('DELETE FROM task_templates');
db.exec('DELETE FROM rewards');
db.exec('DELETE FROM goals');

// ─── GOALS ───
const insertGoal = db.prepare(`
  INSERT INTO goals (name, type, color, target_date, urgency, notes, is_measurable, target_value, target_unit, measurable_period)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const goals = [
  { name: 'Walk 10k Steps',    type: 'forever',    color: '#28a745', notes: 'Stay active, rain or shine',                          is_measurable: 1, target_value: 10000, target_unit: 'steps',    measurable_period: 'daily' },
  { name: 'Read Quran',        type: 'forever',    color: '#6f42c1', notes: 'Daily reading after Fajr & before bed',               is_measurable: 1, target_value: 5,     target_unit: 'pages',    measurable_period: 'daily' },
  { name: 'Learn Spanish',     type: 'long-term',  color: '#ffc107', target_date: '2026-12-31', notes: 'Complete 200 Duolingo lessons by end of year', is_measurable: 1, target_value: 200, target_unit: 'lessons' },
  { name: 'Meditate',          type: 'forever',    color: '#17a2b8', notes: '15 min morning mindfulness',                          is_measurable: 1, target_value: 15,    target_unit: 'minutes',  measurable_period: 'daily' },
  { name: 'Read 50 Books',     type: 'long-term',  color: '#dc3545', target_date: '2026-12-31', notes: 'One book a week pace — mix of fiction & non-fiction', is_measurable: 1, target_value: 50, target_unit: 'books' },
  { name: 'Save for Vacation', type: 'long-term',  color: '#fd7e14', target_date: '2026-08-01', notes: 'Trip to Japan — flights + hotel + spending',   is_measurable: 1, target_value: 5000, target_unit: 'dollars' },
  { name: 'Gym Workouts',      type: 'forever',    color: '#e83e8c', notes: 'Strength training — progressive overload',            is_measurable: 1, target_value: 4,     target_unit: 'sessions', measurable_period: 'weekly' },
  { name: 'Drink Water',       type: 'forever',    color: '#007bff', notes: 'Stay hydrated — 8 glasses minimum',                   is_measurable: 1, target_value: 8,     target_unit: 'glasses',  measurable_period: 'daily' },
];

const goalIds = {};
for (const g of goals) {
  const r = insertGoal.run(g.name, g.type, g.color, g.target_date || null, g.urgency || null, g.notes || '',
    g.is_measurable || 0, g.target_value || null, g.target_unit || '', g.measurable_period || null);
  goalIds[g.name] = Number(r.lastInsertRowid);
}
console.log('Goals:', Object.keys(goalIds).join(', '));

// ─── TEMPLATES ───
const insertTpl = db.prepare(`
  INSERT INTO task_templates (goal_id, title, start_time, end_time, points, is_repeating, repeat_days, contributes_value)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const tpls = [
  { goal: 'Walk 10k Steps',  title: 'Morning walk',         st: '06:30', et: '07:15', pts: 15, rd: 'daily', cv: 5000 },
  { goal: 'Walk 10k Steps',  title: 'Evening walk',         st: '18:00', et: '18:30', pts: 10, rd: 'daily', cv: 3000 },
  { goal: 'Walk 10k Steps',  title: 'Lunchtime stroll',     st: '12:30', et: '12:50', pts: 5,  rd: 'monday,wednesday,friday', cv: 2000 },
  { goal: 'Read Quran',      title: 'Read after Fajr',      st: '05:30', et: '06:00', pts: 20, rd: 'daily', cv: 3 },
  { goal: 'Read Quran',      title: 'Read before bed',      st: null,    et: null,    pts: 10, rd: 'daily', cv: 2 },
  { goal: 'Learn Spanish',   title: 'Duolingo lesson',      st: '12:00', et: '12:30', pts: 15, rd: 'daily', cv: 1 },
  { goal: 'Meditate',        title: 'Morning meditation',   st: '07:00', et: '07:15', pts: 10, rd: 'daily', cv: 15 },
  { goal: 'Gym Workouts',    title: 'Gym session',          st: '17:00', et: '18:00', pts: 25, rd: 'monday,wednesday,friday,saturday', cv: 1 },
  { goal: 'Drink Water',     title: 'Log water intake',     st: null,    et: null,    pts: 5,  rd: 'daily', cv: 1 },
];

const tplIds = {};
for (const t of tpls) {
  const r = insertTpl.run(goalIds[t.goal], t.title, t.st, t.et, t.pts, 1, t.rd, t.cv);
  tplIds[`${t.goal}::${t.title}`] = Number(r.lastInsertRowid);
}

// ─── INSTANCES ───
const insertInst = db.prepare(`
  INSERT INTO task_instances (template_id, goal_id, title, scheduled_date, start_time, end_time, points, status, contributes_value)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
const insertLedger = db.prepare(`INSERT INTO points_ledger (amount, reason, task_instance_id) VALUES (?, ?, ?)`);

function inst(goalName, title, date, status, st, et, pts, cv) {
  const tid = tplIds[`${goalName}::${title}`] || null;
  const r = insertInst.run(tid, goalIds[goalName], title, date, st || null, et || null, pts, status, cv != null ? cv : null);
  const id = Number(r.lastInsertRowid);
  if (status === 'completed') insertLedger.run(pts, `Completed: ${title}`, id);
  return id;
}

function dayName(dateStr) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
}
function isWeekday(dateStr) {
  const d = new Date(dateStr + 'T12:00:00').getDay();
  return d >= 1 && d <= 5;
}
function isMWF(dateStr) {
  const dn = dayName(dateStr);
  return ['monday','wednesday','friday'].includes(dn);
}
function isGymDay(dateStr) {
  const dn = dayName(dateStr);
  return ['monday','wednesday','friday','saturday'].includes(dn);
}

// ══════════════════════════════════════════════════════
// WALK 10K STEPS — 365 days
// Pattern: started weak, built up, had injury break,
//   came back strong. Current streak ~26 days.
//
// Edge cases: days with 0 steps, days exceeding 10k,
//   skipped tasks, overlapping walk times
// ══════════════════════════════════════════════════════

// Phase 1: Days 330–365 ago — just starting out, very sporadic (2-3 days/week)
for (let i = 330; i <= 365; i++) {
  const d = daysAgo(i);
  if (chance(0.3)) {
    inst('Walk 10k Steps', 'Morning walk', d, 'completed', '07:00', '07:30', 10, 3000 + Math.floor(rand() * 2000));
  }
}

// Phase 2: Days 200–329 — building habit, 50-60% completion
for (let i = 200; i <= 329; i++) {
  const d = daysAgo(i);
  if (chance(0.55)) {
    inst('Walk 10k Steps', 'Morning walk', d, 'completed', '06:30', '07:15', 15, 4000 + Math.floor(rand() * 3000));
    if (chance(0.4)) {
      inst('Walk 10k Steps', 'Evening walk', d, 'completed', '18:00', '18:30', 10, 2000 + Math.floor(rand() * 2000));
    }
  }
}

// Phase 3: Days 120–199 — strong period, 80% completion with occasional multi-walk days
for (let i = 120; i <= 199; i++) {
  const d = daysAgo(i);
  if (chance(0.80)) {
    inst('Walk 10k Steps', 'Morning walk', d, 'completed', '06:30', '07:15', 15, 5000);
    inst('Walk 10k Steps', 'Evening walk', d, 'completed', '18:00', '18:30', 10, 3000);
    if (isMWF(d) && chance(0.6)) {
      inst('Walk 10k Steps', 'Lunchtime stroll', d, 'completed', '12:30', '12:50', 5, 2000);
    }
  } else if (chance(0.5)) {
    // Partially done — only morning
    inst('Walk 10k Steps', 'Morning walk', d, 'completed', '06:30', '07:15', 15, 4000);
    inst('Walk 10k Steps', 'Evening walk', d, 'skipped', '18:00', '18:30', 10, null);
  }
}

// Phase 4: Days 90–119 — injury break! Almost zero activity for a month
for (let i = 90; i <= 119; i++) {
  const d = daysAgo(i);
  if (i === 95 || i === 105) {
    // Tried to walk twice during recovery
    inst('Walk 10k Steps', 'Light recovery walk', d, 'completed', '10:00', '10:20', 5, 1500);
  }
}

// Phase 5: Days 28–89 — comeback, building back up 70%
for (let i = 28; i <= 89; i++) {
  const d = daysAgo(i);
  if (chance(0.70)) {
    inst('Walk 10k Steps', 'Morning walk', d, 'completed', '06:30', '07:15', 15, 5000);
    if (chance(0.6)) {
      inst('Walk 10k Steps', 'Evening walk', d, chance(0.85) ? 'completed' : 'skipped', '18:00', '18:30', 10, 3000);
    }
  }
}

// Phase 6: Days 1–27 — current hot streak, every day
for (let i = 1; i <= 27; i++) {
  const d = daysAgo(i);
  inst('Walk 10k Steps', 'Morning walk', d, 'completed', '06:30', '07:15', 15, 5000);
  inst('Walk 10k Steps', 'Evening walk', d, 'completed', '18:00', '18:30', 10, 3000);
  if (isMWF(d)) inst('Walk 10k Steps', 'Lunchtime stroll', d, 'completed', '12:30', '12:50', 5, 2000);
}

// Today: morning done, rest pending
inst('Walk 10k Steps', 'Morning walk', today, 'completed', '06:30', '07:15', 15, 5000);
inst('Walk 10k Steps', 'Evening walk', today, 'pending', '18:00', '18:30', 10, 3000);
if (isMWF(today)) inst('Walk 10k Steps', 'Lunchtime stroll', today, 'pending', '12:30', '12:50', 5, 2000);


// ══════════════════════════════════════════════════════
// READ QURAN — 365 days
// Pattern: Very consistent early on, had a 2-week
//   vacation gap, rebuilt, then broke streak yesterday.
//
// Edge cases: missed yesterday (streak = 0 then resumed today),
//   some days with only 1 of 2 tasks done, timeless tasks
// ══════════════════════════════════════════════════════

// Phase 1: Days 300–365 ago — early days, sporadic
for (let i = 300; i <= 365; i++) {
  const d = daysAgo(i);
  if (chance(0.35)) {
    inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
  }
}

// Phase 2: Days 180–299 — got more consistent, ~70%
for (let i = 180; i <= 299; i++) {
  const d = daysAgo(i);
  if (chance(0.70)) {
    inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
    if (chance(0.6)) {
      inst('Read Quran', 'Read before bed', d, 'completed', null, null, 10, 2);
    }
  }
}

// Phase 3: Days 150–179 — vacation/travel, 2-week total gap then sporadic
for (let i = 150; i <= 165; i++) {
  // Total gap — zero activity
}
for (let i = 166; i <= 179; i++) {
  const d = daysAgo(i);
  if (chance(0.4)) {
    inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
  }
}

// Phase 4: Days 50–149 — very strong period, 90%+ both tasks
for (let i = 50; i <= 149; i++) {
  const d = daysAgo(i);
  if (chance(0.92)) {
    inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
    inst('Read Quran', 'Read before bed', d, 'completed', null, null, 10, 2);
  } else if (chance(0.5)) {
    // Only one task
    inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
  }
}

// Phase 5: Days 2–49 — solid 48-day streak before yesterday's break
for (let i = 2; i <= 49; i++) {
  const d = daysAgo(i);
  inst('Read Quran', 'Read after Fajr', d, 'completed', '05:30', '06:00', 20, 3);
  inst('Read Quran', 'Read before bed', d, 'completed', null, null, 10, 2);
}

// Day 1 (yesterday): MISSED — streak broken!
// Today: back at it
inst('Read Quran', 'Read after Fajr', today, 'completed', '05:30', '06:00', 20, 3);
inst('Read Quran', 'Read before bed', today, 'pending', null, null, 10, 2);


// ══════════════════════════════════════════════════════
// LEARN SPANISH — 300 days
// Long-term: 200 lessons target
// Pattern: started slow, ramped up, took breaks,
//   currently on a 41-day streak
//
// Edge cases: bonus weekend lessons, overlapping tasks,
//   days with 3+ lessons, zero-activity weeks
// ══════════════════════════════════════════════════════

// Phase 1: Days 250–300 ago — just started, 2-3 times a week
for (let i = 250; i <= 300; i++) {
  const d = daysAgo(i);
  if (chance(0.35)) {
    inst('Learn Spanish', 'Duolingo lesson', d, 'completed', '12:00', '12:30', 15, 1);
  }
}

// Phase 2: Days 150–249 — ramping up, weekdays mostly
for (let i = 150; i <= 249; i++) {
  const d = daysAgo(i);
  if (isWeekday(d) && chance(0.65)) {
    inst('Learn Spanish', 'Duolingo lesson', d, 'completed', '12:00', '12:30', 15, 1);
  }
  // Occasional weekend bonus
  if (!isWeekday(d) && chance(0.25)) {
    inst('Learn Spanish', 'Bonus lesson', d, 'completed', '20:00', '20:20', 10, 1);
  }
}

// Phase 3: Days 100–149 — strong daily habit, weekends get bonus
for (let i = 100; i <= 149; i++) {
  const d = daysAgo(i);
  if (chance(0.85)) {
    inst('Learn Spanish', 'Duolingo lesson', d, 'completed', '12:00', '12:30', 15, 1);
  }
  if (!isWeekday(d) && chance(0.7)) {
    inst('Learn Spanish', 'Bonus lesson', d, 'completed', '20:00', '20:20', 10, 1);
  }
}

// Phase 4: Days 42–99 — vacation week gap, then resumed
for (let i = 42; i <= 48; i++) {
  // Vacation — zero activity
}
for (let i = 49; i <= 99; i++) {
  const d = daysAgo(i);
  if (chance(0.75)) {
    inst('Learn Spanish', 'Duolingo lesson', d, 'completed', '12:00', '12:30', 15, 1);
  }
}

// Phase 5: Days 1–41 — current 41-day unbroken streak
for (let i = 1; i <= 41; i++) {
  const d = daysAgo(i);
  inst('Learn Spanish', 'Duolingo lesson', d, 'completed', '12:00', '12:30', 15, 1);
  if (!isWeekday(d)) {
    inst('Learn Spanish', 'Bonus lesson', d, 'completed', '20:00', '20:20', 10, 1);
  }
  // Occasional extra practice session (overlapping time edge case)
  if (chance(0.15)) {
    inst('Learn Spanish', 'Speaking practice', d, 'completed', '12:15', '12:45', 10, 1);
  }
}

// Today
inst('Learn Spanish', 'Duolingo lesson', today, 'completed', '12:00', '12:30', 15, 1);


// ══════════════════════════════════════════════════════
// MEDITATE — 365 days
// Pattern: multiple streaks and breaks. Started very
//   early. Had a 60-day streak that broke, rebuilt.
//   Current streak: 8 days.
//
// Edge cases: variable duration (5min, 15min, 30min),
//   some days with cv=0 (sat down but couldn't focus)
// ══════════════════════════════════════════════════════

// Phase 1: Days 300–365 — very early, tried a few times
for (let i = 300; i <= 365; i++) {
  const d = daysAgo(i);
  if (chance(0.2)) {
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, chance(0.7) ? 15 : 5);
  }
}

// Phase 2: Days 200–299 — built a habit, 60-day streak in here (days 220–280)
for (let i = 200; i <= 219; i++) {
  const d = daysAgo(i);
  if (chance(0.5)) {
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, 15);
  }
}
// 60-day streak
for (let i = 220; i <= 280; i++) {
  const d = daysAgo(i);
  inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, 15);
  // Some days: extra evening session
  if (chance(0.15)) {
    inst('Meditate', 'Evening wind-down', d, 'completed', '21:00', '21:15', 8, 15);
  }
}
// Days 281–299: broke after 60 days, sporadic
for (let i = 281; i <= 299; i++) {
  const d = daysAgo(i);
  if (chance(0.3)) {
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, 15);
  }
}

// Phase 3: Days 100–199 — moderate consistency ~65%
for (let i = 100; i <= 199; i++) {
  const d = daysAgo(i);
  if (chance(0.65)) {
    const mins = chance(0.8) ? 15 : (chance(0.5) ? 10 : 20);
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, mins);
  }
}

// Phase 4: Days 30–99 — another strong period
for (let i = 30; i <= 99; i++) {
  const d = daysAgo(i);
  if (chance(0.75)) {
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, 15);
  }
}

// Phase 5: Days 9–29 — slump, missed a lot
for (let i = 9; i <= 29; i++) {
  const d = daysAgo(i);
  if (chance(0.25)) {
    inst('Meditate', 'Morning meditation', d, 'completed', '07:00', '07:15', 10, 15);
  }
}

// Phase 6: Days 1–8 — current 8-day streak
for (let i = 1; i <= 8; i++) {
  inst('Meditate', 'Morning meditation', daysAgo(i), 'completed', '07:00', '07:15', 10, 15);
}

// Today
inst('Meditate', 'Morning meditation', today, 'completed', '07:00', '07:15', 10, 15);


// ══════════════════════════════════════════════════════
// READ 50 BOOKS — 365 days, long-term measurable
// Target: 50 books total
// Pattern: finishes 1 book every 8-15 days on average.
//   Started slow, picked up. Currently at ~28 books.
//
// Edge cases: some books finished same day, gap months,
//   reading sessions with null cv (just reading, not finishing)
// ══════════════════════════════════════════════════════

const allBooks = [
  'Atomic Habits', 'Deep Work', 'The Alchemist', 'Sapiens', 'Thinking Fast and Slow',
  'Meditations', 'The Pragmatic Programmer', '1984', 'Dune', 'The Art of War',
  'Educated', 'Shoe Dog', 'Zero to One', "Man's Search for Meaning",
  'The Lean Startup', 'Outliers', 'Range', 'Essentialism', 'Digital Minimalism',
  'The 48 Laws of Power', 'Fooled by Randomness', 'The Psychology of Money',
  'Can\'t Hurt Me', 'Stillness is the Key', 'The Obstacle is the Way',
  'Creativity Inc', 'Bad Blood', 'Influence',
];

let bookDay = 350;
for (let i = 0; i < allBooks.length && bookDay > 0; i++) {
  const d = daysAgo(bookDay);
  inst('Read 50 Books', `Finish: ${allBooks[i]}`, d, 'completed', null, null, 25, 1);

  // Add reading sessions between books (timeless, no cv)
  const gap = 8 + Math.floor(rand() * 8);
  for (let s = 1; s < gap && (bookDay - s) > 0; s++) {
    const sd = daysAgo(bookDay - s);
    if (chance(0.5)) {
      inst('Read 50 Books', 'Reading session', sd, 'completed', '21:00', '22:00', 5, null);
    }
  }
  bookDay -= gap;
}

// Today: currently reading
inst('Read 50 Books', 'Reading session', today, 'pending', '21:00', '22:00', 5, null);


// ══════════════════════════════════════════════════════
// DRINK WATER — 365 days, daily measurable (8 glasses)
// Pattern: very early on was bad (2-3 glasses), improved
//   over months. Multiple streaks. Current streak: 12 days.
//
// Edge cases: days with 0 glasses, days exceeding target (12+),
//   high volume of timeless tasks on one day
// ══════════════════════════════════════════════════════

// Phase 1: Days 300–365 — barely tracking, 20% of days
for (let i = 300; i <= 365; i++) {
  const d = daysAgo(i);
  if (chance(0.20)) {
    const g = 1 + Math.floor(rand() * 3); // 1-3 glasses
    for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
  }
}

// Phase 2: Days 200–299 — improving, 50%
for (let i = 200; i <= 299; i++) {
  const d = daysAgo(i);
  if (chance(0.50)) {
    const g = 3 + Math.floor(rand() * 5); // 3-7 glasses
    for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
  }
}

// Phase 3: Days 100–199 — good habit, 75%, some days hit target
for (let i = 100; i <= 199; i++) {
  const d = daysAgo(i);
  if (chance(0.75)) {
    const g = 5 + Math.floor(rand() * 6); // 5-10 glasses
    for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
  }
}

// Phase 4: Days 40–99 — strong, 85%
for (let i = 40; i <= 99; i++) {
  const d = daysAgo(i);
  if (chance(0.85)) {
    const g = 6 + Math.floor(rand() * 5); // 6-10 glasses
    for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
  }
}

// Phase 5: Days 13–39 — broke streak, inconsistent
for (let i = 13; i <= 39; i++) {
  const d = daysAgo(i);
  if (chance(0.5)) {
    const g = 4 + Math.floor(rand() * 5); // 4-8 glasses
    for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
  }
}

// Phase 6: Days 1–12 — current 12-day streak, hitting target
for (let i = 1; i <= 12; i++) {
  const d = daysAgo(i);
  const g = 7 + Math.floor(rand() * 4); // 7-10 glasses
  for (let j = 0; j < g; j++) inst('Drink Water', 'Log water intake', d, 'completed', null, null, 5, 1);
}

// Today: 4 so far
for (let j = 0; j < 4; j++) inst('Drink Water', 'Log water intake', today, 'completed', null, null, 5, 1);


// ══════════════════════════════════════════════════════
// SAVE FOR VACATION — 300 days, long-term measurable ($5000)
// Pattern: irregular transfers. Big transfers early,
//   then smaller regular ones. Currently at ~$3,350.
//
// Edge cases: multiple transfers on same day, varying
//   amounts, some with time some without, big single transfers
// ══════════════════════════════════════════════════════

const transfers = [
  { ago: 290, amt: 500, note: 'Initial deposit' },
  { ago: 275, amt: 300, note: 'Birthday money' },
  { ago: 250, amt: 200, note: 'Transfer to savings' },
  { ago: 235, amt: 150, note: 'Transfer to savings' },
  { ago: 220, amt: 200, note: 'Transfer to savings' },
  { ago: 210, amt: 100, note: 'Transfer to savings' },
  { ago: 195, amt: 250, note: 'Sold old electronics' },
  { ago: 180, amt: 200, note: 'Transfer to savings' },
  { ago: 165, amt: 150, note: 'Transfer to savings' },
  { ago: 150, amt: 200, note: 'Transfer to savings' },
  { ago: 130, amt: 100, note: 'Transfer to savings' },
  { ago: 115, amt: 200, note: 'Transfer to savings' },
  { ago: 100, amt: 150, note: 'Freelance payment' },
  { ago: 85,  amt: 200, note: 'Transfer to savings' },
  { ago: 70,  amt: 100, note: 'Transfer to savings' },
  { ago: 55,  amt: 150, note: 'Transfer to savings' },
  { ago: 40,  amt: 200, note: 'Transfer to savings' },
  { ago: 25,  amt: 100, note: 'Transfer to savings' },
  { ago: 10,  amt: 200, note: 'Transfer to savings' },
  { ago: 5,   amt: 100, note: 'Transfer to savings' },
];

for (const t of transfers) {
  const d = daysAgo(t.ago);
  inst('Save for Vacation', `${t.note}: $${t.amt}`, d, 'completed', null, null, 20, t.amt);
}

// Today: pending transfer
inst('Save for Vacation', 'Transfer $250 to savings', today, 'pending', null, null, 20, 250);


// ══════════════════════════════════════════════════════
// GYM WORKOUTS — 365 days, weekly measurable (4/week)
// Pattern: started 11 months ago. Had consistent periods,
//   injury gap, deload weeks. Current streak: 3 days.
//
// Edge cases: 5 sessions in one week (over target),
//   0 sessions in some weeks, skipped tasks
// ══════════════════════════════════════════════════════

// Phase 1: Days 300–365 — beginner, 2x/week if lucky
for (let i = 300; i <= 365; i++) {
  const d = daysAgo(i);
  if (isGymDay(d) && chance(0.40)) {
    inst('Gym Workouts', 'Gym session', d, 'completed', '17:00', '18:00', 25, 1);
  }
}

// Phase 2: Days 200–299 — consistent 3-4x/week
for (let i = 200; i <= 299; i++) {
  const d = daysAgo(i);
  if (isGymDay(d) && chance(0.75)) {
    inst('Gym Workouts', 'Gym session', d, 'completed', '17:00', '18:00', 25, 1);
  }
  // Occasional Sunday bonus session (edge case: non-gym day)
  if (dayName(d) === 'sunday' && chance(0.1)) {
    inst('Gym Workouts', 'Sunday cardio', d, 'completed', '09:00', '09:45', 15, 1);
  }
}

// Phase 3: Days 150–199 — injury break, very few sessions
for (let i = 150; i <= 199; i++) {
  const d = daysAgo(i);
  if (i >= 170 && i <= 185 && isGymDay(d) && chance(0.3)) {
    inst('Gym Workouts', 'Light rehab session', d, 'completed', '17:00', '17:30', 10, 1);
  }
}

// Phase 4: Days 50–149 — back at it, strong 4x/week
for (let i = 50; i <= 149; i++) {
  const d = daysAgo(i);
  if (isGymDay(d) && chance(0.82)) {
    inst('Gym Workouts', 'Gym session', d, 'completed', '17:00', '18:00', 25, 1);
  }
  // Deload week: days 80-86 — lighter sessions
  if (i >= 80 && i <= 86 && isGymDay(d)) {
    // Already added above sometimes, but mark some as skipped
    if (chance(0.5)) {
      inst('Gym Workouts', 'Gym session', d, 'skipped', '17:00', '18:00', 25, null);
    }
  }
}

// Phase 5: Days 1–49 — very consistent
for (let i = 1; i <= 49; i++) {
  const d = daysAgo(i);
  if (isGymDay(d)) {
    const skip = (i === 15 || i === 30); // 2 missed days
    if (!skip) {
      inst('Gym Workouts', 'Gym session', d, 'completed', '17:00', '18:00', 25, 1);
    }
  }
}

// Today: pending if gym day
if (isGymDay(today)) {
  inst('Gym Workouts', 'Gym session', today, 'pending', '17:00', '18:00', 25, 1);
}


// ══════════════════════════════════════════════════════
// FUTURE TASKS — edge cases for upcoming dates
// ══════════════════════════════════════════════════════

// Save for Vacation — future transfers + milestones
for (let i = 1; i <= 8; i++) {
  inst('Save for Vacation', `Transfer $${100 + i * 50} to savings`, daysFromNow(i * 7), 'pending', null, null, 20, 100 + i * 50);
}
inst('Save for Vacation', 'Book flights', daysFromNow(45), 'pending', '19:00', '20:00', 30, null);
inst('Save for Vacation', 'Book hotel', daysFromNow(52), 'pending', '19:00', '20:00', 30, null);

// Learn Spanish — milestones
inst('Learn Spanish', 'Practice quiz', daysFromNow(8), 'pending', '18:00', '19:00', 30, null);
inst('Learn Spanish', 'Write diary in Spanish', daysFromNow(14), 'pending', null, null, 20, null);
inst('Learn Spanish', 'Spanish movie night', daysFromNow(21), 'pending', '20:00', '22:00', 25, null);
inst('Learn Spanish', 'Tutor conversation', daysFromNow(30), 'pending', '17:00', '17:30', 30, 1);

// Walk — future events
inst('Walk 10k Steps', 'Saturday group hike', daysFromNow(4), 'pending', '08:00', '11:00', 30, 15000);
inst('Walk 10k Steps', 'Park cleanup walk', daysFromNow(12), 'pending', '09:00', '12:00', 25, 12000);

// Meditate — workshops
inst('Meditate', 'Guided workshop', daysFromNow(6), 'pending', '10:00', '11:30', 20, 90);
inst('Meditate', 'Try 30-min deep session', daysFromNow(14), 'pending', '07:00', '07:30', 15, 30);

// Read 50 Books — upcoming finishes
const upcomingBooks = ['The Psychology of Money', 'Outliers', 'Range', 'Essentialism', 'Digital Minimalism', 'The Lean Startup'];
for (let i = 0; i < upcomingBooks.length; i++) {
  inst('Read 50 Books', `Finish: ${upcomingBooks[i]}`, daysFromNow(6 + i * 7), 'pending', null, null, 25, 1);
}

// Gym — future one-offs
inst('Gym Workouts', 'Try climbing gym', daysFromNow(9), 'pending', '16:00', '18:00', 30, 1);
inst('Gym Workouts', 'Personal trainer session', daysFromNow(18), 'pending', '17:00', '18:00', 30, 1);
inst('Gym Workouts', '5K charity run', daysFromNow(35), 'pending', '08:00', '09:00', 40, 1);

// Read Quran — future milestones
inst('Read Quran', 'Finish Surah Al-Baqarah review', daysFromNow(10), 'pending', '05:30', '06:30', 30, 5);
inst('Read Quran', 'Start Juz 5 reading plan', daysFromNow(20), 'pending', null, null, 15, 3);
for (let w = 0; w < 4; w++) {
  inst('Read Quran', 'Attend weekly Tafsir class', daysFromNow(6 + w * 7), 'pending', '19:00', '20:30', 25, null);
}


// ─── REWARDS ───
const insertReward = db.prepare(`INSERT INTO rewards (name, cost, type) VALUES (?, ?, ?)`);
insertReward.run('Watch a movie', 50, 'reusable');
insertReward.run('Order takeout', 100, 'reusable');
insertReward.run('Buy new headphones', 500, 'one-time');
insertReward.run('Day off from tasks', 75, 'reusable');
insertReward.run('Weekend trip', 2000, 'one-time');
insertReward.run('New book', 30, 'reusable');
insertReward.run('Ice cream', 20, 'reusable');
insertReward.run('Fancy coffee', 15, 'reusable');
insertReward.run('New game', 300, 'one-time');
insertReward.run('Massage', 200, 'reusable');

// Simulate reward redemptions spread across the year
const insertRedeem = db.prepare(`INSERT INTO points_ledger (amount, reason, reward_id) VALUES (?, ?, ?)`);
const rewards = db.prepare('SELECT * FROM rewards').all();
const rewardMap = {};
for (const r of rewards) rewardMap[r.name] = r.id;

const redemptions = [
  { name: 'Ice cream', times: 12 },
  { name: 'Watch a movie', times: 8 },
  { name: 'Fancy coffee', times: 15 },
  { name: 'New book', times: 6 },
  { name: 'Order takeout', times: 4 },
  { name: 'Day off from tasks', times: 3 },
  { name: 'Massage', times: 2 },
  { name: 'New game', times: 1 },
];

for (const r of redemptions) {
  const reward = rewards.find(rw => rw.name === r.name);
  if (!reward) continue;
  for (let i = 0; i < r.times; i++) {
    insertRedeem.run(-reward.cost, `Redeemed: ${r.name}`, reward.id);
  }
}


// ─── SUMMARY ───
console.log('\nSeed complete!');

const goalCount = db.prepare('SELECT COUNT(*) as c FROM goals').get();
const tplCount = db.prepare('SELECT COUNT(*) as c FROM task_templates').get();
const instCount = db.prepare('SELECT COUNT(*) as c FROM task_instances').get();
const completedCount = db.prepare("SELECT COUNT(*) as c FROM task_instances WHERE status = 'completed'").get();
const skippedCount = db.prepare("SELECT COUNT(*) as c FROM task_instances WHERE status = 'skipped'").get();
const pendingCount = db.prepare("SELECT COUNT(*) as c FROM task_instances WHERE status = 'pending'").get();
const ledgerCount = db.prepare('SELECT COUNT(*) as c FROM points_ledger').get();
const balance = db.prepare('SELECT COALESCE(SUM(amount), 0) as total FROM points_ledger').get();
const rewardCount = db.prepare('SELECT COUNT(*) as c FROM rewards').get();

console.log(`  Goals: ${goalCount.c}`);
console.log(`  Templates: ${tplCount.c}`);
console.log(`  Task Instances: ${instCount.c} (${completedCount.c} completed, ${skippedCount.c} skipped, ${pendingCount.c} pending)`);
console.log(`  Ledger entries: ${ledgerCount.c}`);
console.log(`  Points balance: ${balance.total}`);
console.log(`  Rewards: ${rewardCount.c}`);

process.exit(0);
