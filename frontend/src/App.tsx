import { useState, useEffect, useCallback } from 'react'
import type { TabName, Goal } from './types'
import { api } from './api'
import DailyLog from './components/DailyLog'
import DailyMetricsBar from './components/DailyMetricsBar'
import Goals from './components/Goals'

const TABS: { id: TabName; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'goals', label: 'Goals' },
]

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

export default function App() {
  const [tab, setTab] = useState<TabName>('daily')
  const [goals, setGoals] = useState<Goal[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [dailyDate, setDailyDate] = useState(todayISO())

  const refresh = useCallback(() => setRefreshKey(k => k + 1), [])

  useEffect(() => {
    api.goals.list().then(setGoals).catch(console.error)
  }, [refreshKey])

  return (
    <div className={`app-layout${tab === 'daily' ? ' app-layout--daily' : ''}`}>
      <header className="app-header">
        <span className="app-logo">GoalGrid</span>
        {tab === 'daily' && (
          <div className="app-header__date">
            <button className="date-nav-btn" onClick={() => {
              const d = new Date(dailyDate + 'T00:00:00'); d.setDate(d.getDate() - 1)
              setDailyDate(d.toISOString().slice(0, 10))
            }}>‹</button>
            <input
              type="date"
              value={dailyDate}
              onChange={e => setDailyDate(e.target.value)}
              className="daily-log__date"
            />
            <button className="date-nav-btn" disabled={dailyDate >= todayISO()} onClick={() => {
              const d = new Date(dailyDate + 'T00:00:00'); d.setDate(d.getDate() + 1)
              setDailyDate(d.toISOString().slice(0, 10))
            }}>›</button>
            <button className="daily-log__today" onClick={() => setDailyDate(todayISO())}>Today</button>
          </div>
        )}
        <nav className="tab-nav">
          {TABS.map(t => (
            <button
              key={t.id}
              className={`tab-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-content">
        {tab === 'daily' && <DailyLog onDateChange={setDailyDate} date={dailyDate} />}
        {tab === 'goals' && <Goals goals={goals} onRefresh={refresh} refreshKey={refreshKey} />}
      </main>

      {tab === 'daily' && (
        <div className="metrics-bar-fixed">
          <DailyMetricsBar date={dailyDate} />
        </div>
      )}
    </div>
  )
}
