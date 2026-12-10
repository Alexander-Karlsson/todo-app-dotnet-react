import { useEffect, useRef, useState, type FormEvent } from 'react'
import { messagesFrom } from '../api/client'
import type { Todo } from '../api/todos'
import { formatTimestamp, TITLE_MAX_LENGTH, validateTitle } from '../model'

type TodoItemProps = {
  todo: Todo
  pending: boolean
  errors: readonly string[]
  onToggle: (todo: Todo) => void
  onUpdate: (todo: Todo, title: string) => Promise<void>
  onDelete: (todo: Todo) => void
}

export function TodoItem({ todo, pending, errors, onToggle, onUpdate, onDelete }: TodoItemProps) {
  const [editing, setEditing] = useState(false)
  const when = formatTimestamp(todo.isCompleted ? (todo.completedAt ?? todo.createdAt) : todo.createdAt)
  const meta = when ? (todo.isCompleted ? `Completed ${when}` : `Added ${when}`) : ''
  const checkboxLabel = todo.isCompleted
    ? `Mark "${todo.title}" as not completed`
    : `Mark "${todo.title}" as completed`

  return (
    <li className={todo.isCompleted ? 'todo completed' : 'todo'} data-pending={pending ? 'true' : 'false'}>
      {editing ? (
        <TodoEditor
          todo={todo}
          onCancel={() => setEditing(false)}
          onSave={async (title) => {
            await onUpdate(todo, title)
            setEditing(false)
          }}
        />
      ) : (
        <div className="todo-row">
          <label className="check">
            <input
              type="checkbox"
              checked={todo.isCompleted}
              disabled={pending}
              onChange={() => onToggle(todo)}
            />
            <span className="sr-only">{checkboxLabel}</span>
          </label>
          <div className="todo-copy">
            <p className="todo-title">{todo.title}</p>
            {meta && <p className="todo-meta">{meta}</p>}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="button button-ghost"
              disabled={pending}
              aria-label={`Edit "${todo.title}"`}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
            <button
              type="button"
              className="button button-ghost button-danger"
              disabled={pending}
              aria-label={`Delete "${todo.title}"`}
              onClick={() => onDelete(todo)}
            >
              Delete
            </button>
          </div>
        </div>
      )}
      {!editing && errors.length > 0 && (
        <div className="alert" role="alert">
          {errors.map((message, index) => (
            <p key={`${index}-${message}`}>{message}</p>
          ))}
        </div>
      )}
    </li>
  )
}

type TodoEditorProps = {
  todo: Todo
  onSave: (title: string) => Promise<void>
  onCancel: () => void
}

function TodoEditor({ todo, onSave, onCancel }: TodoEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(todo.title)
  const [errors, setErrors] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const inputId = `edit-todo-${todo.id}`
  const errorId = `edit-todo-error-${todo.id}`
  const hintId = `edit-todo-hint-${todo.id}`
  const overLimit = draft.length > TITLE_MAX_LENGTH
  const describedBy = [draft.length > 0 ? hintId : null, errors.length > 0 ? errorId : null]
    .filter((id) => id !== null)
    .join(' ')

  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = validateTitle(draft)
    if (!result.ok) {
      setErrors([result.message])
      inputRef.current?.focus()
      return
    }

    if (result.title === todo.title) {
      onCancel()
      return
    }

    setSaving(true)
    setErrors([])
    try {
      await onSave(result.title)
    } catch (error: unknown) {
      setErrors(messagesFrom(error))
      setSaving(false)
      inputRef.current?.focus()
    }
  }

  return (
    <form className="edit-form" onSubmit={handleSubmit} noValidate>
      <label className="sr-only" htmlFor={inputId}>
        Edit title for {todo.title}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        value={draft}
        disabled={saving}
        aria-required="true"
        aria-invalid={errors.length > 0 || overLimit}
        aria-describedby={describedBy || undefined}
        onChange={(event) => {
          setDraft(event.target.value)
          setErrors([])
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onCancel()
          }
        }}
      />
      {draft.length > 0 && (
        <p id={hintId} className={overLimit ? 'hint over' : 'hint'}>
          <span className="sr-only">{overLimit ? 'Over the character limit. ' : 'Character count. '}</span>
          {draft.length} / {TITLE_MAX_LENGTH}
        </p>
      )}
      {errors.length > 0 && (
        <div id={errorId} className="alert" role="alert">
          {errors.map((message, index) => (
            <p key={`${index}-${message}`}>{message}</p>
          ))}
        </div>
      )}
      <div className="row-actions">
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="button button-ghost" disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
