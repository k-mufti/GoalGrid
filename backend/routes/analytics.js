import { Router } from 'express';
import db from '../database.js';
import { formatLocalDate } from '../dateUtils.js';

const router = Router();

router.get('/', (req, res) => {
  const today = formatLocalDate(new Date());

  // ─── UNIFIED STREAK (at least 1 completed task that day) ───
  // Current streak: walk backwards from today
  let currentStreak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = formatLocalDate(d);
    const row = db.prepare(
      "SELECT COUNT(*) as c FROM task_instances WHERE scheduled_date = ? AND status = 'completed'"
    ).get(dateStr);
    if (row.c > 0) {
      currentStreak++;
    } else if (i === 0) {
      // Today: no completed tasks yet — don't break, skip
      continue;
    } else {
      break;
    }
  }

  // Longest streak: scan all completed dates
  const allDates = db.prepare(
    "SELECT DISTINCT scheduled_date FROM task_instances WHERE status = 'completed' ORDER BY scheduled_date ASC"
  ).all().map(r => r.scheduled_date);
  let longestStreak = 0;
  let tempStreak = 0;
  for (let i = 0; i < allDates.length; i++) {
    if (i === 0) {
      tempStreak = 1;
    } else {
      const prev = new Date(allDates[i - 1] + 'T00:00:00');
      const curr = new Date(allDates[i] + 'T00:00:00');
      const diffDays = Math.round((curr - prev) / 86400000);
      if (diffDays === 1) {
        tempStreak++;
      } else {
        if (tempStreak > longestStreak) longestStreak = tempStreak;
        tempStreak = 1;
      }
    }
  }
  if (tempStreak > longestStreak) longestStreak = tempStreak;

  // ─── HEATMAP DATA (last 52 weeks = 364 days) ───
  const heatmap = [];
  for (let i = 363; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = formatLocalDate(d);

    const row = db.prepare(
      "SELECT COUNT(*) as c FROM task_instances WHERE scheduled_date = ? AND status = 'completed'"
    ).get(dateStr);

    heatmap.push({
      date: dateStr,
      count: row.c,
      day: d.getDay(), // 0=Sun, 6=Sat
    });
  }

  // ─── WEEKLY GOAL BREAKDOWN (stacked bar, aligned with heatmap weeks) ───
  const goals = db.prepare('SELECT id, name, color FROM goals ORDER BY created_at DESC').all();

  // Build week start dates from heatmap data (group by week)
  const weekStartDates = [];
  for (let i = 0; i < heatmap.length; i++) {
    const day = heatmap[i];
    const remapped = day.day === 0 ? 6 : day.day - 1; // Mon=0
    if (remapped === 0) {
      weekStartDates.push(day.date);
    } else if (i === 0) {
      weekStartDates.push(day.date); // first partial week
    }
  }

  const goalBreakdown = weekStartDates.map((weekStart, idx) => {
    // Week end is next week start - 1, or today for last week
    const weekEnd = idx < weekStartDates.length - 1
      ? (() => { const d = new Date(weekStartDates[idx + 1] + 'T00:00:00'); d.setDate(d.getDate() - 1); return formatLocalDate(d); })()
      : today;

    const perGoal = {};
    for (const g of goals) {
      const row = db.prepare(
        "SELECT COUNT(*) as c FROM task_instances WHERE goal_id = ? AND scheduled_date >= ? AND scheduled_date <= ? AND status = 'completed'"
      ).get(g.id, weekStart, weekEnd);
      perGoal[g.id] = row.c;
    }
    return { weekStart, ...perGoal };
  });

  // ─── SUMMARY STATS ───
  const totalCompleted = db.prepare(
    "SELECT COUNT(*) as c FROM task_instances WHERE status = 'completed'"
  ).get();

  const totalPoints = db.prepare(
    "SELECT COALESCE(SUM(amount), 0) as total FROM points_ledger WHERE amount > 0"
  ).get();

  const activeGoals = db.prepare(
    "SELECT COUNT(*) as c FROM goals"
  ).get();

  // Best day: most completed tasks in a single day
  const bestDay = db.prepare(
    "SELECT scheduled_date, COUNT(*) as c FROM task_instances WHERE status = 'completed' GROUP BY scheduled_date ORDER BY c DESC LIMIT 1"
  ).get();

  res.json({
    currentStreak,
    longestStreak,
    heatmap,
    goals: goals.map(g => ({ id: g.id, name: g.name, color: g.color })),
    goalBreakdown,
    stats: {
      totalCompleted: totalCompleted.c,
      totalPoints: totalPoints.total,
      activeGoals: activeGoals.c,
      bestDay: bestDay ? { date: bestDay.scheduled_date, count: bestDay.c } : null,
    },
  });
});

export default router;
