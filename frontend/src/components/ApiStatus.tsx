type HealthState =
  | { phase: 'loading' }
  | { phase: 'ready'; status: string }
  | { phase: 'error'; message: string }

type ApiStatusProps = {
  health: HealthState
}

export function ApiStatus({ health }: ApiStatusProps) {
  const label =
    health.phase === 'loading' ? 'Checking API…' : health.phase === 'ready' ? health.status : 'API unavailable'

  return (
    <div className={`api ${health.phase}`}>
      <p className="api-pill" role="status">
        <span className="api-dot" aria-hidden="true" />
        {label}
      </p>
      {health.phase === 'error' && <p className="api-detail">{health.message}</p>}
    </div>
  )
}

export type { HealthState }
