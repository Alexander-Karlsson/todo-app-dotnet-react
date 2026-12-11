import { useRef, useState, type FormEvent } from 'react'
import { messagesFrom } from '../api/client'
import { TITLE_MAX_LENGTH, validateTitle } from '../model'

type AddTodoFormProps = {
  onAdd: (title: string) => Promise<void>
}

export function AddTodoForm({ onAdd }: AddTodoFormProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const overLimit = title.length > TITLE_MAX_LENGTH
  const errorId = 'new-todo-error'
  const hintId = 'new-todo-hint'
  const describedBy = [title.length > 0 ? hintId : null, errors.length > 0 ? errorId : null]
    .filter((id) => id !== null)
    .join(' ')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = validateTitle(title)
    if (!result.ok) {
      setErrors([result.message])
      inputRef.current?.focus()
      return
    }

    setSubmitting(true)
    setErrors([])
    try {
      await onAdd(result.title)
      setTitle('')
      inputRef.current?.focus()
    } catch (error: unknown) {
      setErrors(messagesFrom(error))
      inputRef.current?.focus()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="add-form" onSubmit={handleSubmit} noValidate>
      <label htmlFor="new-todo-title">New task</label>
      <div className="add-row">
        <input
          ref={inputRef}
          id="new-todo-title"
          name="title"
          type="text"
          value={title}
          placeholder="What needs doing?"
          autoComplete="off"
          enterKeyHint="done"
          aria-required="true"
          aria-invalid={errors.length > 0 || overLimit}
          aria-describedby={describedBy || undefined}
          disabled={submitting}
          onChange={(event) => {
            setTitle(event.target.value)
            setErrors([])
          }}
        />
        <button type="submit" className="button button-primary" disabled={submitting}>
          {submitting ? 'Adding…' : 'Add'}
        </button>
      </div>
      {title.length > 0 && (
        <p id={hintId} className={overLimit ? 'hint over' : 'hint'}>
          <span className="sr-only">{overLimit ? 'Over the character limit. ' : 'Character count. '}</span>
          {title.length} / {TITLE_MAX_LENGTH}
        </p>
      )}
      {errors.length > 0 && (
        <div id={errorId} className="alert" role="alert">
          {errors.map((message, index) => (
            <p key={`${index}-${message}`}>{message}</p>
          ))}
        </div>
      )}
    </form>
  )
}
