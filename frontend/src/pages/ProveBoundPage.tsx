import { useState, useCallback } from 'react'
import LogViewer from '../components/LogViewer'
import { startProveBound, streamProveBound } from '../lib/api'
import type { ProveBoundRequest, ProveBoundResult } from '../lib/types'
import { Sigma, Play, Info, CheckCircle2, XCircle, HelpCircle, AlertCircle } from 'lucide-react'

const DEFAULT: ProveBoundRequest = {
  m: 45,
  n: 15,
  k: 6,
  j: 5,
  s: 4,
  coverage_mode: 'at_least_one',
  aggregation_mode: 'distinct_subsets',
  target_size: 7,
  exact_backend: 'auto',
  exact_time_limit: 120,
}

function Tip({ text }: { text: string }) {
  return (
    <span title={text}>
      <Info className="inline h-3 w-3 text-gray-600 ml-1 cursor-help" />
    </span>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="block text-xs font-medium text-gray-400 mb-1">{children}</label>
}

function StatusIcon({ status }: { status: ProveBoundResult['status'] }) {
  switch (status) {
    case 'optimal': return <CheckCircle2 className="h-5 w-5 text-emerald-400" />
    case 'feasible': return <CheckCircle2 className="h-5 w-5 text-yellow-400" />
    case 'infeasible': return <XCircle className="h-5 w-5 text-red-400" />
    default: return <HelpCircle className="h-5 w-5 text-gray-400" />
  }
}

function StatusBadge({ status }: { status: ProveBoundResult['status'] }) {
  const cls = {
    optimal: 'badge-green',
    feasible: 'badge-yellow',
    infeasible: 'badge-red',
    unknown: 'badge-gray',
    unavailable: 'badge-gray',
  }[status] ?? 'badge-gray'
  return <span className={`badge ${cls}`}>{status}</span>
}

function ProveBoundResult({ result }: { result: ProveBoundResult }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <StatusIcon status={result.status} />
          <div>
            <p className="section-title mb-0.5">Bound Result</p>
            <StatusBadge status={result.status} />
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">Elapsed</p>
          <p className="text-lg font-bold text-white">{result.elapsed_seconds.toFixed(2)}s</p>
        </div>
      </div>

      <p className="text-sm text-gray-300 mb-4">{result.message}</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-gray-800 bg-gray-950 p-3">
          <p className="text-xs text-gray-500 mb-1">Target Size</p>
          <p className="text-lg font-semibold text-white">{result.target_size}</p>
        </div>
        {result.solution_size !== null && (
          <div className="rounded-lg border border-gray-800 bg-gray-950 p-3">
            <p className="text-xs text-gray-500 mb-1">Solution Size</p>
            <p className="text-lg font-semibold text-white">{result.solution_size}</p>
          </div>
        )}
      </div>

      {result.method && (
        <div className="mt-3 rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-xs text-gray-500">
          Method: <span className="text-yellow-300">{result.method}</span>
        </div>
      )}
    </div>
  )
}

type Phase = 'idle' | 'running' | 'done' | 'error'

export default function ProveBoundPage() {
  const [form, setForm] = useState<ProveBoundRequest>(DEFAULT)
  const [phase, setPhase] = useState<Phase>('idle')
  const [logs, setLogs] = useState<string[]>([])
  const [result, setResult] = useState<ProveBoundResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [stopStream, setStopStream] = useState<(() => void) | null>(null)

  const set = <K extends keyof ProveBoundRequest>(key: K, value: ProveBoundRequest[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const num = (key: keyof ProveBoundRequest) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value === '' ? undefined : Number(e.target.value)
    setForm((f) => ({ ...f, [key]: v }))
  }

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (stopStream) stopStream()
    setPhase('running')
    setLogs([])
    setResult(null)
    setErrorMsg(null)

    try {
      const { job_id } = await startProveBound(form)
      const stop = streamProveBound(
        job_id,
        (msg) => setLogs((prev) => [...prev, msg]),
        (payload) => {
          if (payload.status === 'done' && payload.result) {
            setResult(payload.result as ProveBoundResult)
            setPhase('done')
          } else {
            setErrorMsg(payload.error ?? 'Unknown error')
            setPhase('error')
          }
        }
      )
      setStopStream(() => stop)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
      setPhase('error')
    }
  }, [form, stopStream])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Sigma className="h-5 w-5 text-indigo-400" />
          Prove Lower Bound
        </h1>
        <p className="mt-1 text-sm text-gray-400">
          Use ILP to verify whether a given number of groups is the theoretical minimum (optimal bound).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form */}
        <form onSubmit={handleSubmit} className="card flex flex-col gap-5">
          {/* Core params */}
          <div>
            <p className="section-title mb-3">Problem Parameters</p>
            <div className="grid grid-cols-5 gap-3">
              {(['m', 'n', 'k', 'j', 's'] as const).map((param) => (
                <div key={param}>
                  <Label>
                    {param}
                    <Tip text={{ m: 'Universe size', n: 'Sample size', k: 'Group size', j: 'Target size', s: 'Overlap size' }[param]} />
                  </Label>
                  <input
                    type="number"
                    className="input-field"
                    value={form[param] ?? ''}
                    onChange={num(param)}
                    min={1}
                    required
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Target size to prove */}
          <div>
            <Label>
              Target Size to Prove
              <Tip text="The number of groups you want to prove is the lower bound. ILP will try to find a solution with this many groups; infeasible means the bound holds." />
            </Label>
            <input
              type="number"
              className="input-field"
              value={form.target_size}
              onChange={num('target_size')}
              min={1}
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              If the solver returns <span className="text-red-300">infeasible</span>, then this size is a proven lower bound.
              If <span className="text-emerald-300">optimal/feasible</span>, a solution of this size was found.
            </p>
          </div>

          {/* Coverage / Aggregation */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Coverage Mode</Label>
              <select
                className="input-field"
                value={form.coverage_mode}
                onChange={(e) => set('coverage_mode', e.target.value as ProveBoundRequest['coverage_mode'])}
              >
                <option value="at_least_one">at_least_one</option>
                <option value="at_least_r">at_least_r</option>
                <option value="all_subsets">all_subsets</option>
              </select>
            </div>
            <div>
              <Label>Aggregation Mode</Label>
              <select
                className="input-field"
                value={form.aggregation_mode}
                onChange={(e) => set('aggregation_mode', e.target.value as ProveBoundRequest['aggregation_mode'])}
              >
                <option value="distinct_subsets">distinct_subsets</option>
                <option value="single_candidate">single_candidate</option>
              </select>
            </div>
          </div>

          {/* Samples */}
          <div>
            <Label>
              Manual Samples
              <Tip text="Optional comma-separated integers in [1, m]. Leave empty to pick randomly." />
            </Label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15"
              value={form.samples ?? ''}
              onChange={(e) => set('samples', e.target.value || undefined)}
            />
          </div>

          {/* Exact backend */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Exact Backend</Label>
              <select
                className="input-field"
                value={form.exact_backend}
                onChange={(e) => set('exact_backend', e.target.value as ProveBoundRequest['exact_backend'])}
              >
                <option value="auto">auto</option>
                <option value="scipy">scipy</option>
                <option value="gurobi">gurobi</option>
                <option value="scip">scip</option>
              </select>
            </div>
            <div>
              <Label>Time Limit (s)</Label>
              <input
                type="number"
                className="input-field"
                value={form.exact_time_limit}
                onChange={num('exact_time_limit')}
                min={1}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={phase === 'running'}
            className="btn-primary justify-center py-2.5 text-sm"
          >
            <Play className="h-4 w-4" />
            {phase === 'running' ? 'Proving…' : 'Start Proof'}
          </button>
        </form>

        {/* Right: log + result */}
        <div className="flex flex-col gap-6">
          <LogViewer lines={logs} isRunning={phase === 'running'} />

          {phase === 'error' && errorMsg && (
            <div className="rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-400 mt-0.5 shrink-0" />
              <p className="text-sm text-red-300">{errorMsg}</p>
            </div>
          )}

          {phase === 'done' && result && (
            <ProveBoundResult result={result} />
          )}
        </div>
      </div>
    </div>
  )
}
