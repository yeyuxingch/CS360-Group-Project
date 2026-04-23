// ── API request types ─────────────────────────────────────────────────────────
export interface SolveRequest {
  m: number
  n: number
  k: number
  j: number
  s: number
  samples?: string
  coverage_mode: 'at_least_one' | 'at_least_r' | 'all_subsets'
  aggregation_mode: 'distinct_subsets' | 'single_candidate'
  required_r?: number
  seed?: number
  restarts: number
  local_steps?: number
  sa_iterations?: number
  candidate_sample_size: number
  db_dir?: string
  save: boolean
  disable_ilp: boolean
  exact_backend: 'auto' | 'scipy' | 'gurobi' | 'scip'
  exact_time_limit: number
  force_exact: boolean
}

export interface ProveBoundRequest {
  m: number
  n: number
  k: number
  j: number
  s: number
  samples?: string
  coverage_mode: 'at_least_one' | 'at_least_r' | 'all_subsets'
  aggregation_mode: 'distinct_subsets' | 'single_candidate'
  required_r?: number
  seed?: number
  target_size: number
  exact_backend: 'auto' | 'scipy' | 'gurobi' | 'scip'
  exact_time_limit: number
}

// ── Solver result returned from the API ──────────────────────────────────────
export interface SolveResult {
  solution_indices: number[]
  groups: number[][]
  num_groups: number
  exact_size: number | null
  exact_method: string | null
  samples: number[]
  params: Record<string, unknown>
  solver: Record<string, unknown>
  elapsed_seconds: number
  seed: number
  required_subsets_per_target: number
  num_targets: number
  num_candidates: number
  aggregation_mode: string
  coverage_mode: string
}

// ── Prove-bound result ────────────────────────────────────────────────────────
export interface ProveBoundResult {
  status: 'optimal' | 'feasible' | 'infeasible' | 'unknown' | 'unavailable'
  method: string | null
  message: string
  elapsed_seconds: number
  solution_size: number | null
  target_size: number
}

// ── DB result entry ───────────────────────────────────────────────────────────
export interface ResultEntry {
  filename: string
  num_groups: number | null
  coverage_mode: string | null
  aggregation_mode: string | null
  timestamp: string | null
  exact_size: number | null
}

// ── Validation ────────────────────────────────────────────────────────────────
export interface ValidationIssue {
  severity: 'error' | 'warning'
  message: string
}

export interface ValidationReport {
  is_valid: boolean
  num_groups: number
  unsatisfied_targets: number
  deficit_units: number
  issues: ValidationIssue[]
  uncovered_examples: string[]
  report_text: string
}

// ── SSE events ────────────────────────────────────────────────────────────────
export type SSEEvent =
  | { type: 'log'; message: string }
  | { type: 'done'; status: 'done'; result: SolveResult | ProveBoundResult }
  | { type: 'done'; status: 'error'; error: string }
