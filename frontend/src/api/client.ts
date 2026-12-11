export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim()
  if (configured) {
    return configured.replace(/\/+$/, '')
  }

  return 'http://localhost:5080'
}

export type ProblemDetails = {
  title?: string
  detail?: string
  status?: number
  errors?: Record<string, string[]>
}

export class ApiError extends Error {
  readonly status: number
  readonly messages: readonly string[]

  constructor(status: number, messages: readonly string[], fallback: string) {
    const clean = messages.map((message) => message.trim()).filter(Boolean)
    super(clean.length > 0 ? clean.join(' ') : fallback)
    this.name = 'ApiError'
    this.status = status
    this.messages = clean.length > 0 ? clean : [fallback]
  }
}

export function messagesFrom(error: unknown): string[] {
  if (error instanceof ApiError) {
    return error.messages.length > 0 ? [...error.messages] : [error.message]
  }

  if (error instanceof Error && error.message.trim()) {
    return [error.message]
  }

  return ['Something went wrong.']
}

export async function apiGet(path: string, signal?: AbortSignal): Promise<unknown> {
  return send(path, 'GET', undefined, signal)
}

export async function apiSend(
  path: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  return send(path, method, body, signal)
}

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'

async function send(
  path: string,
  method: Method,
  body?: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  const headers = new Headers({
    Accept: 'application/json, application/problem+json',
  })

  let payload: string | undefined
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
    payload = JSON.stringify(body)
  }

  let response: Response
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      headers,
      body: payload,
      signal,
    })
  } catch (error) {
    if (isAbort(error)) {
      throw error
    }

    throw new ApiError(0, [], 'Could not reach the API.')
  }

  if (!response.ok) {
    const problem = parseProblem(await readJson(response))
    throw new ApiError(response.status, fieldMessages(problem), fallbackMessage(response.status, problem))
  }

  if (response.status === 204) {
    return undefined
  }

  return readJson(response)
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

function parseProblem(value: unknown): ProblemDetails | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined
  }

  const record = value as Record<string, unknown>
  const problem: ProblemDetails = {}

  if (typeof record.title === 'string') {
    problem.title = record.title
  }

  if (typeof record.detail === 'string') {
    problem.detail = record.detail
  }

  if (typeof record.status === 'number') {
    problem.status = record.status
  }

  if (typeof record.errors === 'object' && record.errors !== null) {
    const errors: Record<string, string[]> = {}
    for (const [key, entry] of Object.entries(record.errors as Record<string, unknown>)) {
      const messages = toMessages(entry)
      if (messages.length > 0) {
        errors[key] = messages
      }
    }

    if (Object.keys(errors).length > 0) {
      problem.errors = errors
    }
  }

  return problem
}

function toMessages(entry: unknown): string[] {
  if (typeof entry === 'string') {
    return entry.trim() ? [entry.trim()] : []
  }

  if (!Array.isArray(entry)) {
    return []
  }

  return entry.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

function fieldMessages(problem: ProblemDetails | undefined): string[] {
  if (!problem?.errors) {
    return []
  }

  const preferred = ['Title', 'title', 'IsCompleted', 'isCompleted']
  const keys = [...preferred, ...Object.keys(problem.errors)]
  const seen = new Set<string>()
  const messages: string[] = []

  for (const key of keys) {
    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    const list = problem.errors[key]
    if (!list) {
      continue
    }

    messages.push(...list)
  }

  return messages
}

function fallbackMessage(status: number, problem: ProblemDetails | undefined): string {
  const detail = problem?.detail?.trim()
  if (detail) {
    return detail
  }

  const title = problem?.title?.trim()
  if (title) {
    return title
  }

  if (status === 0) {
    return 'Could not reach the API.'
  }

  if (status === 404) {
    return 'That task could not be found.'
  }

  return `Request failed (${status}).`
}
