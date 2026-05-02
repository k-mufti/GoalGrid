import { Router } from 'express';
import db from '../database.js';
import { attachInputsToTemplates, replaceTemplateInputs } from '../taskInputUtils.js';

const router = Router();

router.get('/', (req, res) => {
  const { goal_id } = req.query;
  if (goal_id) {
    const templates = attachInputsToTemplates(db.prepare(
      'SELECT * FROM task_templates WHERE goal_id = ? ORDER BY (sort_order IS NULL) ASC, sort_order ASC, start_time IS NULL, start_time, created_at DESC'
    ).all(goal_id));
    return res.json(templates);
  }
  const templates = attachInputsToTemplates(db.prepare(
    'SELECT * FROM task_templates ORDER BY (sort_order IS NULL) ASC, sort_order ASC, start_time IS NULL, start_time, created_at DESC'
  ).all());
  res.json(templates);
});

router.get('/:id', (req, res) => {
  const template = attachInputsToTemplates(
    db.prepare('SELECT * FROM task_templates WHERE id = ?').all(req.params.id)
  )[0];
  if (!template) return res.status(404).json({ error: 'Template not found' });
  res.json(template);
});

router.post('/', (req, res) => {
  const { goal_id, title, start_time, end_time, points, is_repeating, repeat_days, contributes_value, task_type, visibility, default_duration, feeds_goal_metric, tags, inputs } = req.body;
  if (!goal_id || !title) {
    return res.status(400).json({ error: 'goal_id, title are required' });
  }
  const tt = task_type || 'todo';
  const vis = visibility || 'daily';
  try {
    const nextSortOrder = db.prepare(
      'SELECT COALESCE(MAX(sort_order), -1) + 1 as n FROM task_templates WHERE goal_id = ?'
    ).get(goal_id).n;
    const createTemplate = db.prepare(
      'INSERT INTO task_templates (goal_id, title, start_time, end_time, points, is_repeating, repeat_days, contributes_value, task_type, visibility, default_duration, feeds_goal_metric, tags, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );

    const tx = db.transaction(() => {
      const result = createTemplate.run(
        goal_id,
        title,
        start_time,
        end_time,
        tt === 'time-block' ? 0 : (points || 10),
        is_repeating ? 1 : 0,
        repeat_days || '',
        contributes_value != null ? contributes_value : null,
        tt,
        vis,
        default_duration || null,
        feeds_goal_metric ? 1 : 0,
        tags || '',
        nextSortOrder
      );
      replaceTemplateInputs(result.lastInsertRowid, inputs);
      return result.lastInsertRowid;
    });

    const templateId = tx();
    const template = attachInputsToTemplates(
      db.prepare('SELECT * FROM task_templates WHERE id = ?').all(templateId)
    )[0];
    res.status(201).json(template);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

router.post('/reorder', (req, res) => {
  const { goal_id, template_ids } = req.body || {};
  if (typeof goal_id !== 'number') {
    return res.status(400).json({ error: 'goal_id must be a number' });
  }
  if (!Array.isArray(template_ids) || template_ids.some(id => typeof id !== 'number')) {
    return res.status(400).json({ error: 'template_ids must be an array of numbers' });
  }

  const ownedCount = db.prepare(
    `SELECT COUNT(*) as count
     FROM task_templates
     WHERE goal_id = ?
       AND id IN (${template_ids.map(() => '?').join(',') || 'NULL'})`
  ).get(goal_id, ...template_ids).count;

  if (ownedCount !== template_ids.length) {
    return res.status(400).json({ error: 'All templates must belong to the selected goal' });
  }

  const update = db.prepare(
    'UPDATE task_templates SET sort_order = ? WHERE id = ? AND goal_id = ?'
  );
  const tx = db.transaction((ids) => {
    ids.forEach((id, idx) => update.run(idx, id, goal_id));
  });
  tx(template_ids);

  res.json({ success: true });
});

router.put('/:id', (req, res) => {
  const { title, start_time, end_time, points, is_repeating, repeat_days, contributes_value, task_type, visibility, default_duration, feeds_goal_metric, tags, inputs } = req.body;
  const existing = db.prepare('SELECT * FROM task_templates WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Template not found' });

  try {
    const tx = db.transaction(() => {
      db.prepare(
        'UPDATE task_templates SET title = ?, start_time = ?, end_time = ?, points = ?, is_repeating = ?, repeat_days = ?, contributes_value = ?, task_type = ?, visibility = ?, default_duration = ?, feeds_goal_metric = ?, tags = ? WHERE id = ?'
      ).run(
        title !== undefined ? title : existing.title,
        start_time !== undefined ? start_time : existing.start_time,
        end_time !== undefined ? end_time : existing.end_time,
        points !== undefined ? points : existing.points,
        is_repeating !== undefined ? (is_repeating ? 1 : 0) : existing.is_repeating,
        repeat_days !== undefined ? repeat_days : existing.repeat_days,
        contributes_value !== undefined ? contributes_value : existing.contributes_value,
        task_type !== undefined ? task_type : existing.task_type,
        visibility !== undefined ? visibility : existing.visibility,
        default_duration !== undefined ? default_duration : existing.default_duration,
        feeds_goal_metric !== undefined ? (feeds_goal_metric ? 1 : 0) : existing.feeds_goal_metric,
        tags !== undefined ? tags : existing.tags,
        req.params.id
      );
      if (inputs !== undefined) {
        replaceTemplateInputs(req.params.id, inputs);
      }
    });

    tx();
    const template = attachInputsToTemplates(
      db.prepare('SELECT * FROM task_templates WHERE id = ?').all(req.params.id)
    )[0];
    res.json(template);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : String(error) });
  }
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM task_templates WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
