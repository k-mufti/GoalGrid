# GoalGrid Project Contract

## NON-NEGOTIABLE REQUIREMENTS

### Core Architecture

* **LOCAL-ONLY** web app running on laptop via http://localhost:5173
* **OFFLINE** functionality after initial install
* **SQLite database** at ./data/goalgrid.db (NOT localStorage as primary storage)
* **NO auth, accounts, cloud, or deployment**
* **Single-user only**

---

### Tech Stack (REQUIRED)

* **Frontend**: React + TypeScript + Vite (served on http://localhost:5173)
* **Backend**: Node.js + Express (or Fastify) on http://localhost:3001
* **Database**: SQLite using better-sqlite3 (preferred) OR sqlite3 OR Prisma
* **Development**: Both frontend + backend with ONE command using concurrently

  * `npm install`
  * `npm run dev`

---

### Navigation & Layout (EXACT)

The app has exactly **3 tabs**, in this order:

1. Calendar
2. Goals
3. Rewards

**No extra tabs. No extra pages outside these flows besides modals/detail panels.**

---

### ABSOLUTE UI STYLE RULES (NON-NEGOTIABLE)

* **NO emojis** in the UI
* **NO "generic bootstrap-looking"** default containers
* No tacky gradients
* Calendar + Goals tabs must be minimalist, Apple-like, monotone, with whitespace and subtle shadows
* Goal colors are accents only (borders, badges, calendar blocks)
* Rewards tab is the ONLY place for flashy visuals + sound
* Overall design must feel polished and premium

---

### Product Behavior (CORE IDEA)

* Goals are created once and persist
* Each day, user plans tasks per goal
* Tasks:

  * Are color-coded by goal
  * Have optional time ranges
  * Become calendar events
* Completing tasks awards points

---

## NEW FEATURES IMPLEMENTED

### Goal Type System

**Goal Types:**

* Milestone → Target-based (e.g., Lose 20 lbs)
* Habit → Frequency-based (e.g., Exercise 4x/week)
* Project → Task-based (e.g., Build portfolio)

**Goal Metrics:**

* `metric_name`
* `metric_unit`
* `metric_target`
* `metric_period` (daily, weekly, all-time)

Displays:

* Milestone → %
* Habit → frequency
* Project → task count

---

### Task Categorization System

**Task Types:**

* Time Block (scheduled)
* To-Do (no time)
* Tracker (incrementable)

**Visibility:**

* Daily
* Optional
* Flexible (drag into calendar)

**Features:**

* Tags (comma-separated)
* `feeds_goal_metric`
* Drag & drop scheduling
* Sidebar drawers
* Apple-style overlapping layout

---

### UI / UX Improvements

* Goal type selector + metric config
* Goal cards show progress + type
* Task creation UI with 3-type selector
* Calendar improved with flexible blocks + sidebar

---

### Backend Infrastructure

* New DB fields (goal_type, metrics, tags, etc.)
* Auto migrations on startup
* Updated CRUD APIs
* Planning endpoints for task generation

---

### Test Data

* 18 goals
* 55 templates
* 1,600+ task instances
* 30+ tags
* Realistic history + patterns

---

## TAB 1: CALENDAR

* Apple-style day view (6am–12am)
* Only shows scheduled tasks
* Tasks rendered as time blocks
* Overlapping tasks → side-by-side columns
* Click task → Complete / Failed / Undo modal
* NO editing here
* NO goals/rewards UI

### Timeless Tasks

* Left sidebar
* Checkbox completion
* Same logic as timed tasks

---

## TAB 2: GOALS

* Grid of goal cards
* Each shows:

  * Name
  * Type
  * Task counts
  * Metric progress

### Goal Detail View

* Edit goal info + metrics
* Add/manage tasks
* NO completion toggles here

### Task Types Inside Goal

* One-time
* Recurring
* Timeless

Each task:

* Optional time
* Points
* Repeat settings
* Tags
* `feeds_goal_metric`

### Task Card Design

* Recurring → colored background
* One-time → white + colored border
* Timed → clock icon
* Date → "Mon, Mar 17"

---

### Repeat Schedules

* Daily
* Weekdays
* Weekends
* MWF
* T/Th
* Custom (day picker UI)

---

## TAB 3: REWARDS

* Only “fun” UI section

### Features

* Points balance (animated)
* Reward cards (grid)
* Redeem interaction:

  * Sound
  * Confetti
  * Feedback

### Types

* Reusable
* One-time

### Rule

* Cannot redeem if points < cost

---

## DAILY PLANNING FLOW

* Triggered on first open or manually
* Iterates through each goal:

  * “What will you do today?”
* Quick task creation:

  * Title
  * Time
  * Points
  * Repeat
* After save → tasks appear in calendar

---

## DATA REQUIREMENTS

* All data stored in SQLite
* No localStorage as primary storage
* Migrations on startup

### Points Ledger

* +points on completion
* -points on redemption
* Balance = sum

---

### Tables

* goals
* task_templates
* task_instances
* rewards
* points_ledger

---

### Database Fields

```sql
-- Goals
goal_type TEXT
metric_name TEXT
metric_unit TEXT
metric_target REAL
metric_period TEXT

-- Tasks
task_type TEXT
visibility TEXT
feeds_goal_metric INTEGER
tags TEXT
default_duration INTEGER
```

---

### Repeat Logic

* No infinite generation
* Generate on demand:

  * Opening today
  * Planning
* Must be idempotent

---

## API ENDPOINTS

* `/goals`
* `/task-templates`
* `/task-instances`
* `/rewards`
* `/points/balance`

### Planning

* `/planning/today`
* `/planning/add-from-template`

---

## DELIVERY REQUIREMENTS

* Full repo (frontend + backend)
* README with:

  * npm install
  * npm run dev
  * localhost link
* AGENTS.md (this file)
* No external services

---

## VISUAL STYLE GUIDELINES

### Calendar

* Clean grid
* Thin lines
* Subtle shadows
* Minimal UI

### Goals

* Card layout
* Left color border
* Clean spacing

### Rewards

* Animated points
* Grid layout
* Confetti + sound

---

### Typography

* System fonts
* Clear hierarchy
* 8px spacing system

---

### Colors

* Neutral base
* Goal accents only
* Rewards can be vibrant
