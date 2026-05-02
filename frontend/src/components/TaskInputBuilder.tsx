import type { TaskInputType } from '../types'

export interface TaskInputDraft {
  client_id: string
  label: string
  input_type: TaskInputType
  unit: string
  options: string
  required: boolean
  feeds_goal_metric: boolean
}

interface Props {
  inputs: TaskInputDraft[]
  onChange: (inputs: TaskInputDraft[]) => void
  goalMetricName?: string | null
}

const INPUT_TYPE_OPTIONS: Array<{ value: TaskInputType; label: string }> = [
  { value: 'number', label: 'Number' },
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'select', label: 'Select' },
]

function createDraft(input_type: TaskInputType): TaskInputDraft {
  return {
    client_id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label: '',
    input_type,
    unit: '',
    options: '',
    required: false,
    feeds_goal_metric: false,
  }
}

export default function TaskInputBuilder({ inputs, onChange, goalMetricName }: Props) {
  const updateInput = (clientId: string, patch: Partial<TaskInputDraft>) => {
    onChange(inputs.map(input => {
      if (input.client_id !== clientId) return input

      const next = { ...input, ...patch }
      if (patch.input_type && patch.input_type !== 'number') {
        next.unit = ''
        next.feeds_goal_metric = false
      }
      if (patch.input_type && patch.input_type !== 'select') {
        next.options = ''
      }
      return next
    }))
  }

  const removeInput = (clientId: string) => {
    onChange(inputs.filter(input => input.client_id !== clientId))
  }

  const markPrimaryMetricInput = (clientId: string) => {
    const current = inputs.find(input => input.client_id === clientId)
    const nextValue = !current?.feeds_goal_metric
    onChange(inputs.map(input => ({
      ...input,
      feeds_goal_metric: nextValue ? input.client_id === clientId : false,
    })))
  }

  return (
    <div className="task-input-builder">
      <div className="task-input-builder-top">
        <div>
          <div className="task-input-builder-title">Inputs</div>
          <div className="task-input-builder-copy">
            Add any values this task should capture when you complete it.
          </div>
        </div>
        <div className="task-input-builder-actions">
          <button type="button" className="repeat-preset-btn" onClick={() => onChange([...inputs, createDraft('number')])}>
            + Number
          </button>
          <button type="button" className="repeat-preset-btn" onClick={() => onChange([...inputs, createDraft('short_text')])}>
            + Text
          </button>
          <button type="button" className="repeat-preset-btn" onClick={() => onChange([...inputs, createDraft('select')])}>
            + Select
          </button>
        </div>
      </div>

      {inputs.length === 0 ? (
        <div className="task-input-empty">
          No task inputs yet. Add one if this task should capture numbers, notes, or labels when completed.
        </div>
      ) : (
        <div className="task-input-list">
          {inputs.map(input => (
            <div key={input.client_id} className="task-input-card">
              <div className="task-input-card-top">
                <div className="task-input-card-heading">Input</div>
                <button type="button" className="goal-task-card-delete" onClick={() => removeInput(input.client_id)} title="Remove input">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>

              <div className="form-row">
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Label</label>
                  <input
                    className="form-input"
                    value={input.label}
                    onChange={e => updateInput(input.client_id, { label: e.target.value })}
                    placeholder={input.input_type === 'number' ? 'e.g. Pages memorized' : 'e.g. Surah'}
                  />
                </div>
                <div className="form-group" style={{ width: 160 }}>
                  <label className="form-label">Type</label>
                  <select
                    className="form-input"
                    value={input.input_type}
                    onChange={e => updateInput(input.client_id, { input_type: e.target.value as TaskInputType })}
                  >
                    {INPUT_TYPE_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {input.input_type === 'number' && (
                <div className="form-row">
                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">Unit</label>
                    <input
                      className="form-input"
                      value={input.unit}
                      onChange={e => updateInput(input.client_id, { unit: e.target.value })}
                      placeholder="e.g. pages, minutes"
                    />
                  </div>
                  <div className="form-group task-input-toggle-group">
                    <label className="task-input-inline-toggle">
                      <input
                        type="checkbox"
                        checked={input.required}
                        onChange={e => updateInput(input.client_id, { required: e.target.checked })}
                      />
                      <span>Required</span>
                    </label>
                    <label className="task-input-inline-toggle">
                      <input
                        type="checkbox"
                        checked={input.feeds_goal_metric}
                        onChange={() => markPrimaryMetricInput(input.client_id)}
                      />
                      <span>{goalMetricName ? `Feeds "${goalMetricName}"` : 'Feeds goal progress'}</span>
                    </label>
                  </div>
                </div>
              )}

              {(input.input_type === 'short_text' || input.input_type === 'long_text') && (
                <div className="task-input-toggle-group">
                  <label className="task-input-inline-toggle">
                    <input
                      type="checkbox"
                      checked={input.required}
                      onChange={e => updateInput(input.client_id, { required: e.target.checked })}
                    />
                    <span>Required</span>
                  </label>
                </div>
              )}

              {input.input_type === 'select' && (
                <>
                  <div className="form-group">
                    <label className="form-label">Options</label>
                    <textarea
                      className="form-input"
                      rows={3}
                      value={input.options}
                      onChange={e => updateInput(input.client_id, { options: e.target.value })}
                      placeholder={'One option per line\nJuz Amma\nAl-Baqarah'}
                      style={{ resize: 'vertical' }}
                    />
                  </div>
                  <div className="task-input-toggle-group">
                    <label className="task-input-inline-toggle">
                      <input
                        type="checkbox"
                        checked={input.required}
                        onChange={e => updateInput(input.client_id, { required: e.target.checked })}
                      />
                      <span>Required</span>
                    </label>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {inputs.some(input => input.feeds_goal_metric) && (
        <div className="task-input-helper">
          One numeric input can drive headline goal progress. Every numeric input will still appear in the goal analytics.
        </div>
      )}
    </div>
  )
}
