import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET /api/daily-metrics?date=YYYY-MM-DD
router.get('/', (req, res) => {
  const date = req.query.date;
  if (!date) return res.status(400).json({ error: 'date required' });
  const rows = db.prepare('SELECT metric_key, value_number, value_bool FROM daily_metrics WHERE log_date = ?').all(date);
  res.json(rows);
});

// PUT /api/daily-metrics  { date, metric_key, value_number?, value_bool? }
router.put('/', (req, res) => {
  const { date, metric_key, value_number, value_bool } = req.body || {};
  if (!date || !metric_key) return res.status(400).json({ error: 'date and metric_key required' });
  db.prepare(`
    INSERT INTO daily_metrics (log_date, metric_key, value_number, value_bool, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(log_date, metric_key) DO UPDATE SET
      value_number = excluded.value_number,
      value_bool = excluded.value_bool,
      updated_at = excluded.updated_at
  `).run(
    date,
    metric_key,
    value_number === undefined || value_number === null ? null : Number(value_number),
    value_bool === undefined || value_bool === null ? null : (value_bool ? 1 : 0)
  );
  res.json({ success: true });
});

export default router;
