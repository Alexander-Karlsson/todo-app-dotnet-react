import { useEffect, useState } from 'react'
import { messagesFrom } from '../api/client'
import { getHealth } from '../api/health'
import { createTodo, deleteTodo, listTodos, updateTodo, type Todo } from '../api/todos'
import { emptyMessage, remainingLabel, type TodoFilter } from '../model'
import { AddTodoForm } from './AddTodoForm'
import { ApiStatus, type HealthState } from './ApiStatus'
import { TodoFilters } from './TodoFilters'
import { TodoItem } from './TodoItem'

export function TodoScreen() {
  const [todos, setTodos] = useState<Todo[]>([])
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filter, setFilter] = useState<TodoFilter>('all')
  const [reloadKey, setReloadKey] = useState(0)
  const [health, setHealth] = useState<HealthState>({ phase: 'loading' })
  const [pendingIds, setPendingIds] = useState<ReadonlySet<number>>(() => new Set())
  const [itemErrors, setItemErrors] = useState<ReadonlyMap<number, readonly string[]>>(() => new Map())

  useEffect(() => {
    const controller = new AbortController()

    listTodos(controller.signal)
      .then((items) => {
        if (controller.signal.aborted) {
          return
        }

        setTodos(items)
        setLoadState('ready')
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        setLoadState('error')
        setLoadError(messagesFrom(error)[0] ?? 'Could not load tasks.')
      })

    return () => {
      controller.abort()
    }
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()

    getHealth(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) {
          return
        }

        setHealth({ phase: 'ready', status: result.status })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        setHealth({ phase: 'error', message: messagesFrom(error)[0] ?? 'Could not reach the API.' })
      })

    return () => {
      controller.abort()
    }
  }, [reloadKey])

  const remaining = todos.filter((todo) => !todo.isCompleted).length
  const counts: Record<TodoFilter, number> = {
    all: todos.length,
    active: remaining,
    completed: todos.length - remaining,
  }
  const visible = todos.filter((todo) => {
    if (filter === 'active') {
      return !todo.isCompleted
    }

    if (filter === 'completed') {
      return todo.isCompleted
    }

    return true
  })

  function retry() {
    setLoadState('loading')
    setLoadError(null)
    setHealth({ phase: 'loading' })
    setReloadKey((key) => key + 1)
  }

  async function handleAdd(title: string) {
    const created = await createTodo(title)
    setTodos((current) => [created, ...current])
    setFilter((current) => (current === 'completed' ? 'all' : current))
  }

  async function withItem(id: number, action: () => Promise<void>) {
    setPendingIds((current) => new Set(current).add(id))
    setItemErrors((current) => {
      const next = new Map(current)
      next.delete(id)
      return next
    })

    try {
      await action()
    } catch (error: unknown) {
      setItemErrors((current) => new Map(current).set(id, messagesFrom(error)))
    } finally {
      setPendingIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }

  function handleToggle(todo: Todo) {
    void withItem(todo.id, async () => {
      const updated = await updateTodo(todo.id, todo.title, !todo.isCompleted)
      setTodos((current) => current.map((item) => (item.id === todo.id ? updated : item)))
    })
  }

  function handleDelete(todo: Todo) {
    void withItem(todo.id, async () => {
      await deleteTodo(todo.id)
      setTodos((current) => current.filter((item) => item.id !== todo.id))
    })
  }

  async function handleUpdate(todo: Todo, title: string) {
    const updated = await updateTodo(todo.id, title, todo.isCompleted)
    setTodos((current) => current.map((item) => (item.id === todo.id ? updated : item)))
    setItemErrors((current) => {
      const next = new Map(current)
      next.delete(todo.id)
      return next
    })
  }

  return (
    <main className="page">
      <div className="panel" aria-busy={loadState === 'loading'}>
        <header className="masthead">
          <div className="intro">
            <p className="eyebrow">Portfolio</p>
            <h1>
              <span className="mark" aria-hidden="true">
                <svg viewBox="0 0 32 32" width="36" height="36">
                  <rect width="32" height="32" rx="9" fill="currentColor" />
                  <path
                    d="M8 16.5 13.2 22 24 10"
                    fill="none"
                    stroke="var(--surface)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              ToDo
            </h1>
            <p className="lede">Newest tasks stay at the top.</p>
          </div>
          <ApiStatus health={health} />
        </header>

        {loadState === 'loading' && (
          <p className="state" role="status">
            Loading tasks…
          </p>
        )}

        {loadState === 'error' && (
          <div className="alert" role="alert">
            <p>{loadError}</p>
            <button type="button" className="button button-ghost" onClick={retry}>
              Retry
            </button>
          </div>
        )}

        {loadState === 'ready' && (
          <>
            <AddTodoForm onAdd={handleAdd} />
            <div className="toolbar">
              <p className="remaining" aria-live="polite">
                {remainingLabel(remaining)}
              </p>
              <TodoFilters value={filter} counts={counts} onChange={setFilter} />
            </div>
            {visible.length === 0 ? (
              <p className="state">{emptyMessage(filter)}</p>
            ) : (
              <ul className="todo-list" aria-label="Tasks">
                {visible.map((todo) => (
                  <TodoItem
                    key={todo.id}
                    todo={todo}
                    pending={pendingIds.has(todo.id)}
                    errors={itemErrors.get(todo.id) ?? []}
                    onToggle={handleToggle}
                    onUpdate={handleUpdate}
                    onDelete={handleDelete}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </main>
  )
}
