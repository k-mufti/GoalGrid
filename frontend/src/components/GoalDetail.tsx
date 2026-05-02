import { useMemo, useState, useEffect, useRef } from 'react'
import type { Goal, GoalMetricSeries, TaskTemplate, TaskInstance, TaskType, TaskVisibility } from '../types'
import { api } from '../api'
import GoalFormModal from './GoalFormModal'
import TaskInputBuilder, { type TaskInputDraft } from './TaskInputBuilder'
import type React from 'react'
import { formatLocalDate } from '../utils/date'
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

interface Props {
  goalId: number
  onBack: () => void
  onRefresh: () => void
  refreshKey: number
}

const GOAL_TYPE_LABELS: Record<string, string> = {
  'long-term': 'Long-term',
  'short-term': 'Short-term',
  'forever': 'Forever',
}

const REPEAT_LABELS: Record<string, string> = {
  'daily': 'Every day',
  'monday,tuesday,wednesday,thursday,friday': 'Weekdays',
  'saturday,sunday': 'Weekends',
  'monday,wednesday,friday': 'Mon / Wed / Fri',
  'tuesday,thursday': 'Tue / Thu',
}

const DAY_BUTTONS = [
  { key: 'sunday', label: 'S' },
  { key: 'monday', label: 'M' },
  { key: 'tuesday', label: 'T' },
  { key: 'wednesday', label: 'W' },
  { key: 'thursday', label: 'T' },
  { key: 'friday', label: 'F' },
  { key: 'saturday', label: 'S' },
]

const DAY_SHORT: Record<string, string> = {
  sunday: 'Sun', monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed',
  thursday: 'Thu', friday: 'Fri', saturday: 'Sat',
}

const TASK_TYPE_INFO: Record<TaskType, { label: string; desc: string }> = {
  'time-block': { label: 'Time Block', desc: 'Fixed schedule item on the calendar' },
  'todo': { label: 'To-Do', desc: 'Task to complete when you find time' },
  'tracker': { label: 'Tracker', desc: 'A number you increment over time' },
}

const DETAIL_GOAL_TYPE_LABELS: Record<string, string> = {
  'milestone': 'Milestone',
  'habit': 'Habit',
  'project': 'Project',
}

function formatRepeatDays(rd: string): string {
  if (REPEAT_LABELS[rd]) return REPEAT_LABELS[rd]
  if (!rd) return 'Custom'
  return rd.split(',').map(d => DAY_SHORT[d.trim()] || d).join(', ')
}

function formatTaskDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00')
  const now = new Date()
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const dayName = days[date.getDay()]
  const month = months[date.getMonth()]
  const day = date.getDate()
  if (date.getFullYear() === now.getFullYear()) {
    return `${dayName}, ${month} ${day}`
  }
  return `${dayName}, ${month} ${day}, ${date.getFullYear()}`
}

const ClockIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
    <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
  </svg>
)

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function lastNDates(n: number): string[] {
  const out: string[] = []
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    out.push(formatLocalDate(d))
  }
  return out
}

function MiniLineChart({
  series,
  color,
}: {
  series: number[]
  color: string
}) {
  const w = Math.max(series.length - 1, 1)
  const h = 52
  const max = Math.max(...series, 1)
  const pts = series.map((v, i) => {
    const x = (i / w) * 100
    const y = 52 - (v / max) * 44 - 4
    return `${x},${y}`
  })
  const line = pts.join(' ')
  const area = `${line} 100,52 0,52`
  return (
    <svg className="goal-analytics-chart" viewBox="0 0 100 52" preserveAspectRatio="none">
      <polyline points={area} fill={color} opacity="0.12" />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  if (value.length !== 6) return `rgba(0,0,0,${alpha})`
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function metricLineColor(baseColor: string, index: number, isPrimaryMetric: boolean): string {
  if (isPrimaryMetric) return baseColor
  const alpha = Math.max(0.28, 0.78 - index * 0.12)
  return hexToRgba(baseColor, alpha)
}

function MultiMetricChart({
  series,
  color,
}: {
  series: GoalMetricSeries[]
  color: string
}) {
  const activeSeries = series.filter(item => item.data.some(value => value > 0))
  if (activeSeries.length === 0) {
    return <div className="goal-analytics-empty">No numeric input history yet.</div>
  }

  const allValues = activeSeries.flatMap(item => item.data)
  const max = Math.max(...allValues, 1)
  const width = Math.max(activeSeries[0]?.data.length - 1, 1)

  return (
    <svg className="goal-analytics-chart" viewBox={`0 0 100 52`} preserveAspectRatio="none">
      {activeSeries.map((item, idx) => {
        const points = item.data.map((value, pointIdx) => {
          const x = (pointIdx / width) * 100
          const y = 52 - (value / max) * 44 - 4
          return `${x},${y}`
        })
        return (
          <polyline
            key={item.key}
            points={points.join(' ')}
            fill="none"
            stroke={metricLineColor(color, idx, item.is_primary_metric)}
            strokeWidth={item.is_primary_metric ? '2.2' : '1.5'}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )
      })}
    </svg>
  )
}

function taskTypeBadge(tt: string, vis: string): string {
  if (tt === 'time-block') return vis === 'flexible' ? 'Flexible Block' : 'Time Block'
  if (tt === 'tracker') return 'Tracker'
  return vis === 'optional' ? 'Optional' : 'Daily'
}

interface TaskFormState {
  title: string
  task_type: TaskType
  visibility: TaskVisibility
  start_time: string
  end_time: string
  points: number
  repeat_days: string
  scheduled_date: string
  default_duration: number
  contributes_value: number
  feeds_goal_metric: number
  tags: string
  inputs: TaskInputDraft[]
}

const INITIAL_FORM: TaskFormState = {
  title: '',
  task_type: 'todo',
  visibility: 'daily',
  start_time: '09:00',
  end_time: '10:00',
  points: 10,
  repeat_days: 'daily',
  scheduled_date: formatLocalDate(new Date()),
  default_duration: 30,
  contributes_value: 0,
  feeds_goal_metric: 0,
  tags: '',
  inputs: [],
}

const PRESET_SCHEDULES = [
  { value: 'daily', label: 'Daily' },
  { value: 'monday,tuesday,wednesday,thursday,friday', label: 'Weekdays' },
  { value: 'saturday,sunday', label: 'Weekends' },
  { value: 'monday,wednesday,friday', label: 'MWF' },
  { value: 'tuesday,thursday', label: 'T/Th' },
  { value: 'custom', label: 'Custom' },
]

const PRESET_VALUES = PRESET_SCHEDULES.map(p => p.value).filter(v => v !== 'custom')

function SortableTaskCard({
  goal,
  template,
  onEdit,
  onDelete,
  canEdit,
}: {
  goal: Goal
  template: TaskTemplate
  onEdit: (template: TaskTemplate) => void
  onDelete: (id: number) => void
  canEdit: boolean
}) {
  const id = template.id as unknown as UniqueIdentifier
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

  const tt = template.task_type || 'todo'
  const vis = template.visibility || 'daily'
  const isColored = tt === 'time-block' || (tt === 'todo' && vis === 'daily')

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...(isColored
          ? { backgroundColor: goal.color, color: '#fff' }
          : { borderLeft: `4px solid ${goal.color}` }),
      }}
      className={`goal-task-card ${isDragging ? 'dragging' : ''}`}
      onClick={() => {
        if (!canEdit) return
        onEdit(template)
      }}
      {...attributes}
      {...listeners}
    >
      <div className="goal-task-card-main">
        <div className="goal-task-card-info">
          <div className="goal-task-card-title" style={!isColored ? { color: 'var(--text-primary)' } : undefined}>
            {template.title}
          </div>
          <div className="goal-task-card-meta" style={isColored ? { color: 'rgba(255,255,255,0.75)' } : undefined}>
            <span className="goal-task-badge">{taskTypeBadge(tt, vis)}</span>
            {(template.start_time && template.end_time) && (
              <span className="goal-task-card-time" style={!isColored ? { color: goal.color } : undefined}>
                <ClockIcon />
                {template.start_time} - {template.end_time}
              </span>
            )}
            {tt === 'time-block' && vis === 'flexible' && template.default_duration && (
              <span>{template.default_duration}min</span>
            )}
            <span>{formatRepeatDays(template.repeat_days || 'daily')}</span>
            {tt === 'todo' && <span>{template.points}pt</span>}
          </div>
          {template.inputs && template.inputs.length > 0 && (
            <div className="goal-task-input-summary">
              {template.inputs.map(input => input.label).join(' • ')}
            </div>
          )}
        </div>
        <button
          className="goal-task-card-delete"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(template.id)
          }}
          title="Delete"
          style={isColored ? { color: 'rgba(255,255,255,0.6)' } : undefined}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
    </div>
  )
}

export default function GoalDetail({ goalId, onBack, onRefresh, refreshKey }: Props) {
  const [goal, setGoal] = useState<Goal | null>(null)
  const [templates, setTemplates] = useState<TaskTemplate[]>([])
  const [instances, setInstances] = useState<TaskInstance[]>([])
  const [showEdit, setShowEdit] = useState(false)
  const [showAddTask, setShowAddTask] = useState(false)
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null)
  const [taskForm, setTaskForm] = useState<TaskFormState>({ ...INITIAL_FORM })
  const [analyticsMode, setAnalyticsMode] = useState<'combined' | 'points'>('combined')
  const [orderedTemplates, setOrderedTemplates] = useState<TaskTemplate[]>([])
  const [activeTemplateId, setActiveTemplateId] = useState<UniqueIdentifier | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const justDraggedRef = useRef(false)

  const load = () => {
    api.goals.get(goalId).then(setGoal).catch(console.error)
    api.taskTemplates.list(goalId).then(setTemplates).catch(console.error)
    api.taskInstances.list(undefined, goalId).then(setInstances).catch(console.error)
  }

  useEffect(() => { load() }, [goalId, refreshKey])
  useEffect(() => { setOrderedTemplates(templates) }, [templates])
  useEffect(() => {
    if (!justDraggedRef.current) return
    const t = window.setTimeout(() => { justDraggedRef.current = false }, 220)
    return () => window.clearTimeout(t)
  }, [activeTemplateId])

  const resetTaskForm = () => {
    setTaskForm({ ...INITIAL_FORM })
  }

  const closeTaskModal = () => {
    setShowAddTask(false)
    setEditingTemplateId(null)
    resetTaskForm()
  }

  const openAddTaskModal = () => {
    setEditingTemplateId(null)
    resetTaskForm()
    setShowAddTask(true)
  }

  const buildTaskFormFromTemplate = (template: TaskTemplate): TaskFormState => ({
    title: template.title,
    task_type: template.task_type || 'todo',
    visibility: template.visibility || 'daily',
    start_time: template.start_time || '09:00',
    end_time: template.end_time || '10:00',
    points: template.points ?? 10,
    repeat_days: template.repeat_days || 'daily',
    scheduled_date: formatLocalDate(new Date()),
    default_duration: template.default_duration ?? 30,
    contributes_value: template.contributes_value ?? 0,
    feeds_goal_metric: template.feeds_goal_metric ?? 0,
    tags: template.tags || '',
    inputs: (template.inputs || []).map(input => ({
      client_id: `template-input-${input.id}`,
      label: input.label,
      input_type: input.input_type,
      unit: input.unit || '',
      options: (input.options || []).join('\n'),
      required: !!input.required,
      feeds_goal_metric: !!input.feeds_goal_metric,
    })),
  })

  const openEditTaskModal = (template: TaskTemplate) => {
    if (justDraggedRef.current || activeTemplateId !== null) return
    setEditingTemplateId(template.id)
    setTaskForm(buildTaskFormFromTemplate(template))
    setShowAddTask(true)
  }

  const handleDeleteGoal = async () => {
    if (!confirm('Delete this goal and all its tasks?')) return
    await api.goals.delete(goalId)
    onBack()
  }

  const handleSaveTask = async () => {
    if (!taskForm.title.trim()) return
    const { task_type, visibility } = taskForm

    try {
      const isTimeBlock = task_type === 'time-block'
      const isTracker = task_type === 'tracker'
      const hasTime = isTimeBlock && visibility === 'daily'
      const startTime = hasTime ? taskForm.start_time : null
      const endTime = hasTime ? taskForm.end_time : null
      const cv = taskForm.contributes_value > 0 ? taskForm.contributes_value : null
      const pts = isTimeBlock ? 0 : (isTracker ? 0 : taskForm.points)

      // All task types create a repeating template (they all repeat on a schedule)
      const payload = {
        goal_id: goalId,
        title: taskForm.title,
        start_time: startTime,
        end_time: endTime,
        points: pts,
        is_repeating: true,
        repeat_days: taskForm.repeat_days,
        contributes_value: cv,
        task_type,
        visibility,
        default_duration: (isTimeBlock && visibility === 'flexible') ? taskForm.default_duration : null,
        feeds_goal_metric: taskForm.feeds_goal_metric,
        tags: taskForm.tags,
        inputs: taskForm.inputs.map(input => ({
          label: input.label,
          input_type: input.input_type,
          unit: input.unit,
          options: input.options,
          required: input.required,
          feeds_goal_metric: input.feeds_goal_metric,
        })),
      }

      if (editingTemplateId !== null) {
        await api.taskTemplates.update(editingTemplateId, payload)
      } else {
        await api.taskTemplates.create(payload)
      }

      closeTaskModal()
      load()
      onRefresh()
    } catch (err) {
      console.error('Error saving task:', err)
      alert('Failed to save task: ' + (err instanceof Error ? err.message : String(err)))
    }
  }

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm('Delete this task template?')) return
    await api.taskTemplates.delete(id)
    load()
    onRefresh()
  }

  const templateIdToIndex = useMemo(() => {
    const map = new Map<number, number>()
    orderedTemplates.forEach((tpl, idx) => map.set(tpl.id, idx))
    return map
  }, [orderedTemplates])

  const persistTemplateOrder = async (next: TaskTemplate[]) => {
    setOrderedTemplates(next)
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await api.taskTemplates.reorder(goalId, next.map(t => t.id))
        onRefresh()
      } catch (err) {
        console.error(err)
        load()
      }
    }, 180)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
  )

  const handleTaskDragStart = (event: DragStartEvent) => {
    setActiveTemplateId(event.active.id)
    justDraggedRef.current = true
  }

  const handleTaskDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    setActiveTemplateId(null)
    if (!over || active.id === over.id) return
    const from = templateIdToIndex.get(Number(active.id))
    const to = templateIdToIndex.get(Number(over.id))
    if (from === undefined || to === undefined) return
    persistTemplateOrder(arrayMove(orderedTemplates, from, to))
  }

  const dates30 = useMemo(() => lastNDates(30), [])
  const byDate = useMemo(() => {
    const m = new Map<string, TaskInstance[]>()
    for (const d of dates30) m.set(d, [])
    for (const inst of instances) {
      if (!m.has(inst.scheduled_date)) continue
      m.get(inst.scheduled_date)!.push(inst)
    }
    return m
  }, [instances, dates30])

  const completedSeries = useMemo(() => {
    return dates30.map(d => (byDate.get(d) || []).filter(i => i.status === 'completed').length)
  }, [byDate, dates30])

  const pointsSeries = useMemo(() => {
    return dates30.map(d => (byDate.get(d) || [])
      .filter(i => i.status === 'completed')
      .reduce((sum, i) => sum + (i.points || 0), 0))
  }, [byDate, dates30])

  const metricSeries = useMemo(() => {
    const seriesMap = new Map<string, GoalMetricSeries>()
    const indexByDate = new Map(dates30.map((date, idx) => [date, idx]))

    for (const instance of instances) {
      if (instance.status !== 'completed' && instance.task_type !== 'tracker') continue
      const dateIndex = indexByDate.get(instance.scheduled_date)
      if (dateIndex === undefined) continue

      const numericInputs = (instance.inputs || []).filter(input => input.input_type === 'number' && input.value_number != null)
      let hasNumericInputs = false
      for (const input of instance.inputs || []) {
        if (input.input_type !== 'number' || input.value_number == null) continue
        hasNumericInputs = true
        const key = `input-${input.template_input_id ?? input.id}`
        const isPrimaryMetric = !!input.feeds_goal_metric || (!!instance.template_feeds_goal_metric && numericInputs.length === 1)
        if (!seriesMap.has(key)) {
          const displayLabel = instance.title === input.label ? input.label : `${instance.title} - ${input.label}`
          seriesMap.set(key, {
            key,
            task_title: instance.title,
            label: input.label,
            display_label: displayLabel,
            unit: input.unit || '',
            is_primary_metric: isPrimaryMetric,
            data: Array(dates30.length).fill(0),
          })
        }
        if (isPrimaryMetric) {
          seriesMap.get(key)!.is_primary_metric = true
        }
        seriesMap.get(key)!.data[dateIndex] += Number(input.value_number || 0)
      }

      if (!hasNumericInputs && instance.contributes_value != null) {
        const key = `legacy-${instance.template_id ?? instance.id}`
        if (!seriesMap.has(key)) {
          seriesMap.set(key, {
            key,
            task_title: instance.title,
            label: instance.title,
            display_label: instance.title,
            unit: '',
            is_primary_metric: !!instance.template_feeds_goal_metric,
            data: Array(dates30.length).fill(0),
          })
        }
        seriesMap.get(key)!.data[dateIndex] += Number(instance.contributes_value || 0)
      }
    }

    return Array.from(seriesMap.values()).sort((a, b) => {
      if (a.is_primary_metric !== b.is_primary_metric) return a.is_primary_metric ? -1 : 1
      return a.display_label.localeCompare(b.display_label)
    })
  }, [dates30, instances])

  const recentInputLog = useMemo(() => {
    return instances
      .filter(instance => instance.status === 'completed')
      .flatMap(instance => (instance.inputs || [])
        .filter(input => input.input_type !== 'number' && input.value_text)
        .map(input => ({
          key: `${instance.id}-${input.id}`,
          date: instance.scheduled_date,
          taskTitle: instance.title,
          label: input.label,
          value: input.value_text as string,
        })))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
      .slice(0, 6)
  }, [instances])

  const combinedSeries = useMemo<GoalMetricSeries[]>(() => {
    const completedLine: GoalMetricSeries = {
      key: 'completed-tasks',
      task_title: 'Completed Tasks',
      label: 'Completed Tasks',
      display_label: 'Completed Tasks',
      unit: 'tasks',
      is_primary_metric: false,
      data: completedSeries,
    }
    return [completedLine, ...metricSeries]
  }, [completedSeries, metricSeries])

  const chartSeries = analyticsMode === 'points' ? pointsSeries : completedSeries
  const primaryMetricSeries = metricSeries.find(series => series.is_primary_metric) || metricSeries[0] || null
  const total30 = analyticsMode === 'points'
    ? chartSeries.reduce((a, b) => a + b, 0)
    : completedSeries.reduce((a, b) => a + b, 0)
  const best30 = analyticsMode === 'points'
    ? Math.max(...chartSeries, 0)
    : (primaryMetricSeries ? primaryMetricSeries.data[primaryMetricSeries.data.length - 1] || 0 : metricSeries.length)
  const todayVal = analyticsMode === 'points'
    ? (chartSeries[chartSeries.length - 1] || 0)
    : (completedSeries[completedSeries.length - 1] || 0)
  const analyticsTodayLabel = analyticsMode === 'points' ? 'Today' : 'Completed Today'
  const analyticsBestLabel = analyticsMode === 'points'
    ? 'Best'
    : (primaryMetricSeries ? 'Metric Today' : 'Tracked Inputs')
  const analyticsTotalLabel = analyticsMode === 'points' ? 'Last 30 days' : 'Completed 30 days'

  if (!goal) {
    return (
      <div className="goal-detail">
        <button className="goal-detail-back" onClick={onBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Goals
        </button>
        <div style={{ padding: '28px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>
          Loading goal…
        </div>
      </div>
    )
  }

  const hasTasks = orderedTemplates.length > 0

  return (
    <div className="goal-detail">
      <button className="goal-detail-back" onClick={onBack}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Back to Goals
      </button>

      <div className="goal-detail-header">
        <div>
          <div className="goal-detail-name" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: goal.color, display: 'inline-block', flexShrink: 0 }} />
            {goal.name}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
            <span className="goal-type-badge">{DETAIL_GOAL_TYPE_LABELS[goal.goal_type || 'habit'] || goal.goal_type}</span>
            {goal.target_date && <span style={{ marginLeft: 12 }}>Target: {new Date(goal.target_date).toLocaleDateString()}</span>}
            {goal.urgency && <span style={{ marginLeft: 12, textTransform: 'capitalize' }}>{goal.urgency.replace('-', ' ')}</span>}
          </div>
          {goal.notes && <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 8 }}>{goal.notes}</div>}
        </div>
        <div className="goal-detail-actions">
          <button onClick={() => setShowEdit(true)}>Edit</button>
          <button className="danger" onClick={handleDeleteGoal}>Delete</button>
        </div>
      </div>

      <div className="goal-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h3 className="goal-section-title">Analytics</h3>
          <div className="goal-analytics-toggle" role="tablist" aria-label="Goal analytics mode">
            <button
              type="button"
              className={analyticsMode === 'combined' ? 'active' : ''}
              onClick={() => setAnalyticsMode('combined')}
            >
              Combined
            </button>
            <button
              type="button"
              className={analyticsMode === 'points' ? 'active' : ''}
              onClick={() => setAnalyticsMode('points')}
            >
              Points
            </button>
          </div>
        </div>

        <div className="goal-analytics-card">
          <div className="goal-analytics-top">
            <div className="goal-analytics-metric">
              <div className="goal-analytics-metric-label">{analyticsTodayLabel}</div>
              <div className="goal-analytics-metric-value">{todayVal}</div>
            </div>
            <div className="goal-analytics-metric">
              <div className="goal-analytics-metric-label">{analyticsBestLabel}</div>
              <div className="goal-analytics-metric-value">
                {best30}
                {analyticsMode === 'combined' && primaryMetricSeries?.unit ? ` ${primaryMetricSeries.unit}` : ''}
              </div>
            </div>
            <div className="goal-analytics-metric">
              <div className="goal-analytics-metric-label">{analyticsTotalLabel}</div>
              <div className="goal-analytics-metric-value">{total30}</div>
            </div>
          </div>

          {analyticsMode === 'combined'
            ? <MultiMetricChart series={combinedSeries} color={goal.color} />
            : <MiniLineChart series={chartSeries} color={goal.color} />
          }

          <div className="goal-analytics-xlabels">
            <span>{formatDayLabel(dates30[0])}</span>
            <span>{formatDayLabel(dates30[dates30.length - 1])}</span>
          </div>
          {analyticsMode === 'combined' && combinedSeries.length > 0 && (
            <div className="goal-analytics-series-list">
              {combinedSeries.map((series, idx) => (
                <div key={series.key} className="goal-analytics-series-item">
                  <span
                    className="goal-analytics-series-swatch"
                    style={{ backgroundColor: metricLineColor(goal.color, idx, series.is_primary_metric) }}
                  />
                  <span className="goal-analytics-series-name">{series.display_label}</span>
                  <span className="goal-analytics-series-value">
                    {series.data[series.data.length - 1] || 0}
                    {series.unit ? ` ${series.unit}` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
          {analyticsMode === 'combined' && recentInputLog.length > 0 && (
            <div className="goal-analytics-text-log">
              <div className="goal-analytics-text-log-title">Recent text inputs</div>
              <div className="goal-analytics-text-log-list">
                {recentInputLog.map(entry => (
                  <div key={entry.key} className="goal-analytics-text-log-item">
                    <span className="goal-analytics-text-log-date">{formatDayLabel(entry.date)}</span>
                    <span className="goal-analytics-text-log-entry">
                      {entry.taskTitle} - {entry.label}: {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="goal-analytics-hint">
          {analyticsMode === 'combined'
            ? 'Shows completed task history together with every numeric task input line for this goal.'
            : 'Uses your task history for this goal (completed tasks and earned points).'}
        </div>
      </div>

      <div className="goal-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 className="goal-section-title">Tasks</h3>
          <button className="add-goal-btn" onClick={openAddTaskModal} style={{ fontSize: 12, padding: '5px 12px' }}>
            + Add Task
          </button>
        </div>
        {!hasTasks ? (
          <div style={{ padding: '20px 0', color: 'var(--text-tertiary)', fontSize: 13 }}>No tasks yet</div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleTaskDragStart}
            onDragEnd={handleTaskDragEnd}
            onDragCancel={() => setActiveTemplateId(null)}
          >
            <SortableContext items={orderedTemplates.map(t => t.id as unknown as UniqueIdentifier)} strategy={rectSortingStrategy}>
              <div className="goal-task-list">
                {orderedTemplates.map(tpl => (
                  <SortableTaskCard
                    key={tpl.id}
                    goal={goal}
                    template={tpl}
                    onEdit={openEditTaskModal}
                    onDelete={handleDeleteTemplate}
                    canEdit={!justDraggedRef.current && activeTemplateId === null}
                  />
                ))}
              </div>
            </SortableContext>
            <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' }}>
              {activeTemplateId ? (() => {
                const tpl = orderedTemplates.find(t => t.id === Number(activeTemplateId))
                if (!tpl) return null
                return (
                  <div
                    className="goal-task-card overlay"
                    style={((tpl.task_type || 'todo') === 'time-block' || ((tpl.task_type || 'todo') === 'todo' && (tpl.visibility || 'daily') === 'daily'))
                      ? { backgroundColor: goal.color, color: '#fff' }
                      : { borderLeft: `4px solid ${goal.color}`, backgroundColor: 'var(--surface)' }}
                  >
                    <div className="goal-task-card-main">
                      <div className="goal-task-card-info">
                        <div className="goal-task-card-title" style={(tpl.task_type || 'todo') === 'time-block' || ((tpl.task_type || 'todo') === 'todo' && (tpl.visibility || 'daily') === 'daily') ? undefined : { color: 'var(--text-primary)' }}>
                          {tpl.title}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })() : null}
            </DragOverlay>
          </DndContext>
        )}
      </div>

      {showAddTask && (
        <div className="modal-overlay" onClick={closeTaskModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">{editingTemplateId !== null ? 'Edit Task' : 'Add Task'}</div>
              <button className="modal-close" onClick={closeTaskModal}>x</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <div className="task-type-selector">
                  {(['time-block', 'todo', 'tracker'] as TaskType[]).map(tt => (
                    <button
                      key={tt}
                      type="button"
                      className={`task-type-btn ${taskForm.task_type === tt ? 'active' : ''}`}
                      onClick={() => {
                        const vis: TaskVisibility = tt === 'time-block' ? 'daily' : tt === 'tracker' ? 'daily' : 'daily'
                        setTaskForm({ ...taskForm, task_type: tt, visibility: vis })
                      }}
                    >
                      <div className="task-type-btn-label">{TASK_TYPE_INFO[tt].label}</div>
                      <div className="task-type-btn-desc">{TASK_TYPE_INFO[tt].desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Title</label>
                <input className="form-input" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} placeholder={
                  taskForm.task_type === 'time-block' ? 'e.g. CS 301, Club meeting' :
                  taskForm.task_type === 'tracker' ? 'e.g. Log calories, Track water' :
                  'e.g. Apply to internship, Read chapter'
                } autoFocus />
              </div>

              {taskForm.task_type === 'time-block' && (
                <div className="form-group">
                  <label className="form-label">Scheduling</label>
                  <div className="task-visibility-toggle">
                    <button type="button" className={taskForm.visibility === 'daily' ? 'active' : ''} onClick={() => setTaskForm({ ...taskForm, visibility: 'daily' })}>
                      Fixed time
                    </button>
                    <button type="button" className={taskForm.visibility === 'flexible' ? 'active' : ''} onClick={() => setTaskForm({ ...taskForm, visibility: 'flexible' })}>
                      Flexible
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                    {taskForm.visibility === 'daily' ? 'Appears on calendar at the same time every day' : 'Drag onto calendar when needed'}
                  </div>
                </div>
              )}

              {taskForm.task_type === 'todo' && (
                <div className="form-group">
                  <label className="form-label">Visibility</label>
                  <div className="task-visibility-toggle">
                    <button type="button" className={taskForm.visibility === 'daily' ? 'active' : ''} onClick={() => setTaskForm({ ...taskForm, visibility: 'daily' })}>
                      Show every day
                    </button>
                    <button type="button" className={taskForm.visibility === 'optional' ? 'active' : ''} onClick={() => setTaskForm({ ...taskForm, visibility: 'optional' })}>
                      Optional
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>
                    {taskForm.visibility === 'daily' ? 'Always shows in your task list' : 'Available to add from a drawer when you want'}
                  </div>
                </div>
              )}

              {taskForm.task_type === 'time-block' && taskForm.visibility === 'daily' && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Start</label>
                    <input className="form-input" type="time" value={taskForm.start_time} onChange={e => setTaskForm({ ...taskForm, start_time: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">End</label>
                    <input className="form-input" type="time" value={taskForm.end_time} onChange={e => setTaskForm({ ...taskForm, end_time: e.target.value })} />
                  </div>
                </div>
              )}

              {taskForm.task_type === 'time-block' && taskForm.visibility === 'flexible' && (
                <div className="form-group">
                  <label className="form-label">Default Duration (minutes)</label>
                  <input className="form-input" type="number" min={5} step={5} value={taskForm.default_duration} onChange={e => setTaskForm({ ...taskForm, default_duration: Number(e.target.value) })} />
                </div>
              )}

              {taskForm.task_type === 'todo' && (
                <div className="form-group">
                  <label className="form-label">Points</label>
                  <input className="form-input" type="number" min={0} value={taskForm.points} onChange={e => setTaskForm({ ...taskForm, points: Number(e.target.value) })} />
                </div>
              )}

              {taskForm.task_type === 'tracker' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Increment per tap</label>
                    <input className="form-input" type="number" min={0} value={taskForm.contributes_value || 1} onChange={e => setTaskForm({ ...taskForm, contributes_value: Number(e.target.value) })} />
                  </div>
                  {goal?.metric_name && (
                    <div className="form-group">
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={!!taskForm.feeds_goal_metric}
                          onChange={e => setTaskForm({ ...taskForm, feeds_goal_metric: e.target.checked ? 1 : 0 })}
                        />
                        <span className="form-label" style={{ margin: 0 }}>Feeds "{goal.metric_name}" metric</span>
                      </label>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>When checked, this tracker's value contributes to the goal's headline metric</div>
                    </div>
                  )}
                </>
              )}

              <div className="form-group">
                <label className="form-label">Repeat Schedule</label>
                <div className="repeat-presets">
                  {PRESET_SCHEDULES.map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`repeat-preset-btn ${taskForm.repeat_days === opt.value || (opt.value === 'custom' && !PRESET_VALUES.includes(taskForm.repeat_days)) ? 'active' : ''}`}
                      onClick={() => {
                        if (opt.value === 'custom') {
                          setTaskForm({ ...taskForm, repeat_days: '' })
                        } else {
                          setTaskForm({ ...taskForm, repeat_days: opt.value })
                        }
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {!PRESET_VALUES.includes(taskForm.repeat_days) && (
                  <div className="custom-day-picker">
                    {DAY_BUTTONS.map(d => {
                      const selected = taskForm.repeat_days.split(',').filter(Boolean).includes(d.key)
                      return (
                        <button
                          key={d.key}
                          type="button"
                          className={`day-btn ${selected ? 'active' : ''}`}
                          onClick={() => {
                            const days = taskForm.repeat_days.split(',').filter(Boolean)
                            const next = selected ? days.filter(x => x !== d.key) : [...days, d.key]
                            setTaskForm({ ...taskForm, repeat_days: next.join(',') })
                          }}
                        >
                          {d.label}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="form-divider" />
              <TaskInputBuilder
                inputs={taskForm.inputs}
                onChange={inputs => setTaskForm({ ...taskForm, inputs })}
                goalMetricName={goal?.metric_name}
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={closeTaskModal}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveTask}>
                {editingTemplateId !== null ? 'Save Changes' : 'Add Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEdit && (
        <GoalFormModal
          goal={goal}
          onClose={() => setShowEdit(false)}
          onSave={() => { setShowEdit(false); load(); onRefresh() }}
        />
      )}
    </div>
  )
}
