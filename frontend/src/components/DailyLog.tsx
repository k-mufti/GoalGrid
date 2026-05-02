import React, { useState, useEffect, useRef, useCallback } from 'react'
import { api } from '../api'
import type { CachedTask } from '../types'


// An hour's content is stored as JSON array of items
type ChipItem = { kind: 'chip'; cachedId: number; title: string; color: string }
type TextItem = { kind: 'text'; value: string }
type HourItem = ChipItem | TextItem

const CHIP_COLORS = [
  '#6366f1', '#0ea5e9', '#10b981', '#f59e0b',
  '#ef4444', '#8b5cf6', '#ec4899',
]

function parseItems(raw: string): HourItem[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed
  } catch {}
  return [{ kind: 'text', value: raw }]
}

function serializeItems(items: HourItem[]): string {
  const meaningful = items.filter(it => it.kind === 'chip' || (it.kind === 'text' && it.value.trim()))
  if (!meaningful.length) return ''
  return JSON.stringify(meaningful)
}

function getTextItem(items: HourItem[]): string {
  const t = items.find(i => i.kind === 'text') as TextItem | undefined
  return t?.value ?? ''
}

type PrayerTime = { name: string; hour: number; minute: number }

const DEFAULT_PRAYERS: PrayerTime[] = [
  { name: 'Fajr',    hour: 5,  minute: 30 },
  { name: 'Dhuhr',   hour: 13, minute: 0  },
  { name: 'Asr',     hour: 16, minute: 30 },
  { name: 'Maghrib', hour: 19, minute: 0  },
  { name: 'Isha',    hour: 20, minute: 45 },
]

function parsePrayerTimes(data: Record<string, string>): PrayerTime[] {
  const names = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
  const labels = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']
  return names.map((key, i) => {
    const raw = data[key] || ''
    const [hStr, mStr] = raw.split(':')
    const h = parseInt(hStr, 10)
    const m = parseInt(mStr, 10)
    if (isNaN(h) || isNaN(m)) return DEFAULT_PRAYERS[i]
    return { name: labels[i], hour: h, minute: m }
  })
}


const DEFAULT_START_HOUR = 6
const DEFAULT_END_HOUR = 22

function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatHour(h: number): string {
  if (h === 0) return '12 AM'
  if (h === 12) return '12 PM'
  if (h < 12) return `${h} AM`
  return `${h - 12} PM`
}

function formatPrayerTime(h: number, m: number): string {
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hh = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`
}

// Build segments: groups of hours split by prayers
type HourRow  = { kind: 'hour'; hour: number }
type PrayerBreak = { kind: 'prayer'; name: string; hour: number; minute: number }
type Segment  = { hours: HourRow[]; prayerAfter: PrayerBreak | null }

function buildSegments(start: number, end: number, prayers: PrayerTime[]): Segment[] {
  const segments: Segment[] = []
  let current: HourRow[] = []
  for (let h = start; h <= end; h++) {
    current.push({ kind: 'hour', hour: h })
    const p = prayers.find(pr => pr.hour === h)
    if (p) {
      segments.push({ hours: current, prayerAfter: { kind: 'prayer', ...p } })
      current = []
    }
  }
  if (current.length > 0) segments.push({ hours: current, prayerAfter: null })
  return segments
}

export default function DailyLog({ onDateChange, date: dateProp }: { onDateChange?: (d: string) => void; date?: string }) {
  const [date, setDate] = useState(dateProp ?? todayISO())
  const [entries, setEntries] = useState<Record<number, HourItem[]>>({})
  const [prayers, setPrayers] = useState<PrayerTime[]>(DEFAULT_PRAYERS)
  const [cached, setCached] = useState<CachedTask[]>([])
  const [newCached, setNewCached] = useState('')
  const [newCachedColor, setNewCachedColor] = useState(CHIP_COLORS[0])
  const [customColor, setCustomColor] = useState('#14b8a6')
  const [dragOverHour, setDragOverHour] = useState<number | null>(null)
  const [showAdd, setShowAdd] = useState(false)
  const [cacheCollapsed, setCacheCollapsed] = useState(() => localStorage.getItem('quicktasks_collapsed') === '1')
  const [goalOfToday, setGoalOfToday] = useState('')
  const [goldOfToday, setGoldOfToday] = useState('')
  const [sidebarDragId, setSidebarDragId] = useState<number | null>(null)
  const [sidebarDragOverId, setSidebarDragOverId] = useState<number | null>(null)
  const saveTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})  
  const [nowTime, setNowTime] = useState(() => { const d = new Date(); return { h: d.getHours(), m: d.getMinutes() } })
  useEffect(() => {
    const tick = () => { const d = new Date(); setNowTime({ h: d.getHours(), m: d.getMinutes() }) }
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [])

  const loadAll = useCallback(async (d: string) => {
    const [hours, cts] = await Promise.all([
      api.hourlyLogs.list(d),
      api.cachedTasks.list(),
    ])
    const entryMap: Record<number, HourItem[]> = {}
    hours.forEach(h => { entryMap[h.hour] = parseItems(h.text) })
    setEntries(entryMap)
    setCached(cts)
    // Fetch prayer times (non-blocking, falls back to defaults on error)
    api.prayerTimes.get(d).then(data => setPrayers(parsePrayerTimes(data as any))).catch(() => {})
  }, [])

  useEffect(() => { if (dateProp) setDate(dateProp) }, [dateProp])

  useEffect(() => {
    setGoalOfToday(localStorage.getItem(`goal_of_today_${date}`) ?? '')
    setGoldOfToday(localStorage.getItem(`gold_of_today_${date}`) ?? '')
  }, [date])

  const saveGoalOfToday = (v: string) => { setGoalOfToday(v); localStorage.setItem(`goal_of_today_${date}`, v) }
  const saveGoldOfToday = (v: string) => { setGoldOfToday(v); localStorage.setItem(`gold_of_today_${date}`, v) }
  const toggleCacheCollapsed = () => setCacheCollapsed(v => { const next = !v; localStorage.setItem('quicktasks_collapsed', next ? '1' : '0'); return next })

  const changeDate = (d: string) => {
    setDate(d)
    onDateChange?.(d)
  }

  useEffect(() => { loadAll(date) }, [date, loadAll])
  useEffect(() => { onDateChange?.(date) }, []) // sync initial date

  const saveHourItems = (hour: number, items: HourItem[]) => {
    setEntries(prev => ({ ...prev, [hour]: items }))
    if (saveTimers.current[hour]) clearTimeout(saveTimers.current[hour])
    saveTimers.current[hour] = setTimeout(() => {
      api.hourlyLogs.save(date, hour, serializeItems(items)).catch(console.error)
    }, 400)
  }

  const updateHourText = (hour: number, value: string) => {
    const items = entries[hour] ?? []
    const chips = items.filter(i => i.kind === 'chip')
    saveHourItems(hour, [...chips, { kind: 'text', value }])
  }

  const removeChip = (hour: number, cachedId: number) => {
    const items = entries[hour] ?? []
    saveHourItems(hour, items.filter(i => !(i.kind === 'chip' && i.cachedId === cachedId)))
  }

  const addCached = async () => {
    const title = newCached.trim()
    if (!title) return
    const row = await api.cachedTasks.create(title, newCachedColor)
    setCached(prev => [...prev, row])
    setNewCached('')
  }

  const removeCached = async (id: number) => {
    await api.cachedTasks.delete(id)
    setCached(prev => prev.filter(c => c.id !== id))
  }

  const handleDrop = (hour: number, e: React.DragEvent) => {
    e.preventDefault()
    const raw = e.dataTransfer.getData('text/cached-task')
    if (!raw) return
    try {
      const { id, title, color } = JSON.parse(raw) as { id: number; title: string; color: string }
      const items = entries[hour] ?? []
      const alreadyHas = items.some(i => i.kind === 'chip' && i.cachedId === id)
      if (!alreadyHas) saveHourItems(hour, [...items, { kind: 'chip', cachedId: id, title, color }])
    } catch {}
    setDragOverHour(null)
  }

  const fajr = prayers.find(p => p.name === 'Fajr')
  const isha  = prayers.find(p => p.name === 'Isha')
  const startHour = fajr && fajr.hour < DEFAULT_START_HOUR ? fajr.hour : DEFAULT_START_HOUR
  const endHour   = isha  && isha.hour  > DEFAULT_END_HOUR  ? isha.hour  : DEFAULT_END_HOUR
  const segments = buildSegments(startHour, endHour, prayers)

  return (
    <div className="daily-log">
      <div className="daily-log__body">
        <div className="daily-log__canvas">
          <div className="canvas-goal-box canvas-goal-box--black">
            <span className="canvas-goal-box__label">GOAL OF TODAY</span>
            <input className="canvas-goal-box__input" placeholder="What is your intention for today?" value={goalOfToday} onChange={e => saveGoalOfToday(e.target.value)} />
          </div>
          {segments.map((seg, si) => (
            <div key={si} className="canvas-segment-wrap">
              <section className="canvas-segment">
                {seg.hours.map(row => {
                  const h = row.hour
                  const items = entries[h] ?? []
                  const chips = items.filter(i => i.kind === 'chip') as ChipItem[]
                  const textVal = getTextItem(items)
                  return (
                    <React.Fragment key={h}>
                    {(() => { const isNow = date === todayISO() && nowTime.h === h; return (
                    <div
                      className={`hour-row${dragOverHour === h ? ' hour-row--drag' : ''}${isNow ? ' hour-row--now' : ''}`}
                      data-now-time={isNow ? `${nowTime.h % 12 || 12}:${String(nowTime.m).padStart(2,'0')} ${nowTime.h >= 12 ? 'PM' : 'AM'}` : undefined}
                      onDragOver={e => { e.preventDefault(); setDragOverHour(h) }}
                      onDragLeave={() => setDragOverHour(curr => curr === h ? null : curr)}
                      onDrop={e => handleDrop(h, e)}
                    >
                      <div className="hour-row__label">{formatHour(h)}</div>
                      <div className="hour-row__content">
                        {chips.map(chip => (
                          <span
                            key={chip.cachedId}
                            className="hour-chip"
                            style={{ background: chip.color }}
                          >
                            {chip.title}
                            <button
                              className="hour-chip__remove"
                              onClick={() => removeChip(h, chip.cachedId)}
                              aria-label="Remove"
                            >×</button>
                          </span>
                        ))}
                        <input
                          className="hour-row__input"
                          type="text"
                          placeholder={chips.length ? '' : 'What did you do?'}
                          value={textVal}
                          onChange={e => updateHourText(h, e.target.value)}
                        />
                      </div>
                    </div>
                    )})()}
                    </React.Fragment>
                  )
                })}
              </section>
              {seg.prayerAfter && (
                <div className="prayer-break">
                  <span className="prayer-break__line" />
                  <span className="prayer-break__label">
                    {formatPrayerTime(seg.prayerAfter.hour, seg.prayerAfter.minute)}
                    &nbsp;&middot;&nbsp;
                    {seg.prayerAfter.name}
                  </span>
                  <span className="prayer-break__line" />
                </div>
              )}
            </div>
          ))}
        </div>

        <aside className="daily-log__cache">
          <h3 className="daily-log__section-title" onClick={toggleCacheCollapsed} style={{ cursor: 'pointer', userSelect: 'none' }}>
            Quick tasks <span style={{ fontSize: 10, opacity: 0.5, marginLeft: 4 }}>{cacheCollapsed ? '▶' : '▼'}</span>
          </h3>
          {!cacheCollapsed && <>
            <div className="cached-list">
              {cached.map(c => (
                <div
                  key={c.id}
                  className={`cached-chip-block${sidebarDragOverId === c.id && sidebarDragId !== c.id ? ' cached-chip-block--drop-target' : ''}`}
                  style={{ background: c.color, opacity: sidebarDragId === c.id ? 0.4 : 1 }}
                  draggable
                  onDragStart={e => {
                    setSidebarDragId(c.id)
                    e.dataTransfer.setData('text/cached-task', JSON.stringify({ id: c.id, title: c.title, color: c.color }))
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onDragEnd={() => { setSidebarDragId(null); setSidebarDragOverId(null) }}
                  onDragOver={e => { e.preventDefault(); e.stopPropagation(); setSidebarDragOverId(c.id) }}
                  onDragLeave={() => setSidebarDragOverId(null)}
                  onDrop={e => {
                    e.stopPropagation()
                    if (sidebarDragId === null || sidebarDragId === c.id) return
                    const from = cached.findIndex(x => x.id === sidebarDragId)
                    const to   = cached.findIndex(x => x.id === c.id)
                    if (from === -1 || to === -1) return
                    const next = [...cached]
                    const [moved] = next.splice(from, 1)
                    next.splice(to, 0, moved)
                    const reordered = next.map((x, i) => ({ ...x, sort_order: i }))
                    setCached(reordered)
                    api.cachedTasks.reorder(reordered.map(x => ({ id: x.id, sort_order: x.sort_order ?? 0 }))).catch(console.error)
                    setSidebarDragId(null); setSidebarDragOverId(null)
                  }}
                >
                  <span className="cached-chip-block__drag">⠿</span>
                  <span className="cached-chip-block__title">{c.title}</span>
                  <button className="cached-chip-block__remove" onClick={() => removeCached(c.id)} aria-label="Remove">×</button>
                </div>
              ))}
              {cached.length === 0 && <div className="cached-empty">No quick tasks yet.</div>}
            </div>

            <button className="cached-add-toggle" onClick={() => setShowAdd(v => !v)}>
              {showAdd ? '− Hide' : '+ Add task'}
            </button>

            {showAdd && (
              <div className="cached-add">
                <div className="cached-add__colors">
                  {CHIP_COLORS.map(col => (
                    <button
                      key={col}
                      className={`cached-color-swatch${newCachedColor === col ? ' cached-color-swatch--active' : ''}`}
                      style={{ background: col }}
                      onClick={() => setNewCachedColor(col)}
                      aria-label={col}
                    />
                  ))}
                  <div className={`cached-color-swatch cached-color-swatch--custom${!CHIP_COLORS.includes(newCachedColor) ? ' cached-color-swatch--active' : ''}`} style={{ background: customColor }}>
                    <input
                      type="color"
                      value={customColor}
                      onChange={e => { setCustomColor(e.target.value); setNewCachedColor(e.target.value) }}
                      onClick={() => setNewCachedColor(customColor)}
                      className="cached-custom-color-input"
                      title="Custom color"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Task name"
                  value={newCached}
                  onChange={e => setNewCached(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { addCached(); setShowAdd(false) } }}
                  autoFocus
                />
                <button onClick={() => { addCached(); setShowAdd(false) }}>Add</button>
              </div>
            )}
          </>}
        </aside>

      </div>

      <div className="daily-log__body daily-log__body--footer">
        <div className="daily-log__canvas">
          <div className="canvas-goal-box canvas-goal-box--gold">
            <span className="canvas-goal-box__label">GOLD OF TODAY</span>
            <input className="canvas-goal-box__input" placeholder="What was your win today?" value={goldOfToday} onChange={e => saveGoldOfToday(e.target.value)} />
          </div>
        </div>
      </div>

    </div>
  )
}
