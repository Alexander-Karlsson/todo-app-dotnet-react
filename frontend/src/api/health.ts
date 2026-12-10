import { apiGet } from './client'

export type HealthResponse = {
  status: string
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const body = await apiGet('/api/health', signal)
  if (!isHealthResponse(body)) {
    throw new Error('Health check returned an unexpected response')
  }

  return body
}

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'string'
  )
}
