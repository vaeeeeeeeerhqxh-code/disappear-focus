'use client'

import { useState } from 'react'
import { DURATION_LIMITS, focusActions, MODE_LABEL, type FocusMode, type FocusSession, type FocusStatus } from '@/lib/focus-store'

const timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })
const dayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })

function sameDay(a: number, b: number) {
  const x = new Date(a)
  const y = new Date(b)
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate()
}

export function FocusHistory({ history }: { history: FocusSession[] }) {
  const [confirming, setConfirming] = useState(false)
  const now = Date.now()
  const today = history.filter((h) => sameDay(h.completedAt, now))
  const focusToday = today.filter((h) => h.mode === 'focus')
  const minutesToday = focusToday.reduce((sum, h) => sum + h.minutes, 0)

  return (
    <section aria-labelledby="history-title" className="rounded-sm border border-line bg-surface/60 p-6 md:p-8">
      <h2 id="history-title" className="mb-6 font-display text-3xl text-foreground">
        История
      </h2>
      <dl className="mb-6 grid grid-cols-2 gap-4 border-b border-line pb-6">
        <div>
          <dt className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">Сессий сегодня</dt>
          <dd className="font-display text-4xl tabular-nums text-foreground">{focusToday.length}</dd>
        </div>
        <div>
          <dt className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">Минут фокуса</dt>
          <dd className="font-display text-4xl tabular-nums text-foreground">{minutesToday}</dd>
        </div>
      </dl>

      {history.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Завершённые сессии появятся здесь. История хранится только в этом браузере.
        </p>
      ) : (
        <>
          <ol className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {history.slice(0, 30).map((h) => (
              <li key={h.id} className="flex items-baseline gap-3 text-sm">
                <span className="w-14 shrink-0 tabular-nums text-muted-foreground">
                  {sameDay(h.completedAt, now) ? timeFmt.format(h.completedAt) : dayFmt.format(h.completedAt)}
                </span>
                <span className={h.mode === 'focus' ? 'text-teal' : 'text-brass'}>{MODE_LABEL[h.mode]}</span>
                <span className="tabular-nums text-muted-foreground">{h.minutes} мин</span>
                {h.task && <span className="min-w-0 flex-1 truncate text-foreground/80">— {h.task}</span>}
              </li>
            ))}
          </ol>
          <div className="mt-6 flex items-center gap-3 text-xs">
            {confirming ? (
              <>
                <span className="text-muted-foreground">Стереть всю историю?</span>
                <button
                  type="button"
                  onClick={() => {
                    focusActions.clearHistory()
                    setConfirming(false)
                  }}
                  className="link-line text-foreground hover:text-teal"
                >
                  Да, стереть
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="link-line text-muted-foreground hover:text-foreground">
                  Отмена
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="link-line text-muted-foreground hover:text-foreground">
                Очистить историю
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}

export function FocusSettings({
  durations,
  status,
  mode,
}: {
  durations: Record<FocusMode, number>
  status: FocusStatus
  mode: FocusMode
}) {
  const modes: FocusMode[] = ['focus', 'short', 'long']
  return (
    <section aria-labelledby="settings-title" className="rounded-sm border border-line bg-surface/60 p-6 md:p-8">
      <h2 id="settings-title" className="mb-2 font-display text-3xl text-foreground">
        Длительность
      </h2>
      <p className="mb-6 text-sm text-muted-foreground">
        {status === 'idle'
          ? 'В минутах. Длинный отдых наступает после каждой четвёртой сессии.'
          : 'Новые значения применятся со следующей сессии — текущая не изменится.'}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {modes.map((m) => {
          const [min, max] = DURATION_LIMITS[m]
          return (
            <div key={m}>
              <label htmlFor={`dur-${m}`} className="mb-2 block text-xs leading-tight text-muted-foreground">
                {MODE_LABEL[m]}
              </label>
              <input
                id={`dur-${m}`}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                value={durations[m]}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  if (Number.isFinite(v) && e.target.value !== '') focusActions.setDuration(m, v)
                }}
                aria-describedby={m === mode && status !== 'idle' ? 'settings-title' : undefined}
                className="h-11 w-full rounded-sm border border-line bg-background/60 px-3 text-lg tabular-nums text-foreground focus-visible:border-teal focus-visible:outline-none"
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}
