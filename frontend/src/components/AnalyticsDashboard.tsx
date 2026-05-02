import { useEffect, useState } from 'react'
import { api } from '../api'

interface HeatmapDay {
  date: string
  count: number
  day: number
}

interface GoalInfo {
  id: number
  name: string
  color: string
}

interface AnalyticsData {
  currentStreak: number
  longestStreak: number
  heatmap: HeatmapDay[]
  goals: GoalInfo[]
  goalBreakdown: Record<string, any>[]
  stats: {
    totalCompleted: number
    totalPoints: number
    activeGoals: number
    bestDay: { date: string; count: number } | null
  }
}

function abbreviate(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'm'
  if (n >= 10_000) return Math.round(n / 1_000) + 'k'
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'k'
  return n.toString()
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function getHeatmapColor(count: number, maxCount: number): string {
  if (count === 0) return '#f0f0f0'
  const ratio = Math.min(count / Math.max(maxCount, 1), 1)
  if (ratio <= 0.25) return '#d0d0d0'
  if (ratio <= 0.5) return '#a0a0a0'
  if (ratio <= 0.75) return '#606060'
  return '#1a1a1a'
}

interface Props {
  refreshKey: number
}

export default function AnalyticsDashboard({ refreshKey }: Props) {
  const [data, setData] = useState<AnalyticsData | null>(null)

  useEffect(() => {
    api.analytics.get().then(setData).catch(console.error)
  }, [refreshKey])

  if (!data) return null

  const maxCount = Math.max(...data.heatmap.map(d => d.count), 1)

  // Line chart: find each goal's own max for normalization
  const LINE_CHART_HEIGHT = 50
  const goalMax: Record<number, number> = {}
  for (const g of data.goals) {
    let mx = 1
    for (const week of data.goalBreakdown) {
      const c = week[g.id] || 0
      if (c > mx) mx = c
    }
    goalMax[g.id] = mx
  }

  // Organize heatmap into weeks (columns) x days (rows)
  // We want 12 weeks = 84 days, organized as a grid
  // Each column is a week, each row is a day of week (Mon-Sun)
  const weeks: (HeatmapDay | null)[][] = []
  let currentWeek: (HeatmapDay | null)[] = []

  // Pad the beginning so the first column starts on the correct day
  const firstDay = data.heatmap[0]
  if (firstDay) {
    // day: 0=Sun, we want Mon=0 row, so remap: Mon=0, Tue=1, ..., Sun=6
    const remapped = firstDay.day === 0 ? 6 : firstDay.day - 1
    for (let i = 0; i < remapped; i++) {
      currentWeek.push(null)
    }
  }

  for (const day of data.heatmap) {
    currentWeek.push(day)
    const remapped = day.day === 0 ? 6 : day.day - 1
    if (remapped === 6) {
      weeks.push(currentWeek)
      currentWeek = []
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null)
    weeks.push(currentWeek)
  }

  // Get month labels for the heatmap
  const monthLabels: { label: string; weekIndex: number }[] = []
  let lastMonth = -1
  for (let w = 0; w < weeks.length; w++) {
    const firstInWeek = weeks[w].find(d => d !== null)
    if (firstInWeek) {
      const month = new Date(firstInWeek.date + 'T00:00:00').getMonth()
      if (month !== lastMonth) {
        monthLabels.push({
          label: new Date(firstInWeek.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short' }),
          weekIndex: w,
        })
        lastMonth = month
      }
    }
  }

  return (
    <div className="analytics-dashboard">
      <div className="analytics-top">
        <div className="analytics-streaks">
          <div className="analytics-current-streak">
            <div className="analytics-streak-label">Current Streak</div>
            <div className="analytics-streak-value">{data.currentStreak}</div>
            <div className="analytics-streak-unit">days</div>
          </div>
        </div>

        <div className="analytics-heatmap-container">
          <div className="analytics-heatmap-months">
            {monthLabels.map((m, i) => (
              <span
                key={i}
                className="analytics-month-label"
                style={{ left: `${(m.weekIndex / weeks.length) * 100}%` }}
              >
                {m.label}
              </span>
            ))}
          </div>
          <div className="analytics-heatmap-grid">
            {[0, 1, 2, 3, 4, 5, 6].map(row => (
              <div key={row} className="analytics-heatmap-row">
                {weeks.map((week, colIdx) => {
                  const cell = week[row]
                  return (
                    <div
                      key={colIdx}
                      className="analytics-heatmap-cell"
                      style={{
                        backgroundColor: cell ? getHeatmapColor(cell.count, maxCount) : 'transparent',
                      }}
                      title={cell ? `${formatShortDate(cell.date)}: ${cell.count} tasks` : ''}
                    />
                  )
                })}
              </div>
            ))}
          </div>
          <div className="analytics-heatmap-legend">
            <span className="analytics-legend-label">Less</span>
            <div className="analytics-heatmap-cell" style={{ backgroundColor: '#f0f0f0', width: 11, height: 11, flex: 'none' }} />
            <div className="analytics-heatmap-cell" style={{ backgroundColor: '#d0d0d0', width: 11, height: 11, flex: 'none' }} />
            <div className="analytics-heatmap-cell" style={{ backgroundColor: '#a0a0a0', width: 11, height: 11, flex: 'none' }} />
            <div className="analytics-heatmap-cell" style={{ backgroundColor: '#606060', width: 11, height: 11, flex: 'none' }} />
            <div className="analytics-heatmap-cell" style={{ backgroundColor: '#1a1a1a', width: 11, height: 11, flex: 'none' }} />
            <span className="analytics-legend-label">More</span>
          </div>

          <div className="analytics-line-chart">
            <svg
              width="100%"
              viewBox={`0 0 ${weeks.length} ${LINE_CHART_HEIGHT}`}
              preserveAspectRatio="none"
              className="analytics-line-svg"
            >
              {data.goals.map(g => {
                const points = data.goalBreakdown.map((week, i) => {
                  const count = week[g.id] || 0
                  const x = i + 0.5
                  const y = LINE_CHART_HEIGHT - (count / goalMax[g.id]) * (LINE_CHART_HEIGHT - 4) - 2
                  return `${x},${y}`
                })
                const hasData = data.goalBreakdown.some(w => (w[g.id] || 0) > 0)
                if (!hasData) return null
                return (
                  <polyline
                    key={g.id}
                    points={points.join(' ')}
                    fill="none"
                    stroke={g.color}
                    strokeWidth="1.5"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                )
              })}
            </svg>
          </div>
        </div>
      </div>

      <div className="analytics-stats">
        <div className="analytics-stat-chip">
          <div className="analytics-stat-value">{abbreviate(data.stats.totalCompleted)}</div>
          <div className="analytics-stat-label">Tasks Done</div>
        </div>
        <div className="analytics-stat-chip">
          <div className="analytics-stat-value">{abbreviate(data.stats.totalPoints)}</div>
          <div className="analytics-stat-label">Points Earned</div>
        </div>
        <div className="analytics-stat-chip">
          <div className="analytics-stat-value">{data.stats.activeGoals}</div>
          <div className="analytics-stat-label">Active Goals</div>
        </div>
        {data.stats.bestDay && (
          <div className="analytics-stat-chip">
            <div className="analytics-stat-value">{data.stats.bestDay.count}</div>
            <div className="analytics-stat-label">Best Day ({formatShortDate(data.stats.bestDay.date)})</div>
          </div>
        )}
      </div>
    </div>
  )
}
