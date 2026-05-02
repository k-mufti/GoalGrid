import { useEffect, useMemo, useState } from 'react'
import type { Goal, GoalType } from '../types'
import { api } from '../api'

interface Props {
  goal?: Goal
  onClose: () => void
  onSave: () => void
}

const DEFAULT_COLORS = ['#007bff', '#28a745', '#ffc107', '#dc3545', '#6f42c1', '#fd7e14', '#20c997', '#6c757d', '#e83e8c', '#17a2b8']

function normalizeHexColor(input: string): string | null {
  const s = input.trim()
  const m = s.match(/^#?([0-9a-fA-F]{6})$/)
  if (!m) return null
  return `#${m[1].toLowerCase()}`
}

export default function GoalFormModal({ goal, onClose, onSave }: Props) {
  const [name, setName] = useState(goal?.name || '')
  const [goalType, setGoalType] = useState<GoalType>(goal?.goal_type || 'habit')
  const [color, setColor] = useState(goal?.color || DEFAULT_COLORS[0])
  const [customHex, setCustomHex] = useState(goal?.color || DEFAULT_COLORS[0])
  const [targetDate, setTargetDate] = useState(goal?.target_date || '')
  const [notes, setNotes] = useState(goal?.notes || '')
  const [metricName, setMetricName] = useState(goal?.metric_name || '')
  const [metricUnit, setMetricUnit] = useState(goal?.metric_unit || '')
  const [metricTarget, setMetricTarget] = useState<number>(goal?.metric_target || 0)
  const [metricPeriod, setMetricPeriod] = useState<string>(goal?.metric_period || 'weekly')
  const [isHealthHub, setIsHealthHub] = useState(!!goal?.is_health_hub)

  const normalizedColor = useMemo(() => normalizeHexColor(color) || DEFAULT_COLORS[0], [color])
  const isCustom = useMemo(() => !DEFAULT_COLORS.includes(normalizedColor), [normalizedColor])

  useEffect(() => {
    setCustomHex(normalizedColor)
  }, [normalizedColor])

  const handleSubmit = async () => {
    if (!name.trim()) return
    const data: any = {
      name: name.trim(),
      type: 'forever',
      goal_type: goalType,
      color: normalizedColor,
      target_date: targetDate || null,
      notes,
      metric_name: metricName || null,
      metric_unit: metricUnit || null,
      metric_target: metricTarget > 0 ? metricTarget : null,
      metric_period: metricName ? metricPeriod : null,
      is_health_hub: isHealthHub ? 1 : 0,
    }
    if (goal) {
      await api.goals.update(goal.id, data)
    } else {
      await api.goals.create(data)
    }
    onSave()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">{goal ? 'Edit Goal' : 'New Goal'}</div>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Name</label>
            <input
              className="form-input"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Goal name"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Goal Type</label>
            <div className="task-type-selector">
              <button
                type="button"
                className={`task-type-btn ${goalType === 'milestone' ? 'active' : ''}`}
                onClick={() => setGoalType('milestone')}
              >
                <div className="task-type-btn-label">Milestone</div>
                <div className="task-type-btn-desc">Reach a target</div>
              </button>
              <button
                type="button"
                className={`task-type-btn ${goalType === 'habit' ? 'active' : ''}`}
                onClick={() => setGoalType('habit')}
              >
                <div className="task-type-btn-label">Habit</div>
                <div className="task-type-btn-desc">Build consistency</div>
              </button>
              <button
                type="button"
                className={`task-type-btn ${goalType === 'project' ? 'active' : ''}`}
                onClick={() => setGoalType('project')}
              >
                <div className="task-type-btn-label">Project</div>
                <div className="task-type-btn-desc">Complete tasks</div>
              </button>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Target Date (optional)</label>
            <input
              className="form-input"
              type="date"
              value={targetDate}
              onChange={e => setTargetDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Color</label>
            <div className="color-picker">
              {DEFAULT_COLORS.map(c => (
                <div
                  key={c}
                  className={`color-swatch ${normalizedColor === c ? 'selected' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                />
              ))}
              <div
                className={`color-swatch color-swatch-custom ${isCustom ? 'selected' : ''}`}
                style={{ backgroundColor: normalizedColor }}
                onClick={() => {
                  // keep current color; just makes "custom" feel selectable
                  const n = normalizeHexColor(customHex) || normalizedColor
                  setColor(n)
                }}
                title="Custom color"
              />
            </div>
            <div className="custom-color-row">
              <input
                className="color-custom-input"
                type="color"
                value={normalizedColor}
                onChange={e => setColor(e.target.value)}
                aria-label="Custom color picker"
              />
              <input
                className="form-input color-custom-hex"
                value={customHex}
                onChange={e => setCustomHex(e.target.value)}
                onBlur={() => {
                  const n = normalizeHexColor(customHex)
                  if (n) setColor(n)
                  else setCustomHex(normalizedColor)
                }}
                placeholder="#rrggbb"
                inputMode="text"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
              <button
                type="button"
                className="btn-secondary color-custom-apply"
                onClick={() => {
                  const n = normalizeHexColor(customHex)
                  if (n) setColor(n)
                  else setCustomHex(normalizedColor)
                }}
              >
                Apply
              </button>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <textarea
              className="form-input"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={3}
              placeholder="Optional notes..."
              style={{ resize: 'vertical' }}
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isHealthHub}
                onChange={e => setIsHealthHub(e.target.checked)}
              />
              <span className="form-label" style={{ margin: 0 }}>Use this goal as the Health sidebar in Calendar</span>
            </label>
          </div>

          <div className="form-divider" />
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: 'var(--text-secondary)' }}>Metric Tracking (optional)</div>

          <div className="form-group">
            <label className="form-label">Metric Name</label>
            <input
              className="form-input"
              value={metricName}
              onChange={e => setMetricName(e.target.value)}
              placeholder={goalType === 'milestone' ? 'e.g. Weight, Savings' : goalType === 'habit' ? 'e.g. Days, Sessions' : 'e.g. Tasks'}
            />
          </div>
          {metricName && (
            <>
              <div className="form-group">
                <label className="form-label">Unit</label>
                <input
                  className="form-input"
                  value={metricUnit}
                  onChange={e => setMetricUnit(e.target.value)}
                  placeholder={goalType === 'milestone' ? 'e.g. lbs, $' : goalType === 'habit' ? 'e.g. days, sessions' : 'e.g. tasks'}
                />
              </div>
              {goalType !== 'project' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Period</label>
                    <select className="form-input" value={metricPeriod} onChange={e => setMetricPeriod(e.target.value)}>
                      <option value="daily">Daily</option>
                      <option value="weekly">Weekly</option>
                      <option value="none">All-time</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Target ({metricUnit || 'units'})</label>
                    <input
                      className="form-input"
                      type="number"
                      min={0}
                      value={metricTarget}
                      onChange={e => setMetricTarget(Number(e.target.value))}
                      placeholder={goalType === 'milestone' ? 'e.g. 160' : 'e.g. 5'}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit}>
            {goal ? 'Save Changes' : 'Create Goal'}
          </button>
        </div>
      </div>
    </div>
  )
}
