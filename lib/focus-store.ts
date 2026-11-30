'use client'

import { useSyncExternalStore } from 'react'

export type FocusMode = 'focus' | 'short' | 'long'
export type FocusStatus = 'idle' | 'running' | 'paused'

export type FocusTask = { id: string; text: string; done: boolean }
export type FocusSession = { id: string; mode: FocusMode; minutes: number; completedAt: number; task: string | null }

export type FocusState = {
  v: 1
  mode: FocusMode
  durations: Record<FocusMode, number>
  status: FocusStatus
  endAt: number | null
  remaining: number
  planned: number
  sessionId: string | null
  streak: number
  tasks: FocusTask[]
  activeTaskId: string | null
  history: FocusSession[]
  lastCompleted: { id: string; mode: FocusMode; at: number } | null
}

// GitHub Pages projects share an origin; keep this app separate from earlier versions.
const KEY = 'disappear-focus.state.v1'
const HISTORY_LIMIT = 200
const TASK_LIMIT = 40
export const LONG_EVERY = 4

export const DURATION_LIMITS: Record<FocusMode, [number, number]> = {
  focus: [1, 120],
  short: [1, 30],
  long: [1, 60],
}

export const MODE_LABEL: Record<FocusMode, string> = {
  focus: 'Фокус',
  short: 'Короткий отдых',
  long: 'Длинный отдых',
}

const minutes = (m: number) => m * 60_000

const DEFAULT: FocusState = {
  v: 1,
  mode: 'focus',
  durations: { focus: 25, short: 5, long: 15 },
  status: 'idle',
  endAt: null,
  remaining: minutes(25),
  planned: minutes(25),
  sessionId: null,
  streak: 0,
  tasks: [],
  activeTaskId: null,
  history: [],
  lastCompleted: null,
}

const MODES: FocusMode[] = ['focus', 'short', 'long']
const isMode = (v: unknown): v is FocusMode => typeof v === 'string' && (MODES as string[]).includes(v)
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const clampInt = (v: number, [lo, hi]: [number, number]) => Math.min(hi, Math.max(lo, Math.round(v)))

function sanitize(raw: unknown): FocusState {
  if (!raw || typeof raw !== 'object') return DEFAULT
  const r = raw as Partial<FocusState>
  const mode = isMode(r.mode) ? r.mode : 'focus'
  const d = (r.durations ?? {}) as Partial<Record<FocusMode, number>>
  const durations = {
    focus: clampInt(num(d.focus, 25), DURATION_LIMITS.focus),
    short: clampInt(num(d.short, 5), DURATION_LIMITS.short),
    long: clampInt(num(d.long, 15), DURATION_LIMITS.long),
  }
  const status: FocusStatus = r.status === 'running' || r.status === 'paused' ? r.status : 'idle'
  const planned = Math.max(1000, num(r.planned, minutes(durations[mode])))
  const endAt = status === 'running' ? num(r.endAt, 0) || null : null
  const tasks = Array.isArray(r.tasks)
    ? r.tasks
        .filter((t): t is FocusTask => !!t && typeof t.id === 'string' && typeof t.text === 'string')
        .slice(0, TASK_LIMIT)
        .map((t) => ({ id: t.id, text: t.text.slice(0, 140), done: !!t.done }))
    : []
  const history = Array.isArray(r.history)
    ? r.history
        .filter((h): h is FocusSession => !!h && typeof h.id === 'string' && isMode(h.mode) && typeof h.completedAt === 'number')
        .slice(0, HISTORY_LIMIT)
        .map((h) => ({ ...h, minutes: num(h.minutes, 0), task: typeof h.task === 'string' ? h.task : null }))
    : []
  return {
    v: 1,
    mode,
    durations,
    status: status === 'running' && !endAt ? 'idle' : status,
    endAt,
    remaining: status === 'idle' ? minutes(durations[mode]) : Math.max(0, Math.min(planned, num(r.remaining, planned))),
    planned: status === 'idle' ? minutes(durations[mode]) : planned,
    sessionId: status === 'idle' ? null : typeof r.sessionId === 'string' ? r.sessionId : null,
    streak: Math.max(0, Math.round(num(r.streak, 0))),
    tasks,
    activeTaskId: tasks.some((t) => t.id === r.activeTaskId) ? (r.activeTaskId as string) : null,
    history,
    lastCompleted: r.lastCompleted && isMode(r.lastCompleted.mode) ? r.lastCompleted : null,
  }
}

let state: FocusState = DEFAULT
let loaded = false
const listeners = new Set<() => void>()

function readStorage(): FocusState {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT
  } catch {
    return DEFAULT
  }
}

function ensureLoaded() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  state = readStorage()
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    state = readStorage()
    emit()
  })
}

function emit() {
  listeners.forEach((l) => l())
}

function commit(next: FocusState) {
  state = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage can be full or blocked (private mode) — the timer keeps working in memory.
  }
  emit()
}

const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

function idleFor(s: FocusState, mode: FocusMode): FocusState {
  const ms = minutes(s.durations[mode])
  return { ...s, mode, status: 'idle', endAt: null, remaining: ms, planned: ms, sessionId: null }
}

export const focusActions = {
  start() {
    ensureLoaded()
    const s = state
    if (s.status === 'running') return
    const now = Date.now()
    const remaining = s.status === 'idle' ? minutes(s.durations[s.mode]) : s.remaining
    if (remaining <= 0) return
    commit({
      ...s,
      status: 'running',
      endAt: now + remaining,
      remaining,
      planned: s.status === 'idle' ? remaining : s.planned,
      sessionId: s.sessionId ?? uid(),
      lastCompleted: null,
    })
  },
  pause() {
    ensureLoaded()
    const s = state
    if (s.status !== 'running' || !s.endAt) return
    const remaining = s.endAt - Date.now()
    if (remaining <= 0) {
      focusActions.tick()
      return
    }
    commit({ ...s, status: 'paused', endAt: null, remaining })
  },
  reset() {
    ensureLoaded()
    commit(idleFor(state, state.mode))
  },
  setMode(mode: FocusMode) {
    ensureLoaded()
    if (state.status === 'running' || state.mode === mode) return
    commit({ ...idleFor(state, mode), lastCompleted: null })
  },
  setDuration(mode: FocusMode, value: number) {
    ensureLoaded()
    const s = state
    const durations = { ...s.durations, [mode]: clampInt(value, DURATION_LIMITS[mode]) }
    const next = { ...s, durations }
    commit(s.status === 'idle' && s.mode === mode ? idleFor(next, mode) : next)
  },
  /** Finishes the running session exactly once, even with several tabs or after a reload. */
  tick(now = Date.now()) {
    ensureLoaded()
    if (state.status !== 'running' || !state.endAt || now < state.endAt) return false
    const fresh = readStorage()
    const s = fresh.status === 'running' && fresh.sessionId === state.sessionId ? fresh : state
    if (s.status !== 'running' || !s.endAt || !s.sessionId) {
      state = fresh
      emit()
      return false
    }
    const id = s.sessionId
    if (s.history.some((h) => h.id === id)) {
      commit(idleFor(s, s.mode === 'focus' ? 'short' : 'focus'))
      return false
    }
    const task = s.tasks.find((t) => t.id === s.activeTaskId)
    const entry: FocusSession = {
      id,
      mode: s.mode,
      minutes: Math.round(s.planned / 60_000),
      completedAt: s.endAt,
      task: s.mode === 'focus' && task ? task.text : null,
    }
    const streak = s.mode === 'focus' ? s.streak + 1 : s.mode === 'long' ? 0 : s.streak
    const nextMode: FocusMode = s.mode === 'focus' ? (streak % LONG_EVERY === 0 ? 'long' : 'short') : 'focus'
    commit({
      ...idleFor({ ...s, streak, history: [entry, ...s.history].slice(0, HISTORY_LIMIT) }, nextMode),
      lastCompleted: { id, mode: s.mode, at: s.endAt },
    })
    return true
  },
  dismissCompleted() {
    ensureLoaded()
    if (state.lastCompleted) commit({ ...state, lastCompleted: null })
  },
  addTask(text: string) {
    ensureLoaded()
    const clean = text.trim().slice(0, 140)
    if (!clean || state.tasks.length >= TASK_LIMIT) return false
    const task = { id: uid(), text: clean, done: false }
    commit({ ...state, tasks: [...state.tasks, task], activeTaskId: state.activeTaskId ?? task.id })
    return true
  },
  toggleTask(id: string) {
    ensureLoaded()
    const tasks = state.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    const active = tasks.find((t) => t.id === state.activeTaskId)
    commit({ ...state, tasks, activeTaskId: active?.done ? (tasks.find((t) => !t.done)?.id ?? null) : state.activeTaskId })
  },
  removeTask(id: string) {
    ensureLoaded()
    const tasks = state.tasks.filter((t) => t.id !== id)
    commit({
      ...state,
      tasks,
      activeTaskId: state.activeTaskId === id ? (tasks.find((t) => !t.done)?.id ?? null) : state.activeTaskId,
    })
  },
  setActiveTask(id: string | null) {
    ensureLoaded()
    commit({ ...state, activeTaskId: id && state.tasks.some((t) => t.id === id) ? id : null })
  },
  clearHistory() {
    ensureLoaded()
    commit({ ...state, history: [] })
  },
}

function subscribe(listener: () => void) {
  ensureLoaded()
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  ensureLoaded()
  return state
}

const getServerSnapshot = () => DEFAULT

export function useFocusState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

export function remainingMs(s: FocusState, now: number) {
  if (s.status === 'running' && s.endAt) return Math.max(0, s.endAt - now)
  return s.remaining
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
