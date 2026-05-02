import { useState } from 'react'
import type { TaskInstance } from '../types'
import { api } from '../api'

interface Props {
  task: TaskInstance
  onClose: () => void
  onSave: () => void
}

export default function TaskModal({ task, onClose, onSave }: Props) {
  const [title, setTitle] = useState(task.title)
  const [startTime, setStartTime] = useState(task.start_time || '')
  const [endTime, setEndTime] = useState(task.end_time || '')
  const [points, setPoints] = useState(task.points)
  const [status, setStatus] = useState(task.status)
  const [hasTime, setHasTime] = useState(Boolean(task.start_time && task.end_time))

  const handleSave = async () => {
    await api.taskInstances.update(task.id, {
      title,
      start_time: hasTime ? startTime : null,
      end_time: hasTime ? endTime : null,
      points,
      status,
    })
    onSave()
  }

  const handleComplete = async () => {
    await api.taskInstances.update(task.id, {
      title,
      start_time: hasTime ? startTime : null,
      end_time: hasTime ? endTime : null,
      points,
      status: 'completed',
    })
    onSave()
  }

  const handleSkip = async () => {
    await api.taskInstances.update(task.id, {
      title,
      start_time: hasTime ? startTime : null,
      end_time: hasTime ? endTime : null,
      points,
      status: 'skipped',
    })
    onSave()
  }

  const handleDelete = async () => {
    await api.taskInstances.delete(task.id)
    onSave()
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="modal-title">{task.title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              {task.goal_name}
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>x</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Title</label>
            <input
              className="form-input"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={hasTime}
                onChange={e => setHasTime(e.target.checked)}
                style={{ width: 'auto', margin: 0 }}
              />
              Schedule specific time
            </label>
          </div>
          {hasTime && (
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Start</label>
                <input
                  className="form-input"
                  type="time"
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                />
              </div>
              <div className="form-group">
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
          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-input"
              value={status}
              onChange={e => setStatus(e.target.value as TaskInstance['status'])}
            >
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="skipped">Skipped</option>
            </select>
          </div>
        </div>
        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {status !== 'completed' && (
              <button className="btn-primary" onClick={handleComplete}>
                Complete (+{points}pt)
              </button>
            )}
            {status !== 'skipped' && (
              <button className="btn-secondary" onClick={handleSkip}>Skip</button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-secondary" style={{ color: '#dc2626' }} onClick={handleDelete}>
              Delete
            </button>
            <button className="btn-primary" onClick={handleSave}>Save</button>
          </div>
        </div>
      </div>
    </div>
  )
}
