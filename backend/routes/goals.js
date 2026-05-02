import { Router } from 'express';
import db from '../database.js';
import { formatLocalDate } from '../dateUtils.js';

const router = Router();

function lastNDates(count) {
  const dates = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dates.push(formatLocalDate(d));
  }
  return dates;
}

function buildGoalMetricSeries(goal, dates) {
  const byKey = new Map();
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];
  const indexByDate = new Map(dates.map((date, idx) => [date, idx]));

  const numericInputRows = db.prepare(`
    SELECT
      tii.template_input_id as key_id,
      tii.label,
      tii.unit,
      CASE
        WHEN tii.feeds_goal_metric = 1 THEN 1
        WHEN COALESCE(tt.feeds_goal_metric, 0) = 1
          AND (
            SELECT COUNT(*)
            FROM task_instance_inputs tii_count
            WHERE tii_count.task_instance_id = ti.id
              AND tii_count.input_type = 'number'
              AND tii_count.value_number IS NOT NULL
          ) = 1
        THEN 1
        ELSE 0
      END as feeds_goal_metric,
      COALESCE(tt.title, ti.title) as task_title,
      ti.scheduled_date,
      SUM(tii.value_number) as total
    FROM task_instance_inputs tii
    JOIN task_instances ti ON tii.task_instance_id = ti.id
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
    WHERE ti.goal_id = ?
      AND (ti.status = 'completed' OR ti.task_type = 'tracker')
      AND tii.input_type = 'number'
      AND tii.value_number IS NOT NULL
      AND ti.scheduled_date >= ?
      AND ti.scheduled_date <= ?
    GROUP BY key_id, tii.label, tii.unit, tii.feeds_goal_metric, task_title, ti.scheduled_date
    ORDER BY tii.feeds_goal_metric DESC, task_title ASC, tii.label ASC
  `).all(goal.id, startDate, endDate);

  for (const row of numericInputRows) {
    const key = `input-${row.key_id}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        task_title: row.task_title,
        label: row.label,
        display_label: row.task_title === row.label ? row.label : `${row.task_title} - ${row.label}`,
        unit: row.unit || '',
        is_primary_metric: !!row.feeds_goal_metric,
        data: Array(dates.length).fill(0),
      });
    }
    const idx = indexByDate.get(row.scheduled_date);
    if (idx !== undefined) {
      byKey.get(key).data[idx] = Number(row.total || 0);
    }
  }

  const legacyRows = db.prepare(`
    SELECT
      COALESCE(ti.template_id, ti.id) as key_id,
      COALESCE(tt.title, ti.title) as task_title,
      COALESCE(tt.feeds_goal_metric, 0) as feeds_goal_metric,
      ti.scheduled_date,
      SUM(ti.contributes_value) as total
    FROM task_instances ti
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
    WHERE ti.goal_id = ?
      AND (ti.status = 'completed' OR ti.task_type = 'tracker')
      AND ti.contributes_value IS NOT NULL
      AND ti.scheduled_date >= ?
      AND ti.scheduled_date <= ?
      AND NOT EXISTS (
        SELECT 1
        FROM task_instance_inputs tii
        WHERE tii.task_instance_id = ti.id
          AND tii.input_type = 'number'
      )
    GROUP BY key_id, task_title, feeds_goal_metric, ti.scheduled_date
    ORDER BY feeds_goal_metric DESC, task_title ASC
  `).all(goal.id, startDate, endDate);

  for (const row of legacyRows) {
    const key = `legacy-${row.key_id}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        key,
        task_title: row.task_title,
        label: row.task_title,
        display_label: row.task_title,
        unit: '',
        is_primary_metric: !!row.feeds_goal_metric,
        data: Array(dates.length).fill(0),
      });
    }
    const idx = indexByDate.get(row.scheduled_date);
    if (idx !== undefined) {
      byKey.get(key).data[idx] = Number(row.total || 0);
    }
  }

  return Array.from(byKey.values());
}

function calcStreak(goalId) {
  // Get distinct dates with tasks for this goal, ordered descending
  const rows = db.prepare(`
    SELECT scheduled_date, 
           COUNT(*) as total, 
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as done
    FROM task_instances 
    WHERE goal_id = ? 
    GROUP BY scheduled_date 
    ORDER BY scheduled_date DESC
  `).all(goalId);

  let streak = 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Walk backwards day by day
  let checkDate = new Date(today);

  for (let i = 0; i < 365; i++) {
    const dateStr = checkDate.toISOString().split('T')[0];
    const localDateStr = formatLocalDate(checkDate);
    const row = rows.find(r => r.scheduled_date === localDateStr);

    if (row && row.total > 0 && row.done > 0) {
      streak++;
    } else if (i === 0) {
      // Today has no completed tasks yet — don't break, just skip today
    } else {
      break;
    }

    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

router.get('/', (req, res) => {
  const today = formatLocalDate(new Date());
  const last7Dates = lastNDates(7);
  const goals = db.prepare(
    'SELECT * FROM goals ORDER BY (sort_order IS NULL) ASC, sort_order ASC, created_at DESC'
  ).all();
  const enriched = goals.map(goal => {
    const planned = db.prepare(
      'SELECT COUNT(*) as count FROM task_instances WHERE goal_id = ? AND scheduled_date = ?'
    ).get(goal.id, today);
    const completed = db.prepare(
      "SELECT COUNT(*) as count FROM task_instances WHERE goal_id = ? AND scheduled_date = ? AND status = 'completed'"
    ).get(goal.id, today);
    const primaryInputTotal = db.prepare(`
      SELECT COALESCE(SUM(tii.value_number), 0) as total
      FROM task_instance_inputs tii
      JOIN task_instances ti ON tii.task_instance_id = ti.id
      WHERE ti.goal_id = ?
        AND (ti.status = 'completed' OR ti.task_type = 'tracker')
        AND tii.input_type = 'number'
        AND tii.feeds_goal_metric = 1
        AND tii.value_number IS NOT NULL
    `).get(goal.id).total;
    const legacyMetricTotal = db.prepare(`
      SELECT COALESCE(SUM(ti.contributes_value), 0) as total
      FROM task_instances ti
      LEFT JOIN task_templates tt ON ti.template_id = tt.id
      WHERE ti.goal_id = ?
        AND (ti.status = 'completed' OR ti.task_type = 'tracker')
        AND ti.contributes_value IS NOT NULL
        AND COALESCE(tt.feeds_goal_metric, 0) = 1
        AND NOT EXISTS (
          SELECT 1 FROM task_instance_inputs tii
          WHERE tii.task_instance_id = ti.id
            AND tii.input_type = 'number'
            AND tii.feeds_goal_metric = 1
        )
    `).get(goal.id).total;
    const progress_current = Number(primaryInputTotal || 0) + Number(legacyMetricTotal || 0);

    // Period progress (daily or weekly) for forever goals
    let progress_period = null;
    if (goal.metric_period === 'daily') {
      const dailyPrimary = db.prepare(`
        SELECT COALESCE(SUM(tii.value_number), 0) as total
        FROM task_instance_inputs tii
        JOIN task_instances ti ON tii.task_instance_id = ti.id
        WHERE ti.goal_id = ?
          AND ti.scheduled_date = ?
          AND (ti.status = 'completed' OR ti.task_type = 'tracker')
          AND tii.input_type = 'number'
          AND tii.feeds_goal_metric = 1
          AND tii.value_number IS NOT NULL
      `).get(goal.id, today).total;
      const dailyLegacy = db.prepare(`
        SELECT COALESCE(SUM(ti.contributes_value), 0) as total
        FROM task_instances ti
        LEFT JOIN task_templates tt ON ti.template_id = tt.id
        WHERE ti.goal_id = ?
          AND ti.scheduled_date = ?
          AND (ti.status = 'completed' OR ti.task_type = 'tracker')
          AND ti.contributes_value IS NOT NULL
          AND COALESCE(tt.feeds_goal_metric, 0) = 1
          AND NOT EXISTS (
            SELECT 1 FROM task_instance_inputs tii
            WHERE tii.task_instance_id = ti.id
              AND tii.input_type = 'number'
              AND tii.feeds_goal_metric = 1
          )
      `).get(goal.id, today).total;
      progress_period = Number(dailyPrimary || 0) + Number(dailyLegacy || 0);
    } else if (goal.metric_period === 'weekly') {
      const d = new Date(today);
      const dayOfWeek = d.getDay();
      const weekStart = new Date(d);
      weekStart.setDate(d.getDate() - dayOfWeek);
      const weekStartStr = formatLocalDate(weekStart);
      const weeklyPrimary = db.prepare(`
        SELECT COALESCE(SUM(tii.value_number), 0) as total
        FROM task_instance_inputs tii
        JOIN task_instances ti ON tii.task_instance_id = ti.id
        WHERE ti.goal_id = ?
          AND ti.scheduled_date >= ?
          AND ti.scheduled_date <= ?
          AND (ti.status = 'completed' OR ti.task_type = 'tracker')
          AND tii.input_type = 'number'
          AND tii.feeds_goal_metric = 1
          AND tii.value_number IS NOT NULL
      `).get(goal.id, weekStartStr, today).total;
      const weeklyLegacy = db.prepare(`
        SELECT COALESCE(SUM(ti.contributes_value), 0) as total
        FROM task_instances ti
        LEFT JOIN task_templates tt ON ti.template_id = tt.id
        WHERE ti.goal_id = ?
          AND ti.scheduled_date >= ?
          AND ti.scheduled_date <= ?
          AND (ti.status = 'completed' OR ti.task_type = 'tracker')
          AND ti.contributes_value IS NOT NULL
          AND COALESCE(tt.feeds_goal_metric, 0) = 1
          AND NOT EXISTS (
            SELECT 1 FROM task_instance_inputs tii
            WHERE tii.task_instance_id = ti.id
              AND tii.input_type = 'number'
              AND tii.feeds_goal_metric = 1
          )
      `).get(goal.id, weekStartStr, today).total;
      progress_period = Number(weeklyPrimary || 0) + Number(weeklyLegacy || 0);
    }

    // Sparkline: completed task counts for last 7 days
    const sparkline = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = formatLocalDate(d);
      const row = db.prepare(
        "SELECT COUNT(*) as c FROM task_instances WHERE goal_id = ? AND scheduled_date = ? AND status = 'completed'"
      ).get(goal.id, dateStr);
      sparkline.push(row.c);
    }

    const metric_series = buildGoalMetricSeries(goal, last7Dates);

    return {
      ...goal,
      today_planned: planned.count,
      today_completed: completed.count,
      streak: calcStreak(goal.id),
      progress_current,
      progress_period,
      sparkline,
      metric_series,
    };
  });
  res.json(enriched);
});

router.post('/reorder', (req, res) => {
  const { goal_ids } = req.body || {};
  if (!Array.isArray(goal_ids) || goal_ids.some(id => typeof id !== 'number')) {
    return res.status(400).json({ error: 'goal_ids must be an array of numbers' });
  }

  const update = db.prepare('UPDATE goals SET sort_order = ?, updated_at = datetime(\'now\') WHERE id = ?');
  const tx = db.transaction((ids) => {
    ids.forEach((id, idx) => update.run(idx, id));
  });
  tx(goal_ids);

  res.json({ success: true });
});

router.get('/:id', (req, res) => {
  const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id);
  if (!goal) return res.status(404).json({ error: 'Goal not found' });
  res.json(goal);
});

router.post('/', (req, res) => {
  const { name, type, color, target_date, urgency, notes, is_measurable, target_value, target_unit, measurable_period, goal_type, metric_name, metric_unit, metric_target, metric_period, is_health_hub } = req.body;
  if (!name || !type) return res.status(400).json({ error: 'name and type are required' });
  const nextSortOrder = db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 as n FROM goals').get().n;
  const createGoal = db.prepare(
    'INSERT INTO goals (name, type, color, target_date, urgency, notes, is_measurable, target_value, target_unit, measurable_period, goal_type, metric_name, metric_unit, metric_target, metric_period, is_health_hub, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const clearHealthHub = db.prepare('UPDATE goals SET is_health_hub = 0 WHERE id != ?');
  const goalId = db.transaction(() => {
    const result = createGoal.run(
      name, type, color || '#007bff', target_date || null, urgency || null, notes || '', is_measurable ? 1 : 0, target_value || null, target_unit || '', measurable_period || null, goal_type || 'habit', metric_name || null, metric_unit || null, metric_target || null, metric_period || null, is_health_hub ? 1 : 0, nextSortOrder
    );
    if (is_health_hub) {
      clearHealthHub.run(result.lastInsertRowid);
    }
    return result.lastInsertRowid;
  })();
  const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(goalId);
  res.status(201).json(goal);
});

router.put('/:id', (req, res) => {
  const { name, type, color, target_date, urgency, notes, is_measurable, target_value, target_unit, measurable_period, goal_type, metric_name, metric_unit, metric_target, metric_period, is_health_hub } = req.body;
  const updateGoal = db.prepare(
    "UPDATE goals SET name = ?, type = ?, color = ?, target_date = ?, urgency = ?, notes = ?, is_measurable = ?, target_value = ?, target_unit = ?, measurable_period = ?, goal_type = ?, metric_name = ?, metric_unit = ?, metric_target = ?, metric_period = ?, is_health_hub = ?, updated_at = datetime('now') WHERE id = ?"
  );
  const clearHealthHub = db.prepare('UPDATE goals SET is_health_hub = 0 WHERE id != ?');
  db.transaction(() => {
    updateGoal.run(
      name, type, color, target_date || null, urgency || null, notes || '', is_measurable ? 1 : 0, target_value || null, target_unit || '', measurable_period || null, goal_type || 'habit', metric_name || null, metric_unit || null, metric_target || null, metric_period || null, is_health_hub ? 1 : 0, req.params.id
    );
    if (is_health_hub) {
      clearHealthHub.run(req.params.id);
    }
  })();
  const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id);
  if (!goal) return res.status(404).json({ error: 'Goal not found' });
  res.json(goal);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM goals WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
