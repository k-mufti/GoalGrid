import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'
import SleepPrepPanel from './SleepPrepPanel'
import HumanBodyModel from './HumanBodyModel'

type MetricVal = { value_number: number | null; value_bool: number | null }

export default function DailyMetricsBar({ date }: { date: string }) {
  const [metrics, setMetrics] = useState<Record<string, MetricVal>>({})
  const [calInput, setCalInput] = useState('')

  const load = useCallback(async (d: string) => {
    const mets = await api.dailyMetrics.list(d)
    const map: Record<string, MetricVal> = {}
    mets.forEach(m => { map[m.metric_key] = { value_number: m.value_number, value_bool: m.value_bool } })
    setMetrics(map)
  }, [])

  useEffect(() => { load(date) }, [date, load])

  const save = (key: string, patch: { value_number?: number | null; value_bool?: boolean | null }) => {
    setMetrics(prev => ({
      ...prev,
      [key]: {
        value_number: patch.value_number !== undefined ? (patch.value_number as number | null) : prev[key]?.value_number ?? null,
        value_bool:   patch.value_bool   !== undefined ? (patch.value_bool ? 1 : 0)            : prev[key]?.value_bool   ?? null,
      },
    }))
    api.dailyMetrics.save({ date, metric_key: key, ...patch }).catch(console.error)
  }

  const num   = (key: string) => metrics[key]?.value_number ?? null
  const bool  = (key: string) => !!metrics[key]?.value_bool
  const water  = num('water_cups') ?? 0
  const cal    = num('calories') ?? 0
  const steps  = num('steps') ?? 0
  const prot   = num('protein') ?? 0
  const quran  = num('quran_pages') ?? 0

  const commitCalories = () => {
    const delta = parseFloat(calInput)
    if (isNaN(delta)) { setCalInput(''); return }
    const next = Math.max(0, cal + delta)
    save('calories', { value_number: next })
    setCalInput('')
  }

  const PRAYERS = [
    { key: 'fajr',    label: 'Fajr'    },
    { key: 'dhuhr',   label: 'Dhuhr'   },
    { key: 'asr',     label: 'Asr'     },
    { key: 'maghrib', label: 'Maghrib' },
    { key: 'isha',    label: 'Isha'    },
  ]


  return (
    <div className="metrics-bar">
      <div className="metrics-layout">

        {/* FAR LEFT — 3D body model */}
        <div className="metrics-model-col">
          <HumanBodyModel />
        </div>

        {/* CENTER — prayer bar + bento */}
        <div className="metrics-bento-col">
          <div className="prayer-squares">
            {PRAYERS.map(p => (
              <button
                key={p.key}
                className={`prayer-sq${bool(p.key) ? ' prayer-sq--on' : ''}`}
                onClick={() => save(p.key, { value_bool: !bool(p.key) })}
                title={p.label}
              >
                {p.label[0]}
              </button>
            ))}
          </div>
          <div className="metrics-bento">
            {/* Left column: water + quran */}
            <div className="bento-left-col">
              <div className="bento-block bento-block--water">
                <div className="bento-block__label">Water</div>
                <div className="bento-block__big">{water}<span className="bento-block__unit"> cups</span></div>
                <div className="bento-block__controls">
                  <button onClick={() => save('water_cups', { value_number: Math.max(0, water - 1) })}>−</button>
                  <button onClick={() => save('water_cups', { value_number: water + 1 })}>+</button>
                </div>
                <div className="bento-water__cups">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <button
                      key={i}
                      className={`water-cup${i < water ? ' water-cup--filled' : ''}`}
                      onClick={() => save('water_cups', { value_number: i < water ? i : i + 1 })}
                      aria-label={`${i + 1} cups`}
                    />
                  ))}
                </div>
              </div>
              <div className="bento-block bento-block--quran">
                <div className="bento-block__label">Quran</div>
                <div className="bento-block__big">{quran}<span className="bento-block__unit"> pg</span></div>
                <div className="bento-block__controls">
                  <button onClick={() => save('quran_pages', { value_number: Math.max(0, quran - 1) })}>−</button>
                  <button onClick={() => save('quran_pages', { value_number: quran + 1 })}>+</button>
                </div>
              </div>
            </div>
            {/* Body */}
            <div className="bento-block bento-block--body bento-block--body-card">
              <div className="bento-block__label">Body</div>
              <div className="body-inner-grid">
                <div className="body-cell body-cell--full">
                  <div className="body-cell__label">Calories</div>
                  <div className="body-cell__row body-cell__row--cal">
                    <span className="cal-total">{cal}</span>
                    <span className="body-cell__unit">kcal</span>
                    <input
                      className="bento-block__input body-cell__input cal-delta-input"
                      type="number"
                      placeholder="+200"
                      value={calInput}
                      onChange={e => setCalInput(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') commitCalories() }}
                    />
                  </div>
                </div>
                <div className="body-cell">
                  <div className="body-cell__label">Steps</div>
                  <div className="body-cell__row body-cell__row--counter">
                    <button className="body-cell__adj" onClick={() => save('steps', { value_number: Math.max(0, (steps ?? 0) - 500) })}>−</button>
                    <input
                      className="bento-block__input body-cell__input body-cell__input--sm"
                      type="number"
                      value={steps}
                      onChange={e => save('steps', { value_number: e.target.value === '' ? 0 : Number(e.target.value) })}
                    />
                    <button className="body-cell__adj" onClick={() => save('steps', { value_number: (steps ?? 0) + 500 })}>+</button>
                  </div>
                </div>
                <div className="body-cell">
                  <div className="body-cell__label">Protein</div>
                  <div className="body-cell__row body-cell__row--counter">
                    <button className="body-cell__adj" onClick={() => save('protein', { value_number: Math.max(0, (prot ?? 0) - 5) })}>−</button>
                    <input
                      className="bento-block__input body-cell__input body-cell__input--sm"
                      type="number"
                      value={prot}
                      onChange={e => save('protein', { value_number: e.target.value === '' ? 0 : Number(e.target.value) })}
                    />
                    <button className="body-cell__adj" onClick={() => save('protein', { value_number: (prot ?? 0) + 5 })}>+</button>
                    <span className="body-cell__unit">g</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT — timer stack */}
        <div className="metrics-timers-col">
          <SleepPrepPanel />
        </div>

      </div>{/* end metrics-layout */}
    </div>
  )
}
