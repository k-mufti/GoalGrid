import { useState } from 'react'
import type { Goal, TaskType } from '../types'
import { api } from '../api'
import { formatLocalDate } from '../utils/date'

interface Props {
  goals: Goal[]
  onClose: () => void
  onSave: () => void
}

const TASK_TYPE_INFO: Record<TaskType, { label: string; desc: string }> = {
  'time-block': { label: 'Time Block', desc: 'Calendar event' },
  'todo': { label: 'To-Do', desc: 'Task to complete' },
  'tracker': { label: 'Tracker', desc: 'Increment a number' },
}

export default function QuickAddTask({ goals, onClose, onSave }: Props) {
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null)
  const [taskType, setTaskType] = useState<TaskType>('todo')
  const [title, setTitle] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [points, setPoints] = useState(10)
  const [saving, setSaving] = useState(false)

  const today = formatLocalDate(new Date())

  const handleSubmit = async () => {
    if (!selectedGoal || !title.trim()) return
    setSaving(true)
    try {
      const isTimeBlock = taskType === 'time-block'
      const isTracker = taskType === 'tracker'
      await api.taskInstances.create({
        goal_id: selectedGoal.id,
        title: title.trim(),
        scheduled_date: today,
        start_time: isTimeBlock && startTime ? startTime : null,
        end_time: isTimeBlock && endTime ? endTime : null,
        points: isTimeBlock || isTracker ? 0 : points,
        task_type: taskType,
        visibility: 'daily',
        contributes_value: isTracker ? 0 : null,
      })
      onSave()
    } catch (e) {
      console.error(e)
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal quick-add-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">
            {selectedGoal ? 'Add Task' : 'Choose Goal'}
          </div>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>
        <div className="modal-body">
          {!selectedGoal ? (
            <div className="quick-add-goals">
              {goals.length === 0 ? (
                <p style={{ color: 'var(--text-tertiary)', textAlign: 'center', padding: '20px 0' }}>
                  No goals yet. Create a goal first.
                </p>
              ) : (
                goals.map(goal => (
                  <button
                    key={goal.id}
                    className="quick-add-goal-btn"
                    style={{ backgroundColor: goal.color }}
                    onClick={() => setSelectedGoal(goal)}
                  >
                    {goal.name}
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="quick-add-form">
              <button
                className="quick-add-back"
                onClick={() => setSelectedGoal(null)}
              >
                <span className="quick-add-back-dot" style={{ backgroundColor: selectedGoal.color }} />
                {selectedGoal.name}
              </button>

              <div className="form-group">
                <div className="task-type-selector">
                  {(['time-block', 'todo', 'tracker'] as TaskType[]).map(tt => (
                    <button
                      key={tt}
                      type="button"
                      className={`task-type-btn ${taskType === tt ? 'active' : ''}`}
                      onClick={() => setTaskType(tt)}
                    >
                      <div className="task-type-btn-label">{TASK_TYPE_INFO[tt].label}</div>
                      <div className="task-type-btn-desc">{TASK_TYPE_INFO[tt].desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Task</label>
                <input
                  className="form-input"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder={
                    taskType === 'time-block' ? 'e.g. Study session, Meeting' :
                    taskType === 'tracker' ? 'e.g. Log water, Track steps' :
                    'What will you do?'
                  }
                  autoFocus
                />
              </div>

              {taskType === 'time-block' && (
                <div className="quick-add-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Start</label>
                    <input
                      className="form-input"
                      type="time"
                      value={startTime}
                      onChange={e => setStartTime(e.target.value)}
                    />
                  </div>
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">End</label>
                    <input
                      className="form-input"
                      type="time"
                      value={endTime}
                      onChange={e => setEndTime(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {taskType === 'todo' && (
                <div className="form-group">
                  <label className="form-label">Points</label>
                  <input
                    className="form-input"
                    type="number"
                    min={0}
                    value={points}
                    onChange={e => setPoints(Number(e.target.value))}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        {selectedGoal && (
          <div className="modal-footer">
            <button className="btn-secondary" onClick={onClose}>Cancel</button>
            <button
              className="btn-primary"
              onClick={handleSubmit}
              disabled={!title.trim() || saving}
            >
              {saving ? 'Adding...' : 'Add Task'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
