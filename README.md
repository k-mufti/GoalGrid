# GoalGrid

A fully local, offline-first personal productivity system. Track goals, plan your day, log tasks on a calendar, monitor daily health metrics, and earn rewards — all stored in SQLite on your own machine. No accounts, no cloud, no internet required after setup.

---


## Quick Start

```bash
# Install all dependencies (frontend + backend)
npm install

# Start both servers with one command
npm run dev
```

Open **http://localhost:5173** in your browser.

> Backend runs on `http://localhost:3001`. Both start automatically via `concurrently`.

---

## Requirements

- Node.js 18+
- npm 9+

---

## Project Structure

```
GoalGrid/
├── backend/                  # Node.js + Express API
│   ├── server.js             # Entry point
│   ├── database.js           # SQLite setup + migrations
│   ├── routes/               # API route handlers
│   │   ├── goals.js
│   │   ├── taskTemplates.js
│   │   ├── taskInstances.js
│   │   ├── hourlyLogs.js
│   │   ├── cachedTasks.js
│   │   ├── dailyMetrics.js
│   │   ├── prayerTimes.js
│   │   └── analytics.js
│   └── data/
│       └── goalgrid.db       # SQLite database (auto-created)
├── frontend/                 # React + TypeScript + Vite
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── index.css
│   │   ├── components/
│   │   │   ├── DailyLog.tsx          # Calendar + hourly log
│   │   │   ├── DailyMetricsBar.tsx   # Health bento + prayer tracker
│   │   │   ├── HumanBodyModel.tsx    # 3D rotating body model
│   │   │   ├── SleepPrepPanel.tsx    # Countdown timers
│   │   │   ├── Goals.tsx
│   │   │   ├── GoalDetail.tsx
│   │   │   └── GoalFormModal.tsx
│   │   └── public/
│   │       └── models/malebody.fbx   # 3D body model asset
│   └── package.json
└── package.json              # Root with concurrently dev script
```

---

## Architecture

| Layer | Tech |
|---|---|
| Frontend | React 18 + TypeScript + Vite |
| Backend | Node.js + Express |
| Database | SQLite via `better-sqlite3` |
| 3D Rendering | Three.js + FBXLoader |
| Styling | Vanilla CSS (no framework) |

**All data is stored locally** in `./backend/data/goalgrid.db`. No external services, no telemetry.

---

## Features

### Daily Tab

The main view. Opens to today's date automatically.

**Calendar**
- Hourly log from Fajr to Isha (or 4am–midnight)
- Click any hour row to type notes or drag quick tasks onto it
- Prayer time markers shown inline (fetched from Aladhan API, cached in DB)
- Navigate between days with `‹` / `›` arrows in the header — forward arrow disabled on today
- "GOAL OF TODAY" black box at the top — write your daily intention (saved per date)
- "GOLD OF TODAY" gold box at the bottom — record your win of the day (saved per date)

**Quick Tasks sidebar**
- Colored draggable task chips
- Drag onto any hour to log time
- Reorder by dragging within the sidebar
- Collapsible — collapse state persists across refreshes

**Daily Metrics Bar** (bottom of screen)
- Prayer tracker (F D A M I buttons — tap to mark as done)
- Health bento grid:
  - Water (16-cup tracker)
  - Calories (manual log with +200 quick button)
  - Steps
  - Protein
  - Quran pages
- Rotating 3D male body model (bottom-left, auto-rotates, orbit-draggable)
- Sleep prep timers (bottom-right, fixed to screen edge):
  - Dopamine Detox countdown
  - No Screens Before Bed countdown
  - Intermittent Fast elapsed timer

---

### Goals Tab

- Grid of goal cards with name, type badge, and progress
- Click any goal to open its detail view

**Goal Types**
| Type | Description | Progress |
|---|---|---|
| Milestone | Target-based (e.g. "Lose 20 lbs") | % bar |
| Habit | Frequency-based (e.g. "Exercise 4x/week") | frequency count |
| Project | Task-based (e.g. "Build portfolio") | task count |

**Goal Metrics** (optional per goal)
- `metric_name` — what you're tracking
- `metric_unit` — unit label
- `metric_target` — numeric target
- `metric_period` — daily / weekly / all-time

**Task Templates**
- Each goal has reusable task templates
- Types: Time Block, To-Do, Tracker
- Visibility: Daily, Optional, Flexible
- Supports repeat schedules: Daily, Weekdays, Weekends, MWF, T/Th, Custom
- Tags, points, and optional `feeds_goal_metric` flag

---

## Data Model

### Tables

| Table | Purpose |
|---|---|
| `goals` | Goal definitions |
| `task_templates` | Reusable task blueprints |
| `task_instances` | Daily scheduled tasks |
| `hourly_logs` | Per-hour calendar entries |
| `cached_tasks` | Quick task sidebar chips |
| `daily_metrics` | Health/tracking values per day |
| `prayer_times` | Cached salah times per date |
| `rewards` | Reward definitions |
| `points_ledger` | Points earned/spent log |

### Key Fields

```sql
-- goals
goal_type TEXT          -- 'milestone' | 'habit' | 'project'
metric_name TEXT
metric_unit TEXT
metric_target REAL
metric_period TEXT      -- 'daily' | 'weekly' | 'all-time'
color TEXT
is_health_hub INTEGER

-- task_templates
task_type TEXT          -- 'time_block' | 'todo' | 'tracker'
visibility TEXT         -- 'daily' | 'optional' | 'flexible'
tags TEXT               -- comma-separated
feeds_goal_metric INTEGER
default_duration INTEGER

-- task_instances
date TEXT               -- YYYY-MM-DD
status TEXT             -- 'pending' | 'complete' | 'failed'
```

---

## API Endpoints

All endpoints prefixed with `/api`.

| Method | Path | Description |
|---|---|---|
| GET/POST | `/goals` | List or create goals |
| GET/PUT/DELETE | `/goals/:id` | Get, update, delete goal |
| GET/POST | `/task-templates` | List or create templates |
| GET/PUT/DELETE | `/task-templates/:id` | Get, update, delete template |
| GET/POST | `/task-instances` | List or create instances |
| GET/PUT/DELETE | `/task-instances/:id` | Get, update, delete instance |
| PUT | `/hourly-logs` | Save hourly log entry |
| GET | `/hourly-logs?date=` | Get all entries for a date |
| GET/POST | `/cached-tasks` | List or create quick tasks |
| PUT | `/cached-tasks/reorder` | Reorder quick tasks |
| PUT | `/daily-metrics` | Save a daily metric value |
| GET | `/daily-metrics?date=` | Get all metrics for a date |
| GET | `/prayer-times?date=` | Get prayer times for a date |
| GET | `/analytics` | Summary stats |

---

## Seed Data

```bash
# Minimal seed
node backend/seed-simple.js

# Full dataset (18 goals, 55 templates, 1600+ instances, 30+ tags)
node backend/seed-comprehensive.js
```

---

## UI Design Principles

- **Minimalist, Apple-like** — whitespace, subtle shadows, system fonts
- **Monotone base** — goal colors used as accents only (borders, badges, chips)
- **No emojis** in the UI
- **80% zoom** baked in via `html { font-size: 80% }` for a compact, dense layout
- Rewards tab is the only section with vibrant visuals, sound, and confetti

---

## Local Persistence

| Data | Storage |
|---|---|
| All goals, tasks, metrics | SQLite DB |
| Prayer times | SQLite DB (cached after first fetch) |
| Goal of Today / Gold of Today text | `localStorage` (keyed by date) |
| Quick Tasks collapsed state | `localStorage` |

---

## Constraints

- Runs entirely on `localhost` — no deployment
- No internet required after initial install
- No user accounts or authentication
- Single-user only
