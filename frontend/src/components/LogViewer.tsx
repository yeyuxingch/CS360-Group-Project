import { useEffect, useRef } from 'react'
import { Terminal } from 'lucide-react'

interface Props {
  lines: string[]
  isRunning: boolean
}

function colorize(line: string): string {
  if (line.includes('[error]') || line.toLowerCase().includes('error')) return 'text-red-400'
  if (line.includes('new best') || line.includes('Final result')) return 'text-emerald-400 font-medium'
  if (line.includes('Best family size') || line.includes('Exact size')) return 'text-emerald-300 font-semibold'
  if (line.includes('===') || line.includes('Restart')) return 'text-indigo-300'
  if (line.includes('[Greedy]') || line.includes('[Local search]') || line.includes('[Simulated annealing]') || line.includes('[Exact')) return 'text-yellow-300'
  if (line.includes('Elapsed time') || line.includes('time')) return 'text-cyan-300'
  if (line.includes('Group ')) return 'text-purple-300'
  if (line.includes('Saved result')) return 'text-emerald-400'
  if (line.startsWith('Parameters') || line.startsWith('Samples:')) return 'text-blue-300'
  return 'text-gray-300'
}

export default function LogViewer({ lines, isRunning }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  return (
    <div className="card flex flex-col h-full">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-400" />
          <span className="section-title">Solver Output</span>
        </div>
        <div className="flex items-center gap-2">
          {isRunning && (
            <span className="flex items-center gap-1.5 text-xs text-yellow-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-yellow-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-yellow-500" />
              </span>
              Running…
            </span>
          )}
          <span className="text-xs text-gray-600">{lines.length} lines</span>
        </div>
      </div>

      <div
        className="flex-1 overflow-y-auto rounded-lg bg-gray-950 border border-gray-800 p-3"
        style={{ minHeight: '320px', maxHeight: '480px' }}
      >
        {lines.length === 0 ? (
          <div className="flex h-full items-center justify-center text-xs text-gray-600">
            Solver output will appear here…
          </div>
        ) : (
          <pre className="font-mono text-xs leading-5 whitespace-pre-wrap break-all">
            {lines.map((line, i) => (
              <span key={i} className={`block ${colorize(line)}`}>
                {line}
              </span>
            ))}
          </pre>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
