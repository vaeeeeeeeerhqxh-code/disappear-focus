'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { focusActions, type FocusTask } from '@/lib/focus-store'

export function FocusTasks({ tasks, activeTaskId }: { tasks: FocusTask[]; activeTaskId: string | null }) {
  const [text, setText] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (focusActions.addTask(text)) setText('')
  }

  const open = tasks.filter((t) => !t.done).length

  return (
    <section aria-labelledby="tasks-title" className="rounded-sm border border-line bg-surface/60 p-6 md:p-8">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 id="tasks-title" className="font-display text-3xl text-foreground">
          Задачи
        </h2>
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {tasks.length ? `${open} в работе из ${tasks.length}` : 'пока пусто'}
        </p>
      </div>

      <form onSubmit={submit} className="mb-6 flex gap-2">
        <label htmlFor="task-input" className="sr-only">
          Новая задача
        </label>
        <input
          id="task-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault()
          }}
          maxLength={140}
          placeholder="Над чем работаешь?"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-teal focus-visible:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="flex h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm text-foreground transition-colors hover:border-brass disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden="true" />
          Добавить
        </button>
      </form>

      {tasks.length === 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          Добавь задачу и отметь её как текущую — она попадёт в историю вместе с завершённой сессией.
        </p>
      ) : (
        <fieldset>
          <legend className="sr-only">Текущая задача для сессии</legend>
          <ul className="divide-y divide-line">
            {tasks.map((task) => (
              <li key={task.id} className="flex items-center gap-3 py-3">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => focusActions.toggleTask(task.id)}
                  aria-label={`Выполнено: ${task.text}`}
                  className="size-4 shrink-0 accent-[var(--teal)]"
                />
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="radio"
                    name="active-task"
                    checked={activeTaskId === task.id}
                    disabled={task.done}
                    onChange={() => focusActions.setActiveTask(task.id)}
                    className="peer sr-only"
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-sm ${task.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}
                  >
                    {task.text}
                  </span>
                  <span className="shrink-0 rounded-full border border-transparent px-2.5 py-0.5 text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground peer-checked:border-teal/60 peer-checked:text-teal peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-teal">
                    {activeTaskId === task.id ? 'сейчас' : task.done ? 'готово' : 'выбрать'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => focusActions.removeTask(task.id)}
                  aria-label={`Удалить задачу: ${task.text}`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </section>
  )
}
