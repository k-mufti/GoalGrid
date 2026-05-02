import { Router } from 'express';
import db from '../database.js';
import {
  attachInputsToInstances,
  cloneTemplateInputsToInstance,
  getMissingRequiredInputs,
  getPrimaryMetricValue,
  updateTaskInstanceInputValues,
} from '../taskInputUtils.js';

const router = Router();
const TRACKER_DECIMAL_PRECISION = 6;

function sanitizeTrackerValue(value) {
  if (!Number.isFinite(value)) return 0;
  return Number.parseFloat(value.toFixed(TRACKER_DECIMAL_PRECISION));
}

router.get('/', (req, res) => {
  const { date, goal_id } = req.query;
  let query = `
    SELECT
      ti.*,
      g.color as goal_color,
      g.name as goal_name,
      COALESCE(tt.feeds_goal_metric, 0) as template_feeds_goal_metric
    FROM task_instances ti
    JOIN goals g ON ti.goal_id = g.id
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
  `;
  const params = [];
  const conditions = [];

  if (date) {
    conditions.push('ti.scheduled_date = ?');
    params.push(date);
  }
  if (goal_id) {
    conditions.push('ti.goal_id = ?');
    params.push(goal_id);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  query += ' ORDER BY ti.start_time IS NULL, ti.start_time';

  const instances = attachInputsToInstances(db.prepare(query).all(...params));
  res.json(instances);
});

router.get('/:id', (req, res) => {
  const instance = attachInputsToInstances(db.prepare(
    `SELECT
      ti.*,
      g.color as goal_color,
      g.name as goal_name,
      COALESCE(tt.feeds_goal_metric, 0) as template_feeds_goal_metric
    FROM task_instances ti
    JOIN goals g ON ti.goal_id = g.id
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
    WHERE ti.id = ?`
  ).all(req.params.id))[0];
  if (!instance) return res.status(404).json({ error: 'Instance not found' });
  res.json(instance);
});

router.post('/', (req, res) => {
  const { template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, task_type, visibility, tags } = req.body;
  if (!goal_id || !title || !scheduled_date) {
    return res.status(400).json({ error: 'goal_id, title, scheduled_date are required' });
  }
  const tt = task_type || 'todo';
  const vis = visibility || 'daily';
  const createInstance = db.prepare(
    'INSERT INTO task_instances (template_id, goal_id, title, scheduled_date, start_time, end_time, points, contributes_value, task_type, visibility, tags) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const instanceId = db.transaction(() => {
    const result = createInstance.run(
      template_id || null,
      goal_id,
      title,
      scheduled_date,
      start_time,
      end_time,
      tt === 'time-block' ? 0 : (points || 10),
      contributes_value != null ? contributes_value : null,
      tt,
      vis,
      tags || ''
    );
    if (template_id) cloneTemplateInputsToInstance(template_id, result.lastInsertRowid);
    return result.lastInsertRowid;
  })();
  const instance = attachInputsToInstances(db.prepare(
    `SELECT
      ti.*,
      g.color as goal_color,
      g.name as goal_name,
      COALESCE(tt.feeds_goal_metric, 0) as template_feeds_goal_metric
    FROM task_instances ti
    JOIN goals g ON ti.goal_id = g.id
    LEFT JOIN task_templates tt ON ti.template_id = tt.id
    WHERE ti.id = ?`
  ).all(instanceId))[0];
  res.status(201).json(instance);
});

// Increment tracker value
router.post('/:id/increment', (req, res) => {
  const { amount } = req.body;
  const existing = db.prepare('SELECT * FROM task_instances WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Instance not found' });
  if (existing.task_type !== 'tracker') return res.status(400).json({ error: 'Only trackers can be incremented' });
  const nextValue = (existing.contributes_value || 0) + (amount || 1);
  const newValue = sanitizeTrackerValue(nextValue);
  db.prepare('UPDATE task_instances SET contributes_value = ? WHERE id = ?').run(newValue, req.params.id);
  const instance = db.prepare(
    'SELECT ti.*, g.color as goal_color, g.name as goal_name FROM task_instances ti JOIN goals g ON ti.goal_id = g.id WHERE ti.id = ?'
  ).get(req.params.id);
  res.json(instance);
});

router.put('/:id', (req, res) => {
  const { title, start_time, end_time, points, status, contributes_value, input_values } = req.body;
  const existing = db.prepare('SELECT * FROM task_instances WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Instance not found' });

  const wasCompleted = existing.status === 'completed';
  const nextStatus = status !== undefined ? status : existing.status;
  const nowCompleted = nextStatus === 'completed';

  try {
    const tx = db.transaction(() => {
      if (Array.isArray(input_values)) {
        updateTaskInstanceInputValues(req.params.id, input_values);
      }

      if (nowCompleted) {
        const missingInputs = getMissingRequiredInputs(req.params.id);
        if (missingInputs.length > 0) {
          throw new Error(`Missing required inputs: ${missingInputs.map(input => input.label).join(', ')}`);
        }
      }

      const primaryMetricValue = getPrimaryMetricValue(req.params.id);
      const nextContributesValue = primaryMetricValue ?? (
        contributes_value !== undefined ? contributes_value : existing.contributes_value
      );

      db.prepare(
        'UPDATE task_instances SET title = ?, start_time = ?, end_time = ?, points = ?, status = ?, contributes_value = ? WHERE id = ?'
      ).run(
        title !== undefined ? title : existing.title,
        start_time !== undefined ? start_time : existing.start_time,
        end_time !== undefined ? end_time : existing.end_time,
        points !== undefined ? points : existing.points,
        nextStatus,
        nextContributesValue,
        req.params.id
      );

      if (!wasCompleted && nowCompleted) {
        const pts = points !== undefined ? points : existing.points;
        db.prepare(
          'INSERT INTO points_ledger (amount, reason, task_instance_id) VALUES (?, ?, ?)'
        ).run(pts, `Completed: ${title !== undefined ? title : existing.title}`, req.params.id);
      } else if (wasCompleted && !nowCompleted) {
        db.prepare('DELETE FROM points_ledger WHERE task_instance_id = ?').run(req.params.id);
      }
    });

    tx();

    const instance = attachInputsToInstances(db.prepare(
      `SELECT
        ti.*,
        g.color as goal_color,
        g.name as goal_name,
        COALESCE(tt.feeds_goal_metric, 0) as template_feeds_goal_metric
      FROM task_instances ti
      JOIN goals g ON ti.goal_id = g.id
      LEFT JOIN task_templates tt ON ti.template_id = tt.id
      WHERE ti.id = ?`
    ).all(req.params.id))[0];
    res.json(instance);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM points_ledger WHERE task_instance_id = ?').run(req.params.id);
  db.prepare('DELETE FROM task_instances WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
