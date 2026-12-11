import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import type { Todo } from './api/todos'

function makeTodo(overrides: Partial<Todo> & Pick<Todo, 'id' | 'title'>): Todo {
  return {
    isCompleted: false,
    createdAt: '2026-12-10T15:00:00.000Z',
    completedAt: null,
    ...overrides,
  }
}

function jsonResponse(body: unknown, status = 200, contentType = 'application/json') {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': contentType },
  })
}

function problemResponse(status: number, body: unknown) {
  return jsonResponse(body, status, 'application/problem+json')
}

function requestUrl(input: RequestInfo | URL): URL {
  const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return new URL(href)
}

function installFetch(handler: (url: URL, init: RequestInit | undefined) => Response | Promise<Response>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(requestUrl(input), init))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function callsFor(fetchMock: ReturnType<typeof installFetch>, method: string, pathname: string) {
  return fetchMock.mock.calls.filter((call) => {
    const [input, init] = call
    const url = requestUrl(input)
    const actualMethod = (init?.method ?? 'GET').toUpperCase()
    return url.pathname === pathname && actualMethod === method
  })
}

function installTodoBackend(initial: Todo[]) {
  const store = initial.map((todo) => ({ ...todo }))
  let nextId = store.reduce((max, todo) => Math.max(max, todo.id), 0) + 1

  return installFetch((url, init) => {
    const method = (init?.method ?? 'GET').toUpperCase()
    if (url.pathname === '/api/health') {
      return jsonResponse({ status: 'Healthy' })
    }

    if (url.pathname === '/api/todos' && method === 'GET') {
      return jsonResponse(store.map((todo) => ({ ...todo })))
    }

    if (url.pathname === '/api/todos' && method === 'POST') {
      const body = JSON.parse(String(init?.body)) as { title?: string }
      const title = body.title?.trim() ?? ''
      if (title.length === 0 || (body.title?.length ?? 0) > 200) {
        return problemResponse(400, {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { Title: ['The Title field is required.'] },
        })
      }

      const created = makeTodo({ id: nextId, title, createdAt: '2026-12-10T16:00:00.000Z' })
      nextId += 1
      store.unshift(created)
      return jsonResponse(created, 201)
    }

    const match = /^\/api\/todos\/(\d+)$/.exec(url.pathname)
    if (!match) {
      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    }

    const id = Number(match[1])
    const index = store.findIndex((todo) => todo.id === id)
    if (index === -1) {
      return problemResponse(404, {
        title: 'Todo not found',
        status: 404,
        detail: `No todo exists with id ${id}.`,
      })
    }

    if (method === 'DELETE') {
      store.splice(index, 1)
      return new Response(null, { status: 204 })
    }

    if (method === 'PUT') {
      const body = JSON.parse(String(init?.body)) as { title: string; isCompleted: boolean }
      const current = store[index]
      if (!current) {
        return problemResponse(404, {
          title: 'Todo not found',
          status: 404,
          detail: `No todo exists with id ${id}.`,
        })
      }

      const updated: Todo = {
        ...current,
        title: body.title.trim(),
        isCompleted: body.isCompleted,
        completedAt: body.isCompleted ? (current.completedAt ?? '2026-12-10T17:00:00.000Z') : null,
      }
      store[index] = updated
      return jsonResponse(updated)
    }

    return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
  })
}

async function renderReady() {
  render(<App />)
  expect(await screen.findByLabelText('New task')).toBeInTheDocument()
}

describe('ToDo app', () => {
  let user: ReturnType<typeof userEvent.setup>

  beforeEach(() => {
    user = userEvent.setup()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows a loading state, then the tasks in API order', async () => {
    let resolveList: (response: Response) => void = () => {}
    const listPromise = new Promise<Response>((resolve) => {
      resolveList = resolve
    })

    installFetch((url) => {
      if (url.pathname === '/api/health') {
        return jsonResponse({ status: 'Healthy' })
      }

      if (url.pathname === '/api/todos') {
        return listPromise
      }

      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    })

    render(<App />)
    expect(screen.getByText('Loading tasks…')).toBeInTheDocument()

    resolveList(
      jsonResponse([
        makeTodo({ id: 2, title: 'Newer' }),
        makeTodo({ id: 1, title: 'Older' }),
      ]),
    )

    const items = await screen.findAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Newer')
    expect(items[1]).toHaveTextContent('Older')
    expect(await screen.findByText('Healthy')).toBeInTheDocument()
    expect(screen.queryByText('Loading tasks…')).not.toBeInTheDocument()
  })

  it('shows an empty state when there are no tasks', async () => {
    installTodoBackend([])
    await renderReady()
    expect(screen.getByText('No tasks yet. Add one to get started.')).toBeInTheDocument()
    expect(screen.getByText('0 items left')).toBeInTheDocument()
  })

  it('shows a load error and retries', async () => {
    let listAttempts = 0
    installFetch((url, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      if (url.pathname === '/api/health') {
        return jsonResponse({ status: 'Healthy' })
      }

      if (url.pathname === '/api/todos' && method === 'GET') {
        listAttempts += 1
        if (listAttempts === 1) {
          return problemResponse(503, {
            title: 'Service unavailable',
            status: 503,
            detail: 'The database is unavailable.',
          })
        }

        return jsonResponse([makeTodo({ id: 1, title: 'Recovered' })])
      }

      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    })

    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is unavailable.')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Recovered')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('explains when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the API.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('adds a trimmed task', async () => {
    const fetchMock = installTodoBackend([makeTodo({ id: 1, title: 'Older' })])
    await renderReady()

    await user.type(screen.getByLabelText('New task'), '  Buy milk  ')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    const items = await screen.findAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Buy milk')
    expect(items[1]).toHaveTextContent('Older')
    expect(screen.getByLabelText('New task')).toHaveValue('')
    expect(screen.getByText('2 items left')).toBeInTheDocument()

    const post = callsFor(fetchMock, 'POST', '/api/todos')
    expect(post).toHaveLength(1)
    expect(JSON.parse(String(post[0]?.[1]?.body))).toEqual({ title: 'Buy milk' })
  })

  it('validates a new title before calling the API', async () => {
    const fetchMock = installTodoBackend([])
    await renderReady()
    const input = screen.getByLabelText('New task')

    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Title is required.')

    await user.type(input, '   ')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Title is required.')

    await user.clear(input)
    await user.click(input)
    await user.paste('a'.repeat(201))
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Title must be 200 characters or fewer.')
    expect(callsFor(fetchMock, 'POST', '/api/todos')).toHaveLength(0)
  })

  it('shows ProblemDetails validation errors from the API', async () => {
    installFetch((url, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      if (url.pathname === '/api/health') {
        return jsonResponse({ status: 'Healthy' })
      }

      if (url.pathname === '/api/todos' && method === 'GET') {
        return jsonResponse([])
      }

      if (url.pathname === '/api/todos' && method === 'POST') {
        return problemResponse(400, {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { title: ['The Title field is required.'] },
        })
      }

      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    })

    await renderReady()
    await user.type(screen.getByLabelText('New task'), 'Buy milk')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The Title field is required.')
    expect(screen.getByLabelText('New task')).toHaveValue('Buy milk')
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('toggles a task complete and back again', async () => {
    const fetchMock = installTodoBackend([makeTodo({ id: 7, title: 'Buy milk' })])
    await renderReady()

    await user.click(screen.getByRole('checkbox', { name: 'Mark "Buy milk" as completed' }))
    const completed = await screen.findByRole('checkbox', { name: 'Mark "Buy milk" as not completed' })
    expect(completed).toBeChecked()
    expect(screen.getByText('0 items left')).toBeInTheDocument()

    const completeCall = callsFor(fetchMock, 'PUT', '/api/todos/7').at(-1)
    expect(JSON.parse(String(completeCall?.[1]?.body))).toEqual({ title: 'Buy milk', isCompleted: true })

    await user.click(completed)
    const reopened = await screen.findByRole('checkbox', { name: 'Mark "Buy milk" as completed' })
    expect(reopened).not.toBeChecked()
    expect(screen.getByText('1 item left')).toBeInTheDocument()

    const reopenCall = callsFor(fetchMock, 'PUT', '/api/todos/7').at(-1)
    expect(JSON.parse(String(reopenCall?.[1]?.body))).toEqual({ title: 'Buy milk', isCompleted: false })
  })

  it('edits a title inline, and Escape cancels', async () => {
    const fetchMock = installTodoBackend([makeTodo({ id: 3, title: 'Buy milk' })])
    await renderReady()

    await user.click(screen.getByRole('button', { name: 'Edit "Buy milk"' }))
    const editor = screen.getByRole('textbox', { name: 'Edit title for Buy milk' })
    await user.clear(editor)
    await user.type(editor, 'Buy oats')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('checkbox', { name: 'Mark "Buy oats" as completed' })).toBeInTheDocument()
    const saveCall = callsFor(fetchMock, 'PUT', '/api/todos/3')
    expect(saveCall).toHaveLength(1)
    expect(JSON.parse(String(saveCall[0]?.[1]?.body))).toEqual({ title: 'Buy oats', isCompleted: false })

    await user.click(screen.getByRole('button', { name: 'Edit "Buy oats"' }))
    const again = screen.getByRole('textbox', { name: 'Edit title for Buy oats' })
    await user.type(again, ' tomorrow')
    await user.keyboard('{Escape}')

    expect(screen.getByRole('checkbox', { name: 'Mark "Buy oats" as completed' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Edit title for Buy oats' })).not.toBeInTheDocument()
    expect(callsFor(fetchMock, 'PUT', '/api/todos/3')).toHaveLength(1)
  })

  it('validates an edited title on the client', async () => {
    const fetchMock = installTodoBackend([makeTodo({ id: 3, title: 'Buy milk' })])
    await renderReady()

    await user.click(screen.getByRole('button', { name: 'Edit "Buy milk"' }))
    const editor = screen.getByRole('textbox', { name: 'Edit title for Buy milk' })
    await user.clear(editor)
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Title is required.')
    expect(callsFor(fetchMock, 'PUT', '/api/todos/3')).toHaveLength(0)
  })

  it('shows API validation errors while editing', async () => {
    installFetch((url, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      if (url.pathname === '/api/health') {
        return jsonResponse({ status: 'Healthy' })
      }

      if (url.pathname === '/api/todos' && method === 'GET') {
        return jsonResponse([makeTodo({ id: 3, title: 'Buy milk' })])
      }

      if (method === 'PUT') {
        return problemResponse(400, {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: {
            Title: ["The field Title must be a string or array type with a maximum length of '200'."],
            IsCompleted: ['The IsCompleted field is required.'],
          },
        })
      }

      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    })

    await renderReady()
    await user.click(screen.getByRole('button', { name: 'Edit "Buy milk"' }))
    const editor = screen.getByRole('textbox', { name: 'Edit title for Buy milk' })
    await user.clear(editor)
    await user.type(editor, 'Renamed')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("The field Title must be a string or array type with a maximum length of '200'.")
    expect(alert).toHaveTextContent('The IsCompleted field is required.')
    expect(screen.getByRole('textbox', { name: 'Edit title for Buy milk' })).toHaveValue('Renamed')
  })

  it('deletes a task', async () => {
    const fetchMock = installTodoBackend([makeTodo({ id: 4, title: 'Discard me' })])
    await renderReady()

    await user.click(screen.getByRole('button', { name: 'Delete "Discard me"' }))
    expect(await screen.findByText('No tasks yet. Add one to get started.')).toBeInTheDocument()
    expect(screen.queryByText('Discard me')).not.toBeInTheDocument()
    expect(callsFor(fetchMock, 'DELETE', '/api/todos/4')).toHaveLength(1)
  })

  it('shows a not-found problem when delete fails', async () => {
    installFetch((url, init) => {
      const method = (init?.method ?? 'GET').toUpperCase()
      if (url.pathname === '/api/health') {
        return jsonResponse({ status: 'Healthy' })
      }

      if (url.pathname === '/api/todos' && method === 'GET') {
        return jsonResponse([makeTodo({ id: 4, title: 'Stay' })])
      }

      if (method === 'DELETE') {
        return problemResponse(404, {
          title: 'Todo not found',
          status: 404,
          detail: 'No todo exists with id 4.',
        })
      }

      return problemResponse(404, { title: 'Not found', status: 404, detail: 'No route.' })
    })

    await renderReady()
    await user.click(screen.getByRole('button', { name: 'Delete "Stay"' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No todo exists with id 4.')
    expect(screen.getByText('Stay')).toBeInTheDocument()
  })

  it('filters tasks and counts what is left', async () => {
    installTodoBackend([
      makeTodo({ id: 1, title: 'Buy milk' }),
      makeTodo({ id: 2, title: 'Walk the dog' }),
      makeTodo({ id: 3, title: 'Read a chapter', isCompleted: true, completedAt: '2026-12-10T18:00:00.000Z' }),
    ])
    await renderReady()

    expect(screen.getByText('2 items left')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All, 3' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Completed, 1' }))
    expect(screen.getByText('Read a chapter')).toBeInTheDocument()
    expect(screen.queryByText('Buy milk')).not.toBeInTheDocument()
    expect(screen.queryByText('Walk the dog')).not.toBeInTheDocument()
    expect(screen.queryByText('No completed tasks yet.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Active, 2' }))
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
    expect(screen.getByText('Walk the dog')).toBeInTheDocument()
    expect(screen.queryByText('Read a chapter')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Completed, 1' }))
    await user.type(screen.getByLabelText('New task'), 'Write tests')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByText('Write tests')).toBeInTheDocument()
    expect(screen.getByText('Buy milk')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All, 4' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('3 items left')).toBeInTheDocument()
  })

  it('shows the empty copy for the active filter', async () => {
    installTodoBackend([
      makeTodo({ id: 3, title: 'Read a chapter', isCompleted: true, completedAt: '2026-12-10T18:00:00.000Z' }),
    ])
    await renderReady()
    await user.click(screen.getByRole('button', { name: 'Active, 0' }))
    expect(screen.getByText('Nothing active. You are all caught up.')).toBeInTheDocument()
    expect(screen.getByText('0 items left')).toBeInTheDocument()
  })
})
