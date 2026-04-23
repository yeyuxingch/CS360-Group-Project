import type { SolveRequest, ProveBoundRequest, ResultEntry, ValidationReport } from './types'

const BASE = '/api'

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? 'Request failed')
  }
  return res.json()
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? 'Request failed')
  }
  return res.json()
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: 'DELETE' })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail ?? 'Request failed')
  }
  return res.json()
}

// ── Solve ─────────────────────────────────────────────────────────────────────
export function startSolve(req: SolveRequest): Promise<{ job_id: string }> {
  return post('/solve', req)
}

export function streamSolve(
  jobId: string,
  onLog: (msg: string) => void,
  onDone: (payload: { status: string; result?: unknown; error?: string }) => void
): () => void {
  const es = new EventSource(`${BASE}/solve/${jobId}/stream`)
  es.onmessage = (e) => {
    const parsed = JSON.parse(e.data)
    if (parsed.type === 'log') {
      onLog(parsed.message)
    } else if (parsed.type === 'done') {
      onDone(parsed)
      es.close()
    }
  }
  es.onerror = () => {
    onDone({ status: 'error', error: 'Stream connection lost' })
    es.close()
  }
  return () => es.close()
}

// ── Prove bound ───────────────────────────────────────────────────────────────
export function startProveBound(req: ProveBoundRequest): Promise<{ job_id: string }> {
  return post('/prove-bound', req)
}

export function streamProveBound(
  jobId: string,
  onLog: (msg: string) => void,
  onDone: (payload: { status: string; result?: unknown; error?: string }) => void
): () => void {
  const es = new EventSource(`${BASE}/prove-bound/${jobId}/stream`)
  es.onmessage = (e) => {
    const parsed = JSON.parse(e.data)
    if (parsed.type === 'log') {
      onLog(parsed.message)
    } else if (parsed.type === 'done') {
      onDone(parsed)
      es.close()
    }
  }
  es.onerror = () => {
    onDone({ status: 'error', error: 'Stream connection lost' })
    es.close()
  }
  return () => es.close()
}

// ── Results management ────────────────────────────────────────────────────────
export function listResults(): Promise<{ results: ResultEntry[] }> {
  return get('/results')
}

export function getResult(filename: string): Promise<unknown> {
  return get(`/results/${encodeURIComponent(filename)}`)
}

export function deleteResult(filename: string): Promise<{ message: string }> {
  return del(`/results/${encodeURIComponent(filename)}`)
}

export function validateResult(filename: string): Promise<ValidationReport> {
  return get(`/results/${encodeURIComponent(filename)}/validate`)
}

export function validateAll(): Promise<{ reports: ValidationReport[] }> {
  return get('/validate-all')
}

export function checkHealth(): Promise<{ status: string }> {
  return get('/health')
}
