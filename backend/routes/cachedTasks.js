import { Router } from 'express';
import db from '../database.js';

const router = Router();

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM cached_tasks ORDER BY sort_order IS NULL, sort_order, created_at').all();
  res.json(rows);
});

router.put('/reorder', (req, res) => {
  const items = req.body; // [{id, sort_order}]
  if (!Array.isArray(items)) return res.status(400).json({ error: 'array required' });
  const stmt = db.prepare('UPDATE cached_tasks SET sort_order = ? WHERE id = ?');
  const tx = db.transaction(() => { items.forEach(({ id, sort_order }) => stmt.run(sort_order, id)); });
  tx();
  res.json({ success: true });
});

router.post('/', (req, res) => {
  const { title, color } = req.body || {};
  if (!title || !title.trim()) return res.status(400).json({ error: 'title required' });
  const maxRow = db.prepare('SELECT COALESCE(MAX(sort_order), -1) AS m FROM cached_tasks').get();
  const info = db.prepare('INSERT INTO cached_tasks (title, color, sort_order) VALUES (?, ?, ?)').run(title.trim(), color || '#6366f1', maxRow.m + 1);
  const row = db.prepare('SELECT * FROM cached_tasks WHERE id = ?').get(info.lastInsertRowid);
  res.json(row);
});

router.put('/:id', (req, res) => {
  const { title, color } = req.body || {};
  if (!title || !title.trim()) return res.status(400).json({ error: 'title required' });
  db.prepare('UPDATE cached_tasks SET title = ?, color = ? WHERE id = ?').run(title.trim(), color || '#6366f1', req.params.id);
  const row = db.prepare('SELECT * FROM cached_tasks WHERE id = ?').get(req.params.id);
  res.json(row);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM cached_tasks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

export default router;
