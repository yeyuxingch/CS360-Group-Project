import { useState, useCallback } from 'react'
import SolveForm from '../components/SolveForm'
import LogViewer from '../components/LogViewer'
import ResultCard from '../components/ResultCard'
import { startSolve, streamSolve } from '../lib/api'
import type { SolveRequest, SolveResult } from '../lib/types'
import { AlertCircle } from 'lucide-react'

type Phase = 'idle' | 'running' | 'done' | 'error'

export default function SolvePage() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [logs, setLogs] = useState<string[]>([])
  const [result, setResult] = useState<SolveResult | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [stopStream, setStopStream] = useState<(() => void) | null>(null)

  const handleSubmit = useCallback(async (req: SolveRequest) => {
    // Cancel any previous stream
    if (stopStream) stopStream()
    setPhase('running')
    setLogs([])
    setResult(null)
    setErrorMsg(null)

    try {
      const { job_id } = await startSolve(req)
      const stop = streamSolve(
        job_id,
        (msg) => setLogs((prev) => [...prev, msg]),
        (payload) => {
          if (payload.status === 'done' && payload.result) {
            setResult(payload.result as SolveResult)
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
  }, [stopStream])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Run Solver</h1>
        <p className="mt-1 text-sm text-gray-400">
          Configure parameters and run the optimal covering design solver.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: form */}
        <div>
          <SolveForm onSubmit={handleSubmit} disabled={phase === 'running'} />
        </div>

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
            <ResultCard result={result} />
          )}
        </div>
      </div>
    </div>
  )
}
