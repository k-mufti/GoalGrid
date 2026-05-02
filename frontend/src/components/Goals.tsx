import { useEffect, useMemo, useRef, useState } from 'react'
import type { Goal, GoalMetricSeries } from '../types'
import { api } from '../api'
import type React from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import GoalDetail from './GoalDetail'
import GoalFormModal from './GoalFormModal'
import AnalyticsDashboard from './AnalyticsDashboard'
import QuickAddTask from './QuickAddTask'

interface Props {
  goals: Goal[]
  onRefresh: () => void
  refreshKey: number
}

const GOAL_TYPE_LABELS: Record<string, string> = {
  'milestone': 'Milestone',
  'habit': 'Habit',
  'project': 'Project',
}

function abbreviate(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'm'
  if (n >= 10_000) return Math.round(n / 1_000) + 'k'
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, '') + 'k'
  return n.toString()
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  if (value.length !== 6) return `rgba(0,0,0,${alpha})`
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function metricSeriesColor(baseColor: string, index: number, isPrimaryMetric: boolean): string {
  if (isPrimaryMetric) return baseColor
  const alpha = Math.max(0.28, 0.72 - index * 0.14)
  return hexToRgba(baseColor, alpha)
}

function GoalMetricSparkline({ goal, series }: { goal: Goal; series: GoalMetricSeries[] }) {
  const activeSeries = series.filter(item => item.data.some(value => value > 0))
  if (activeSeries.length === 0) return null

  const visibleSeries = activeSeries.slice(0, 3)
  const allValues = visibleSeries.flatMap(item => item.data)
  const max = Math.max(...allValues, 1)
  const w = 80
  const h = 24

  return (
    <div className="goal-sparkline-stack">
      <svg className="goal-sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        {visibleSeries.map((item, idx) => {
          const pts = item.data.map((value, pointIdx) => ({
            x: (pointIdx / Math.max(item.data.length - 1, 1)) * w,
            y: h - (value / max) * h,
          }))
          const line = pts.map((p, pointIdx) => `${pointIdx === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
          return (
            <path
              key={item.key}
              d={line}
              fill="none"
              stroke={metricSeriesColor(goal.color, idx, item.is_primary_metric)}
              strokeWidth={item.is_primary_metric ? '1.8' : '1.2'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )
        })}
      </svg>
      <div className="goal-sparkline-caption">
        Tracking {activeSeries.length} metric{activeSeries.length === 1 ? '' : 's'}
      </div>
    </div>
  )
}

function GoalCard({
  goal,
  onOpen,
  canOpen,
}: {
  goal: Goal
  onOpen: () => void
  canOpen: boolean
}) {
  const id = goal.id as unknown as UniqueIdentifier
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const streak = goal.streak || 0

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={[
        'goal-dash-card',
        isDragging ? 'dragging' : '',
      ].filter(Boolean).join(' ')}
      onClick={() => {
        if (!canOpen) return
        onOpen()
      }}
      {...attributes}
      {...listeners}
    >
      <div className="goal-dash-accent" style={{ backgroundColor: goal.color }} />
      <div className="goal-dash-content">
        <div className="goal-dash-top">
          <div className="goal-dash-name">{goal.name}</div>
          <span className="goal-type-badge">
            {GOAL_TYPE_LABELS[goal.goal_type || 'habit'] || goal.goal_type}
          </span>
        </div>

        {(goal.target_date || goal.notes) && (
          <div className="goal-dash-desc">
            {goal.target_date && (
              <span>Target: {new Date(goal.target_date).toLocaleDateString()}</span>
            )}
            {goal.notes && (
              <span className="goal-dash-notes">{goal.notes}</span>
            )}
          </div>
        )}

        {goal.metric_name && goal.metric_target ? (
          <div className="goal-dash-measurable">
            <div className="goal-dash-tasks-label">
              <span>{goal.metric_name}</span>
              <span className="goal-dash-tasks-count">
                <strong>{abbreviate(goal.progress_current ?? 0)}</strong> / {abbreviate(goal.metric_target)} {goal.metric_unit}
              </span>
            </div>
            <div className="goal-dash-progress">
              <div
                className="goal-dash-progress-fill"
                style={{
                  width: `${Math.min(100, ((goal.progress_current ?? 0) / goal.metric_target) * 100)}%`,
                  backgroundColor: goal.color,
                }}
              />
            </div>
            <div className="goal-dash-cumulative">
              {Math.min(100, Math.round(((goal.progress_current ?? 0) / goal.metric_target) * 100))}% complete
            </div>
          </div>
        ) : (
          <div className="goal-dash-measurable">
            <div className="goal-dash-tasks-label">
              <span>Today</span>
              <span className="goal-dash-tasks-count">
                <strong>{goal.today_completed || 0}</strong> / {goal.today_planned || 0} tasks
              </span>
            </div>
          </div>
        )}

        <div className="goal-dash-bottom">
          {goal.metric_series && goal.metric_series.some(series => series.data.some(v => v > 0)) ? (
            <GoalMetricSparkline goal={goal} series={goal.metric_series} />
          ) : goal.sparkline && goal.sparkline.some(v => v > 0) && (() => {
            const data = goal.sparkline!
            const max = Math.max(...data, 1)
            const w = 80
            const h = 24
            const pts = data.map((v, i) => ({
              x: (i / (data.length - 1)) * w,
              y: h - (v / max) * h,
            }))
            const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
            const area = `${line} L${w},${h} L0,${h} Z`
            return (
              <svg className="goal-sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
                <path d={area} fill={goal.color} opacity="0.15" />
                <path d={line} fill="none" stroke={goal.color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )
          })()}
          <div className="goal-dash-streak">
            <span className={`streak-fire${streak === 0 ? ' dead' : ''}`} />
            <span className="goal-dash-streak-count">{streak}</span>
            <span className="goal-dash-streak-label">day streak</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Goals({ goals, onRefresh, refreshKey }: Props) {
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const [orderedGoals, setOrderedGoals] = useState<Goal[]>(goals)
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const justDraggedRef = useRef(false)

  useEffect(() => {
    // allow clicks again shortly after any drag interaction
    if (!justDraggedRef.current) return
    const t = window.setTimeout(() => { justDraggedRef.current = false }, 220)
    return () => window.clearTimeout(t)
  }, [activeId])

  useEffect(() => {
    setOrderedGoals(goals)
  }, [goals, refreshKey])

  const goalIdToIndex = useMemo(() => {
    const m = new Map<number, number>()
    orderedGoals.forEach((g, i) => m.set(g.id, i))
    return m
  }, [orderedGoals])

  const persistOrder = async (next: Goal[]) => {
    setOrderedGoals(next)
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.goals.reorder(next.map(g => g.id))
        onRefresh()
      } catch (e) {
        console.error(e)
        onRefresh()
      }
    }, 180)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
  )

  const onDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id)
    justDraggedRef.current = true
  }

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveId(null)
    if (!over || active.id === over.id) return
    const from = goalIdToIndex.get(Number(active.id))
    const to = goalIdToIndex.get(Number(over.id))
    if (from === undefined || to === undefined) return
    const next = arrayMove(orderedGoals, from, to)
    persistOrder(next)
  }

  if (selectedGoalId !== null) {
    return (
      <GoalDetail
        goalId={selectedGoalId}
        onBack={() => { setSelectedGoalId(null); onRefresh() }}
        onRefresh={onRefresh}
        refreshKey={refreshKey}
      />
    )
  }

  return (
    <div>
      <div className="goals-header">
        <h1 className="goals-title">Goals</h1>
        <div className="goals-header-actions">
          <button className="add-task-btn" onClick={() => setShowQuickAdd(true)}>+ Add Task</button>
          <button className="add-goal-btn" onClick={() => setShowForm(true)}>+ New Goal</button>
        </div>
      </div>

      <AnalyticsDashboard refreshKey={refreshKey} />

      {goals.length === 0 ? (
        <div className="empty-goals">
          No goals yet. Create your first goal to get started.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <SortableContext items={orderedGoals.map(g => g.id as unknown as UniqueIdentifier)} strategy={rectSortingStrategy}>
            <div className="goals-grid">
              {orderedGoals.map(goal => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  canOpen={!justDraggedRef.current && activeId === null}
                  onOpen={() => setSelectedGoalId(goal.id)}
                />
              ))}
            </div>
          </SortableContext>
          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' }}>
            {activeId ? (() => {
              const g = orderedGoals.find(x => x.id === Number(activeId))
              if (!g) return null
              return (
                <div className="goal-dash-card overlay">
                  <div className="goal-dash-accent" style={{ backgroundColor: g.color }} />
                  <div className="goal-dash-content">
                    <div className="goal-dash-top">
                      <div className="goal-dash-name">{g.name}</div>
                      <span className="goal-type-badge">
                        {GOAL_TYPE_LABELS[g.goal_type || 'habit'] || g.goal_type}
                      </span>
                    </div>
                  </div>
                </div>
              )
            })() : null}
          </DragOverlay>
        </DndContext>
      )}

      {showForm && (
        <GoalFormModal
          onClose={() => setShowForm(false)}
          onSave={() => { setShowForm(false); onRefresh() }}
        />
      )}
      {showQuickAdd && (
        <QuickAddTask
          goals={orderedGoals}
          onClose={() => setShowQuickAdd(false)}
          onSave={() => { setShowQuickAdd(false); onRefresh() }}
        />
      )}
    </div>
  )
}
