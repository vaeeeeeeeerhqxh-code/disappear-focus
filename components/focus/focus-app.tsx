'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useMotion } from '@/components/site/motion-provider'
import {
  focusActions,
  formatClock,
  LONG_EVERY,
  MODE_LABEL,
  remainingMs,
  useFocusState,
  type FocusMode,
} from '@/lib/focus-store'
import { WorkshopSound } from '@/lib/workshop-sound'
import { FocusArtifact } from './focus-artifact'
import { FocusTasks } from './focus-tasks'
import { FocusHistory, FocusSettings } from './focus-history'

const MODES: FocusMode[] = ['focus', 'short', 'long']
const SHORT_LABEL: Record<FocusMode, string> = { focus: 'Фокус', short: 'Отдых', long: 'Длинный' }

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    setNow(Date.now())
    if (!active) return
    const id = window.setInterval(() => setNow(Date.now()), 250)
    const sync = () => setNow(Date.now())
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
    }
  }, [active])
  return now
}

export function FocusApp() {
  const state = useFocusState()
  const { motion, toggleMotion } = useMotion()
  const [hydrated, setHydrated] = useState(false)
  const [soundOn, setSoundOn] = useState(false)
  const soundRef = useRef<WorkshopSound | null>(null)
  const running = state.status === 'running'
  const now = useNow(running)

  useEffect(() => setHydrated(true), [])

  useEffect(() => {
    if (running && focusActions.tick(now)) soundRef.current?.chime()
  }, [running, now])

  const remaining = remainingMs(state, now)
  const progress = state.planned > 0 ? 1 - remaining / state.planned : 0
  const clock = formatClock(remaining)

  useEffect(() => {
    const base = 'Focus — disappear'
    document.title = state.status === 'idle' ? base : `${clock} · ${MODE_LABEL[state.mode]} — disappear`
    return () => {
      document.title = base
    }
  }, [clock, state.status, state.mode])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
      e.preventDefault()
      if (state.status === 'running') focusActions.pause()
      else focusActions.start()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.status])

  useEffect(() => () => soundRef.current?.dispose(), [])

  const toggleSound = () => {
    if (!soundRef.current) soundRef.current = new WorkshopSound()
    if (soundRef.current.enabled) {
      soundRef.current.disable()
      setSoundOn(false)
    } else if (soundRef.current.enable()) {
      setSoundOn(true)
    }
  }

  const activeTask = state.tasks.find((t) => t.id === state.activeTaskId) ?? null
  const cyclePos = state.streak % LONG_EVERY
  const isFocus = state.mode === 'focus'

  let phrase = ''
  if (state.status === 'running') phrase = isFocus ? 'Энергия собирается.' : 'Энергия медленно отпускает.'
  else if (state.status === 'paused') phrase = 'Время удержано. Энергия ждёт.'
  else if (state.lastCompleted) phrase = state.lastCompleted.mode === 'focus' ? 'Разряд. Сессия завершена — теперь отдых.' : 'Отдых окончен. Механизм готов.'
  else phrase = isFocus ? 'Механизм ждёт первого движения.' : 'Сосуд полон. Отдохни.'

  const motionLabel = motion ? 'Выключить анимацию' : 'Включить анимацию'

  return (
    <>
      <a
        href="#timer"
        className="sr-only z-[60] rounded bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Перейти к таймеру
      </a>
      <header className="fixed inset-x-0 top-0 z-50">
        <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 px-5 md:px-10">
          <div className="flex items-center gap-5">
            <a href="https://vaeeeeeeeerhqxh-code.github.io/disappear-portfolio/" className="font-display text-2xl leading-none tracking-tight text-foreground">
              disappear
            </a>
            <a
              href="https://vaeeeeeeeerhqxh-code.github.io/disappear-portfolio/#projects"
              className="hidden items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:flex"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Вернуться на сайт
            </a>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              aria-label={soundOn ? 'Выключить звук' : 'Включить звук завершения'}
              title={soundOn ? 'Выключить звук' : 'Включить звук завершения'}
              className="flex size-10 items-center justify-center rounded-full border border-line text-muted-foreground transition-colors hover:border-brass hover:text-foreground aria-pressed:border-teal/70 aria-pressed:text-teal"
            >
              {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={toggleMotion}
              aria-label={motionLabel}
              title={motionLabel}
              className="flex h-10 items-center gap-2 rounded-full border border-line px-3.5 text-xs text-muted-foreground transition-colors hover:border-brass hover:text-foreground"
            >
              {motion ? <Pause className="size-3.5" aria-hidden="true" /> : <Play className="size-3.5" aria-hidden="true" />}
              <span className="hidden sm:inline" aria-hidden="true">
                {motionLabel}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main>
        <section
          id="timer"
          aria-labelledby="focus-title"
          className="relative mx-auto grid min-h-svh max-w-[90rem] items-center gap-6 px-5 pb-16 pt-20 md:grid-cols-12 md:px-10"
        >
          <div className="order-2 md:order-1 md:col-span-6 lg:col-span-5">
            <p className="mb-3 text-xs uppercase tracking-[0.28em] text-brass">Мастерская · второй артефакт</p>
            <h1 id="focus-title" className="mb-8 font-display text-6xl leading-none text-foreground md:text-7xl">
              Focus
            </h1>

            <div role="radiogroup" aria-label="Режим" className="mb-8 inline-flex rounded-full border border-line p-1">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={state.mode === m}
                  disabled={running && state.mode !== m}
                  onClick={() => focusActions.setMode(m)}
                  title={running && state.mode !== m ? 'Сначала поставьте паузу' : `${MODE_LABEL[m]} · ${state.durations[m]} мин`}
                  className="rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 aria-checked:bg-foreground aria-checked:text-background"
                >
                  {SHORT_LABEL[m]}
                  <span className="ml-1.5 tabular-nums opacity-70">{state.durations[m]}</span>
                </button>
              ))}
            </div>

            <p
              className={`font-sans text-[clamp(4.5rem,15vw,9.5rem)] font-extralight leading-none tracking-tight tabular-nums ${
                isFocus ? 'text-foreground' : 'text-[#e2d6ae]'
              } ${hydrated ? '' : 'opacity-0'}`}
              aria-hidden="true"
            >
              {clock}
            </p>
            <p className="sr-only" aria-live="off">
              {`Осталось ${clock}`}
            </p>
            <p role="status" aria-live="polite" className="mt-4 min-h-6 font-display text-xl italic text-teal">
              {hydrated ? phrase : ''}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (running ? focusActions.pause() : focusActions.start())}
                className="flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-sm font-medium text-background transition-colors hover:bg-teal"
              >
                {running ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
                {running ? 'Пауза' : state.status === 'paused' ? 'Продолжить' : 'Начать'}
              </button>
              <button
                type="button"
                onClick={() => focusActions.reset()}
                disabled={state.status === 'idle'}
                className="flex h-12 items-center gap-2 rounded-full border border-line px-5 text-sm text-foreground transition-colors hover:border-brass disabled:opacity-40 disabled:hover:border-line"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Сбросить
              </button>
              <span className="text-xs text-muted-foreground">Пробел — старт и пауза</span>
            </div>

            <div className="mt-10 grid gap-4 border-t border-line pt-6 text-sm sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs uppercase tracking-[0.2em] text-brass">Сейчас</p>
                {activeTask ? (
                  <p className="truncate text-foreground">{activeTask.text}</p>
                ) : (
                  <a href="#tasks-title" className="link-line text-muted-foreground hover:text-foreground">
                    Выбрать задачу
                  </a>
                )}
              </div>
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.2em] text-brass">До длинного отдыха</p>
                <div className="flex items-center gap-2" aria-label={`Сессий в цикле: ${cyclePos} из ${LONG_EVERY}`} role="img">
                  {Array.from({ length: LONG_EVERY }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 w-8 rounded-full ${i < cyclePos ? 'bg-teal shadow-[0_0_8px_rgb(98_227_211/0.7)]' : 'bg-line'}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="order-1 h-[40svh] min-h-[280px] md:order-2 md:col-span-6 md:h-[82svh] md:max-h-[820px] lg:col-span-7">
            <FocusArtifact
              progress={progress}
              status={state.status}
              mode={state.mode}
              motion={motion}
              dischargeKey={state.lastCompleted?.id ?? null}
            />
          </div>
        </section>

        <div className="mx-auto grid max-w-[90rem] grid-cols-1 gap-5 px-5 pb-24 md:grid-cols-12 md:px-10">
          <div className="min-w-0 md:col-span-7">
            <FocusTasks tasks={state.tasks} activeTaskId={state.activeTaskId} />
          </div>
          <div className="flex min-w-0 flex-col gap-5 md:col-span-5">
            <FocusSettings durations={state.durations} status={state.status} mode={state.mode} />
            <FocusHistory history={state.history} />
          </div>
        </div>

        <footer className="mx-auto max-w-[90rem] border-t border-line px-5 py-8 text-xs text-muted-foreground md:px-10">
          Таймер, задачи и история хранятся только в этом браузере. Закрытая вкладка не теряет сессию.
        </footer>
      </main>
    </>
  )
}
