import { Router } from 'express';
import db from '../database.js';

const router = Router();

const CITY    = 'Willowbrook';
const COUNTRY = 'US';
const STATE   = 'IL';
const METHOD  = 2; // ISNA

async function fetchFromAladhan(date) {
  const url = `https://api.aladhan.com/v1/timingsByCity/${date}?city=${CITY}&country=${COUNTRY}&state=${STATE}&method=${METHOD}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Aladhan error: ${res.status}`);
  const json = await res.json();
  const t = json.data.timings;
  return {
    fajr:    t.Fajr,
    dhuhr:   t.Dhuhr,
    asr:     t.Asr,
    maghrib: t.Maghrib,
    isha:    t.Isha,
  };
}

// GET /api/prayer-times?date=YYYY-MM-DD
router.get('/', async (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);

  // Return cached if exists
  const cached = db.prepare('SELECT * FROM prayer_times WHERE log_date = ?').get(date);
  if (cached) {
    return res.json({ date, fajr: cached.fajr, dhuhr: cached.dhuhr, asr: cached.asr, maghrib: cached.maghrib, isha: cached.isha });
  }

  // Fetch from Aladhan
  try {
    const times = await fetchFromAladhan(date);
    db.prepare(`
      INSERT OR REPLACE INTO prayer_times (log_date, fajr, dhuhr, asr, maghrib, isha)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(date, times.fajr, times.dhuhr, times.asr, times.maghrib, times.isha);
    res.json({ date, ...times });
  } catch (e) {
    console.error('Prayer times fetch failed:', e.message);
    res.status(502).json({ error: 'Could not fetch prayer times' });
  }
});

export default router;
