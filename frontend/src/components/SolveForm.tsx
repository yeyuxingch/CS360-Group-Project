import { useState } from 'react'
import { Play, ChevronDown, ChevronUp, Info } from 'lucide-react'
import type { SolveRequest } from '../lib/types'

interface Props {
  onSubmit: (req: SolveRequest) => void
  disabled: boolean
}

const DEFAULT: SolveRequest = {
  m: 45,
  n: 15,
  k: 6,
  j: 5,
  s: 4,
  samples: '',
  coverage_mode: 'at_least_one',
  aggregation_mode: 'distinct_subsets',
  required_r: undefined,
  seed: 42,
  restarts: 3,
  local_steps: undefined,
  sa_iterations: undefined,
  candidate_sample_size: 48,
  save: false,
  disable_ilp: false,
  exact_backend: 'auto',
  exact_time_limit: 60,
  force_exact: false,
}

const PRESETS = [
  { label: 'Demo 1 (n=7)', req: { ...DEFAULT, n: 7, k: 6, j: 5, s: 5, samples: '' } },
  { label: 'Demo 2 (n=9)', req: { ...DEFAULT, n: 9, k: 6, j: 5, s: 4, samples: '' } },
  { label: 'README example', req: { ...DEFAULT, n: 15, samples: '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15', restarts: 5 } },
]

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

export default function SolveForm({ onSubmit, disabled }: Props) {
  const [form, setForm] = useState<SolveRequest>(DEFAULT)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = <K extends keyof SolveRequest>(key: K, value: SolveRequest[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const num = (key: keyof SolveRequest) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value === '' ? undefined : Number(e.target.value)
    setForm((f) => ({ ...f, [key]: v }))
  }

  function validate(): boolean {
    const errs: Record<string, string> = {}
    if (!form.m || form.m <= 0) errs.m = 'Required, > 0'
    if (!form.n || form.n <= 0 || form.n > form.m) errs.n = `Required, 1 ≤ n ≤ m (${form.m})`
    if (!form.k || form.k <= 0 || form.k > form.n) errs.k = `Required, 1 ≤ k ≤ n (${form.n})`
    if (!form.j || form.j <= 0 || form.j > form.k) errs.j = `Required, 1 ≤ j ≤ k (${form.k})`
    if (!form.s || form.s <= 0 || form.s > form.j) errs.s = `Required, 1 ≤ s ≤ j (${form.j})`
    if (form.coverage_mode === 'at_least_r' && !form.required_r) errs.required_r = 'Required for at_least_r mode'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return
    const payload: SolveRequest = {
      ...form,
      samples: form.samples?.trim() || undefined,
      required_r: form.coverage_mode === 'at_least_r' ? form.required_r : undefined,
    }
    onSubmit(payload)
  }

  return (
    <form onSubmit={handleSubmit} className="card flex flex-col gap-5">
      {/* Presets */}
      <div>
        <p className="section-title mb-2">Quick Presets</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => { setForm({ ...DEFAULT, ...p.req }); setErrors({}) }}
              className="rounded-md border border-gray-700 bg-gray-800 px-2.5 py-1 text-xs text-gray-300 hover:bg-gray-700 transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Core parameters */}
      <div>
        <p className="section-title mb-3">Core Parameters</p>
        <div className="grid grid-cols-5 gap-3">
          {(['m', 'n', 'k', 'j', 's'] as const).map((param) => (
            <div key={param}>
              <Label>
                {param}
                <Tip text={{ m: 'Universe size (total items)', n: 'Sample size (items to pick from m)', k: 'Group size (k-subset of samples)', j: 'Target size (j-subset of samples)', s: 'Required overlap size' }[param]} />
              </Label>
              <input
                type="number"
                className={`input-field ${errors[param] ? 'border-red-600' : ''}`}
                value={form[param] ?? ''}
                onChange={num(param)}
                min={1}
              />
              {errors[param] && <p className="mt-1 text-xs text-red-400">{errors[param]}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Samples */}
      <div>
        <Label>
          Manual Samples
          <Tip text="Optional comma-separated list of n integers in [1, m]. Leave empty to pick randomly." />
        </Label>
        <input
          type="text"
          className="input-field"
          placeholder="e.g. 1,2,3,4,5,6,7,8,9,10,11,12,13,14,15"
          value={form.samples ?? ''}
          onChange={(e) => set('samples', e.target.value)}
        />
      </div>

      {/* Coverage / Aggregation */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>
            Coverage Mode
            <Tip text="at_least_one: each target covered by ≥1 s-subset. all_subsets: all s-subsets covered. at_least_r: at least r distinct s-subsets covered." />
          </Label>
          <select
            className="input-field"
            value={form.coverage_mode}
            onChange={(e) => set('coverage_mode', e.target.value as SolveRequest['coverage_mode'])}
          >
            <option value="at_least_one">at_least_one</option>
            <option value="at_least_r">at_least_r</option>
            <option value="all_subsets">all_subsets</option>
          </select>
        </div>
        <div>
          <Label>
            Aggregation Mode
            <Tip text="distinct_subsets: count distinct s-subsets covered across all chosen groups. single_candidate: a single k-group must cover the target alone." />
          </Label>
          <select
            className="input-field"
            value={form.aggregation_mode}
            onChange={(e) => set('aggregation_mode', e.target.value as SolveRequest['aggregation_mode'])}
          >
            <option value="distinct_subsets">distinct_subsets</option>
            <option value="single_candidate">single_candidate</option>
          </select>
        </div>
      </div>

      {form.coverage_mode === 'at_least_r' && (
        <div>
          <Label>
            Required r
            <Tip text="Number of distinct s-subsets that must be covered per target (1 ≤ r ≤ C(j,s))." />
          </Label>
          <input
            type="number"
            className={`input-field ${errors.required_r ? 'border-red-600' : ''}`}
            value={form.required_r ?? ''}
            onChange={num('required_r')}
            min={1}
          />
          {errors.required_r && <p className="mt-1 text-xs text-red-400">{errors.required_r}</p>}
        </div>
      )}

      {/* Solver settings */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Restarts <Tip text="Number of independent restarts; best result is kept." /></Label>
          <input type="number" className="input-field" value={form.restarts} onChange={num('restarts')} min={1} />
        </div>
        <div>
          <Label>Seed <Tip text="Random seed for reproducibility. Leave empty for random." /></Label>
          <input type="number" className="input-field" placeholder="random" value={form.seed ?? ''} onChange={num('seed')} />
        </div>
      </div>

      {/* Output */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-gray-700 bg-gray-800 text-indigo-600 focus:ring-indigo-500"
            checked={form.save}
            onChange={(e) => set('save', e.target.checked)}
          />
          <span className="text-sm text-gray-400">Save result to DB</span>
        </label>
      </div>

      {/* Advanced */}
      <div>
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-300 transition"
        >
          {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          Advanced Options
        </button>

        {showAdvanced && (
          <div className="mt-3 flex flex-col gap-3 rounded-lg border border-gray-800 bg-gray-900/50 p-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Local Search Steps <Tip text="Max steps for local search per restart. Default: auto." /></Label>
                <input type="number" className="input-field" placeholder="auto" value={form.local_steps ?? ''} onChange={num('local_steps')} min={0} />
              </div>
              <div>
                <Label>SA Iterations <Tip text="Max iterations for simulated annealing. Default: auto." /></Label>
                <input type="number" className="input-field" placeholder="auto" value={form.sa_iterations ?? ''} onChange={num('sa_iterations')} min={0} />
              </div>
            </div>

            <div>
              <Label>Candidate Sample Size <Tip text="Size of the candidate pool sampled per step (default 48)." /></Label>
              <input type="number" className="input-field" value={form.candidate_sample_size} onChange={num('candidate_sample_size')} min={1} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Exact Backend</Label>
                <select className="input-field" value={form.exact_backend} onChange={(e) => set('exact_backend', e.target.value as SolveRequest['exact_backend'])}>
                  <option value="auto">auto</option>
                  <option value="scipy">scipy</option>
                  <option value="gurobi">gurobi</option>
                  <option value="scip">scip</option>
                </select>
              </div>
              <div>
                <Label>Exact Time Limit (s)</Label>
                <input type="number" className="input-field" value={form.exact_time_limit} onChange={num('exact_time_limit')} min={1} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="h-4 w-4 rounded border-gray-700 bg-gray-800" checked={form.disable_ilp} onChange={(e) => set('disable_ilp', e.target.checked)} />
                <span className="text-sm text-gray-400">Disable ILP</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="h-4 w-4 rounded border-gray-700 bg-gray-800" checked={form.force_exact} onChange={(e) => set('force_exact', e.target.checked)} />
                <span className="text-sm text-gray-400">Force Exact</span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Submit */}
      <button type="submit" disabled={disabled} className="btn-primary justify-center py-2.5 text-sm">
        <Play className="h-4 w-4" />
        {disabled ? 'Solving…' : 'Run Solver'}
      </button>
    </form>
  )
}
