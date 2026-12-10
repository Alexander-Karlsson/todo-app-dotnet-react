export const TITLE_MAX_LENGTH = 200

export type TodoFilter = 'all' | 'active' | 'completed'

export type TitleValidation =
  | { ok: true; title: string }
  | { ok: false; message: string }

// Matches the API: reject blank titles, cap the submitted text at 200
// characters, and store the trimmed title.
export function validateTitle(input: string): TitleValidation {
  const title = input.trim()
  if (title.length === 0) {
    return { ok: false, message: 'Title is required.' }
  }

  if (input.length > TITLE_MAX_LENGTH) {
    return {
      ok: false,
      message: `Title must be ${TITLE_MAX_LENGTH} characters or fewer.`,
    }
  }

  return { ok: true, title }
}

export function remainingLabel(count: number): string {
  if (count === 1) {
    return '1 item left'
  }

  return `${count} items left`
}

export function emptyMessage(filter: TodoFilter): string {
  if (filter === 'active') {
    return 'Nothing active. You are all caught up.'
  }

  if (filter === 'completed') {
    return 'No completed tasks yet.'
  }

  return 'No tasks yet. Add one to get started.'
}

export function formatTimestamp(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(date)
}
