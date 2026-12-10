import { ApiError, apiGet, apiSend } from './client'

export type Todo = {
  id: number
  title: string
  isCompleted: boolean
  createdAt: string
  completedAt: string | null
}

export async function listTodos(signal?: AbortSignal): Promise<Todo[]> {
  const body = await apiGet('/api/todos', signal)
  if (!Array.isArray(body) || !body.every(isTodo)) {
    throw new ApiError(200, [], 'The API returned an unexpected task list.')
  }

  return body
}

export async function createTodo(title: string): Promise<Todo> {
  const body = await apiSend('/api/todos', 'POST', { title })
  if (!isTodo(body)) {
    throw new ApiError(201, [], 'The API returned an unexpected task.')
  }

  return body
}

export async function updateTodo(id: number, title: string, isCompleted: boolean): Promise<Todo> {
  const body = await apiSend(`/api/todos/${id}`, 'PUT', { title, isCompleted })
  if (!isTodo(body)) {
    throw new ApiError(200, [], 'The API returned an unexpected task.')
  }

  return body
}

export async function deleteTodo(id: number): Promise<void> {
  await apiSend(`/api/todos/${id}`, 'DELETE')
}

function isTodo(value: unknown): value is Todo {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  const record = value as Record<string, unknown>
  return (
    typeof record.id === 'number' &&
    Number.isInteger(record.id) &&
    typeof record.title === 'string' &&
    typeof record.isCompleted === 'boolean' &&
    typeof record.createdAt === 'string' &&
    (record.completedAt === null || typeof record.completedAt === 'string')
  )
}
