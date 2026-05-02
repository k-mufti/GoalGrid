import React, { useState, useEffect } from 'react'

const DEFAULT_BEDTIME = '23:00'

function fmtUp(ms: number): string {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const cs = Math.floor((ms % 1000) / 10)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}<small>.${String(cs).padStart(2,'0')}</small>`
}

function fmtDown(msLeft: number): string {
  const ms = Math.max(0, msLeft)
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const cs = Math.floor((ms % 1000) / 10)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}<small>.${String(cs).padStart(2,'0')}</small>`
}

function getBedtimeMs(bt: string): number {
  const [h, m] = bt.split(':').map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

interface TimerCardProps {
  label: string
  sub: string
  color: string
  running: boolean
  done: boolean
  elapsedMs: number
  totalMs: number
  countUp: boolean
  msLeft?: number
  onStart: () => void
  onReset: () => void
  extra?: React.ReactNode
}

function TimerCard({ label, sub, color, running, done, elapsedMs, totalMs, countUp, msLeft, onStart, onReset, extra }: TimerCardProps) {
  const pct = Math.min(elapsedMs / totalMs, 1)
  const display = countUp ? fmtUp(elapsedMs) : fmtDown(msLeft ?? 0)

  const statusText = done ? 'COMPLETE' : running ? 'LIVE' : 'IDLE'
  const statusClass = done ? 'term-status--done' : running ? 'term-status--live' : 'term-status--idle'

  return (
    <div className={`term-card${done ? ' term-card--done' : running ? ' term-card--running' : ''}`}>
      <div className="term-card__header">
        <span className="term-card__ticker">{label.toUpperCase().replace(/ /g, '_')}</span>
        <span className={`term-status ${statusClass}`}>{statusText}{running && !done ? <span className="term-blink">_</span> : ''}</span>
      </div>
      <div className="term-card__body">
        <div className="term-card__time" style={{ color: done ? '#00ff9f' : running ? color : '#444' }} dangerouslySetInnerHTML={{ __html: display }} />
        <div className="term-card__right">
          {extra}
          <div className="term-card__actions">
            {!running
              ? <button className="term-btn term-btn--start" style={{ '--btn-color': color } as React.CSSProperties} onClick={onStart}>[ RUN ]</button>
              : <button className="term-btn term-btn--reset" onClick={onReset}>[ CLR ]</button>
            }
            {done && <span className="term-done-badge">■ DONE</span>}
          </div>
        </div>
      </div>
      <div className="term-card__track">
        <div className="term-card__fill" style={{ width: `${pct * 100}%`, background: done ? '#00ff9f' : color }} />
      </div>
      <div className="term-card__sub">{sub}</div>
    </div>
  )
}

export default function SleepPrepPanel() {
  const [bedtime, setBedtime] = useState(() => localStorage.getItem('sp_bedtime') || DEFAULT_BEDTIME)
  const [dopamineStart, setDopamineStart] = useState<number | null>(() => {
    const v = localStorage.getItem('sp_dopamine_start'); return v ? Number(v) : null
  })
  const [screenStart, setScreenStart] = useState<number | null>(() => {
    const v = localStorage.getItem('sp_screen_start'); return v ? Number(v) : null
  })
  const [fastStart, setFastStart] = useState<number | null>(() => {
    const v = localStorage.getItem('sp_fast_start'); return v ? Number(v) : null
  })
  const [, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 50)
    return () => clearInterval(id)
  }, [])

  const now = Date.now()

  // Card 1: 30min dopamine detox — counts UP (ms)
  const dopMs = dopamineStart ? now - dopamineStart : 0
  const dopTotalMs = 30 * 60 * 1000
  const dopDone = dopMs >= dopTotalMs

  // Card 2: 1hr no screens before bed — counts DOWN
  const screenCutoff = getBedtimeMs(bedtime) - 3600 * 1000
  const screenMsLeft = Math.max(0, screenCutoff - now)
  const screenTotalMs = 3600 * 1000
  const screenDone = screenMsLeft === 0

  // Card 3: 16hr fast — counts UP (ms)
  const fastMs = fastStart ? now - fastStart : 0
  const fastTotalMs = 16 * 3600 * 1000
  const fastDone = fastMs >= fastTotalMs

  const mkStart = (key: string, setter: (v: number) => void) => () => {
    const t = Date.now(); setter(t); localStorage.setItem(key, String(t))
  }
  const mkReset = (key: string, setter: (v: null) => void) => () => {
    setter(null); localStorage.removeItem(key)
  }

  return (
    <div className="term-stack">
      <TimerCard
        label="Dopamine Detox"
        sub="30 min no screens / input"
        color="#8b5cf6"
        running={!!dopamineStart && !dopDone}
        done={dopDone}
        elapsedMs={dopMs}
        totalMs={dopTotalMs}
        countUp={true}
        onStart={mkStart('sp_dopamine_start', setDopamineStart)}
        onReset={mkReset('sp_dopamine_start', setDopamineStart)}
      />
      <TimerCard
        label="No Screens Before Bed"
        sub="1 hr countdown"
        color="#ef4444"
        running={true}
        done={screenDone}
        elapsedMs={screenTotalMs - screenMsLeft}
        totalMs={screenTotalMs}
        countUp={false}
        msLeft={screenMsLeft}
        onStart={() => {}}
        onReset={() => {}}
        extra={
          <div className="term-bedtime-row">
            <span className="term-bedtime-label">BED_TIME:</span>
            <input type="time" value={bedtime} onChange={e => { setBedtime(e.target.value); localStorage.setItem('sp_bedtime', e.target.value) }} className="term-time-input" />
          </div>
        }
      />
      <TimerCard
        label="Intermittent Fast"
        sub="16 hr no food"
        color="#f59e0b"
        running={!!fastStart && !fastDone}
        done={fastDone}
        elapsedMs={fastMs}
        totalMs={fastTotalMs}
        countUp={true}
        onStart={mkStart('sp_fast_start', setFastStart)}
        onReset={mkReset('sp_fast_start', setFastStart)}
      />
    </div>
  )
}
