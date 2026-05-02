import { Router } from 'express';
import db from '../database.js';

const router = Router();

// GET /api/hourly-logs?date=YYYY-MM-DD
router.get('/', (req, res) => {
  const date = req.query.date;
  if (!date) return res.status(400).json({ error: 'date is required' });
  const rows = db.prepare('SELECT hour, text FROM hourly_logs WHERE log_date = ? ORDER BY hour').all(date);
  res.json(rows);
});

// PUT /api/hourly-logs  { date, hour, text }
router.put('/', (req, res) => {
  const { date, hour, text } = req.body || {};
  if (!date || hour === undefined || hour === null) {
    return res.status(400).json({ error: 'date and hour required' });
  }
  const h = Number(hour);
  if (!Number.isInteger(h) || h < 0 || h > 23) {
    return res.status(400).json({ error: 'hour must be 0-23' });
  }
  db.prepare(`
    INSERT INTO hourly_logs (log_date, hour, text, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(log_date, hour) DO UPDATE SET
      text = excluded.text,
      updated_at = excluded.updated_at
  `).run(date, h, text || '');
  res.json({ success: true });
});

export default router;
