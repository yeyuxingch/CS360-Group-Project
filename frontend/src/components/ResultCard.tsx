import { CheckCircle, XCircle, Clock, Hash, Layers, Target, Zap, ExternalLink } from 'lucide-react'
import type { SolveResult } from '../lib/types'

interface Props {
  result: SolveResult
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-950 p-3">
      <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="text-lg font-semibold text-white">{value}</div>
    </div>
  )
}

export default function ResultCard({ result }: Props) {
  const gap = result.exact_size !== null ? result.num_groups - result.exact_size : null

  return (
    <div className="card">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="section-title mb-1">Solution Found</p>
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-emerald-400" />
            <span className="text-2xl font-bold text-white">{result.num_groups}</span>
            <span className="text-sm text-gray-400">groups selected</span>
          </div>
        </div>
        {result.exact_size !== null && (
          <div className="text-right">
            <p className="text-xs text-gray-500 mb-0.5">vs Optimal (ILP)</p>
            <span className={`badge ${gap === 0 ? 'badge-green' : 'badge-yellow'}`}>
              {gap === 0 ? '✓ Optimal' : `Gap +${gap}`} ({result.exact_size} exact)
            </span>
          </div>
        )}
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat icon={Clock} label="Elapsed" value={`${result.elapsed_seconds.toFixed(2)}s`} />
        <Stat icon={Layers} label="Candidates" value={result.num_candidates.toLocaleString()} />
        <Stat icon={Target} label="Targets" value={result.num_targets.toLocaleString()} />
        <Stat icon={Zap} label="Seed" value={result.seed} />
      </div>

      {/* Samples */}
      <div className="mb-4">
        <p className="text-xs text-gray-500 mb-1.5">
          Samples ({result.samples.length})
          <span className="ml-2 text-gray-600">Coverage: {result.coverage_mode} | Aggregation: {result.aggregation_mode}</span>
        </p>
        <div className="flex flex-wrap gap-1">
          {result.samples.map((s) => (
            <span key={s} className="rounded border border-gray-700 bg-gray-800 px-1.5 py-0.5 text-xs font-mono text-gray-300">
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Groups */}
      <div>
        <p className="text-xs text-gray-500 mb-2">
          Selected Groups ({result.num_groups})
        </p>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
          {result.groups.map((group, i) => (
            <div key={i} className="rounded-lg border border-gray-800 bg-gray-950 px-3 py-2">
              <span className="text-xs text-gray-600 mr-1.5">#{i + 1}</span>
              <span className="font-mono text-xs text-purple-300">
                ({group.join(', ')})
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Exact info */}
      {result.exact_method && (
        <div className="mt-3 rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-xs text-gray-500">
          <Zap className="inline h-3 w-3 mr-1 text-yellow-400" />
          ILP via <span className="text-yellow-300">{result.exact_method}</span>
          {result.exact_size !== null && <> — optimal size: <span className="text-white font-semibold">{result.exact_size}</span></>}
        </div>
      )}
    </div>
  )
}
