import { useState, useEffect } from 'react'
import { listResults, deleteResult, validateResult, getResult } from '../lib/api'
import type { ResultEntry, ValidationReport } from '../lib/types'
import {
  DatabaseZap, Trash2, CheckCircle2, XCircle, RefreshCw,
  ChevronDown, ChevronUp, ShieldCheck, AlertTriangle
} from 'lucide-react'

function ValidationBadge({ report }: { report: ValidationReport }) {
  if (report.is_valid) {
    return (
      <span className="badge badge-green flex items-center gap-1">
        <CheckCircle2 className="h-3 w-3" /> Valid
      </span>
    )
  }
  return (
    <span className="badge badge-red flex items-center gap-1">
      <XCircle className="h-3 w-3" /> Invalid
    </span>
  )
}

interface ResultRowProps {
  entry: ResultEntry
  onDelete: (filename: string) => void
}

function ResultRow({ entry, onDelete }: ResultRowProps) {
  const [expanded, setExpanded] = useState(false)
  const [validating, setValidating] = useState(false)
  const [validation, setValidation] = useState<ValidationReport | null>(null)
  const [validError, setValidError] = useState<string | null>(null)
  const [rawData, setRawData] = useState<Record<string, unknown> | null>(null)
  const [loadingRaw, setLoadingRaw] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleValidate() {
    setValidating(true)
    setValidError(null)
    try {
      const rep = await validateResult(entry.filename)
      setValidation(rep)
    } catch (e) {
      setValidError(e instanceof Error ? e.message : String(e))
    } finally {
      setValidating(false)
    }
  }

  async function handleViewRaw() {
    if (rawData) {
      setExpanded((v) => !v)
      return
    }
    setLoadingRaw(true)
    try {
      const data = await getResult(entry.filename)
      setRawData(data as Record<string, unknown>)
      setExpanded(true)
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingRaw(false)
    }
  }

  return (
    <div className="rounded-lg border border-gray-800 bg-gray-900 overflow-hidden">
      <div className="px-4 py-3 flex items-center gap-3 flex-wrap">
        {/* Filename */}
        <span className="font-mono text-xs text-purple-300 flex-1 min-w-0 truncate" title={entry.filename}>
          {entry.filename}
        </span>

        {/* Meta badges */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {entry.num_groups !== null && (
            <span className="badge badge-blue">{entry.num_groups} groups</span>
          )}
          {entry.exact_size !== null && (
            <span className={`badge ${entry.num_groups === entry.exact_size ? 'badge-green' : 'badge-yellow'}`}>
              ILP: {entry.exact_size}
            </span>
          )}
          {entry.coverage_mode && (
            <span className="badge badge-gray text-xs">{entry.coverage_mode}</span>
          )}
        </div>

        {/* Timestamp */}
        {entry.timestamp && (
          <span className="text-xs text-gray-500 shrink-0">
            {new Date(entry.timestamp).toLocaleString()}
          </span>
        )}

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Validate */}
          {validation ? (
            <ValidationBadge report={validation} />
          ) : (
            <button
              onClick={handleValidate}
              disabled={validating}
              className="btn-secondary px-2 py-1 text-xs"
              title="Validate this result"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {validating ? 'Checking…' : 'Validate'}
            </button>
          )}

          {/* View raw */}
          <button
            onClick={handleViewRaw}
            disabled={loadingRaw}
            className="btn-secondary px-2 py-1 text-xs"
            title="View raw JSON"
          >
            {loadingRaw ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : (expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />)}
            Raw
          </button>

          {/* Delete */}
          {confirmDelete ? (
            <>
              <button
                onClick={() => onDelete(entry.filename)}
                className="btn-danger px-2 py-1 text-xs"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="btn-secondary px-2 py-1 text-xs"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="btn-danger px-2 py-1 text-xs"
              title="Delete this result"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Validation error */}
      {validError && (
        <div className="px-4 pb-2 text-xs text-red-400 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" /> {validError}
        </div>
      )}

      {/* Validation report detail */}
      {validation && (
        <div className="border-t border-gray-800 px-4 py-2 bg-gray-950/50">
          <pre className="font-mono text-xs text-gray-400 whitespace-pre-wrap leading-5">
            {validation.report_text}
          </pre>
        </div>
      )}

      {/* Raw JSON */}
      {expanded && rawData && (
        <div className="border-t border-gray-800 px-4 py-2 bg-gray-950">
          <pre className="font-mono text-xs text-gray-400 whitespace-pre-wrap leading-5 max-h-80 overflow-y-auto">
            {JSON.stringify(rawData, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}

export default function ResultsPage() {
  const [entries, setEntries] = useState<ResultEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const { results } = await listResults()
      setEntries(results)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleDelete(filename: string) {
    try {
      await deleteResult(filename)
      setEntries((prev) => prev.filter((e) => e.filename !== filename))
    } catch (e) {
      alert(`Delete failed: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <DatabaseZap className="h-5 w-5 text-indigo-400" />
            Saved Results
          </h1>
          <p className="mt-1 text-sm text-gray-400">
            Browse, validate and delete results stored in the database.
          </p>
        </div>
        <button onClick={load} disabled={loading} className="btn-secondary text-sm">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {!loading && entries.length === 0 && !error && (
        <div className="rounded-lg border border-gray-800 bg-gray-900 px-6 py-12 text-center">
          <DatabaseZap className="h-8 w-8 text-gray-700 mx-auto mb-3" />
          <p className="text-sm text-gray-500">No saved results yet.</p>
          <p className="text-xs text-gray-600 mt-1">Run a solve with "Save result to DB" checked.</p>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {entries.map((e) => (
          <ResultRow key={e.filename} entry={e} onDelete={handleDelete} />
        ))}
      </div>
    </div>
  )
}
