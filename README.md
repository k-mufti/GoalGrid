# GoalGrid

A local-only personal goal and task management system with offline functionality, built to help you track goals, execute daily tasks, and stay consistent through rewards and analytics.

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start backend + frontend
npm run dev
```

Then open: http://localhost:5173

---

## 📋 Overview

GoalGrid is a single-user productivity system that helps you:

* Set and track different types of goals: Milestone, Habit, and Project
* Organize tasks with time blocks, to-dos, and trackers
* Earn points and redeem rewards
* Maintain streaks and view analytics
* Work completely offline after setup

---

## 🏗️ Architecture

### Tech Stack

* **Frontend:** React + TypeScript + Vite (`http://localhost:5173`)
* **Backend:** Node.js + Express (`http://localhost:3001`)
* **Database:** SQLite using `better-sqlite3`
* **Design Style:** Minimalist, Apple-inspired UI

### Data Storage

* **Database file:** `./backend/data/goalgrid.db`
* No cloud services
* No authentication
* Single-user system

---

## 🎯 Goal System

### Goal Types

* **Milestone** — Reach a specific target
  *(e.g., "Lose 20 lbs", "Save $5,000")*

* **Habit** — Build consistency
  *(e.g., "Read daily", "Exercise 4x/week")*

* **Project** — Complete a set of tasks
  *(e.g., "Build portfolio", "Organize home")*

---

### Goal Metrics (Optional)

Each goal can include a headline metric:

* `metric_name` → What you're tracking (e.g., Weight, Days)
* `metric_unit` → Unit (lbs, sessions, etc.)
* `metric_target` → Target value
* `metric_period` → Daily, Weekly, or All-time

---

### Progress Display

* **Milestone** → Progress bar (% toward target)
* **Habit** → Frequency tracking (e.g., 4/5 days this week)
* **Project** → Task completion (e.g., 7/12 tasks)
* **Fallback** → Daily task completion count

---

## 📝 Task System

### Task Types

* **Time Block**

  * Scheduled calendar events
  * Fixed or flexible placement

* **To-Do**

  * Tasks without time
  * Daily or optional

* **Tracker**

  * Incrementable counters
  * Configurable step size

---

### Task Visibility

* **Daily** → Always shown
* **Optional** → Available when needed
* **Flexible** → Drag into calendar

---

### Task Features

* Tags for organization (`"CS301,homework"`)
* Repeat schedules (daily, weekdays, custom)
* Points for completion
* Optional metric tracking (`feeds_goal_metric`)
* Drag & drop support
* Sidebar drawers for optional tasks

---

## 📅 Calendar

* Apple-style day view (6am–12am)
* Tasks shown as vertical time blocks
* Overlapping tasks rendered side-by-side
* Drag & drop for flexible scheduling

### Timeless Tasks

* Displayed in left sidebar
* Checkbox completion
* Same logic as timed tasks

---

## 🏆 Rewards System

* Earn points from completed tasks
* Redeem rewards with feedback

### Reward Types

* **Reusable** → Can redeem multiple times
* **One-time** → Disappear after redemption

---

## 📊 Analytics

* Streak tracking (daily consistency)
* Heatmap-style activity visualization
* Goal-specific sparklines
* Points ledger (earn/spend tracking)

---

## 🎨 UI Design

### Navigation

* 3 tabs only:

  1. Calendar
  2. Goals
  3. Rewards

---

### Design Principles

* Minimalist, Apple-inspired
* Neutral grayscale UI
* Goal colors used as accents only
* Rewards tab is the only "fun" visual area
* Clean typography and spacing

---

## 🧪 Test Data

Prebuilt datasets included:

* 18 Goals
* 55 Task Templates
* 1,600+ Task Instances
* 30+ Tags

### Seed Scripts

```bash
# Basic dataset
node backend/seed-simple.js

# Full dataset
node backend/seed-comprehensive.js
```

---

## 🔧 API Overview

### Core Endpoints

* `/goals`
* `/task-templates`
* `/task-instances`
* `/rewards`
* `/points/balance`

### Planning

* `/planning/today` → Generate today's tasks
* `/planning/add-from-template` → Add optional tasks

---

## 🎯 Use Cases

### Academic

* Track courses and assignments
* Organize tasks by tags (`CS301`, `homework`)

### Health & Fitness

* Track workouts, weight, calories
* Build consistent habits

### Personal Development

* Reading goals
* Language learning
* Project tracking

---

## ⚙️ Requirements

* Node.js 18+
* npm 9+

---

## 🔒 Constraints

* Runs entirely locally
* No internet required after install
* No accounts, no cloud, no external services
