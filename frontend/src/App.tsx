import { useEffect, useState } from 'react'
import { getHealth } from './api/health'
import './App.css'

type HealthState =
  | { phase: 'loading' }
  | { phase: 'ready'; status: string }
  | { phase: 'error'; message: string }

function App() {
  const [health, setHealth] = useState<HealthState>({ phase: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    getHealth(controller.signal)
      .then((result) => {
        setHealth({ phase: 'ready', status: result.status })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        const message = error instanceof Error ? error.message : 'Could not reach the API'
        setHealth({ phase: 'error', message })
      })

    return () => {
      controller.abort()
    }
  }, [])

  return (
    <main className="page">
      <h1>ToDo</h1>
      <p className="lede">A small portfolio app. Your tasks will show up here.</p>
      <section className="status" aria-live="polite">
        <h2>API status</h2>
        {health.phase === 'loading' && <p>Checking…</p>}
        {health.phase === 'ready' && <p className="ok">{health.status}</p>}
        {health.phase === 'error' && (
          <p className="error" role="alert">
            Unavailable. {health.message}
          </p>
        )}
      </section>
    </main>
  )
}

export default App
