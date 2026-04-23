"""FastAPI backend for the Optimal Samples Selection System (noNN)."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import queue
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

# ── project root on sys.path ─────────────────────────────────────────────────
PROJECT_ROOT = Path(__file__).parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from optimal_samples_system.config import (  # noqa: E402
    AggregationMode,
    CoverageMode,
    ProblemConfig,
    SolverConfig,
    configure_logging,
)
from optimal_samples_system.solver import OptimalSamplesSolver  # noqa: E402
from optimal_samples_system.storage import ResultDatabase  # noqa: E402
from optimal_samples_system.validation import (  # noqa: E402
    format_validation_report,
    validate_database,
    validate_result_data,
)

# ── app ───────────────────────────────────────────────────────────────────────
app = FastAPI(title="Optimal Samples Selection API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEFAULT_DB_DIR = os.environ.get(
    "OSS_RESULTS_DIR",
    str(PROJECT_ROOT / "results_db_v3")
)

# ── in-memory job store ───────────────────────────────────────────────────────
_JOBS: Dict[str, Dict[str, Any]] = {}


# ── request / response models ─────────────────────────────────────────────────
class SolveRequest(BaseModel):
    m: int
    n: int
    k: int
    j: int
    s: int
    samples: Optional[str] = None          # "1,4,7,9,13"
    coverage_mode: str = "at_least_one"
    aggregation_mode: str = "distinct_subsets"
    required_r: Optional[int] = None
    seed: Optional[int] = None
    restarts: int = 3
    local_steps: Optional[int] = None
    sa_iterations: Optional[int] = None
    candidate_sample_size: int = 48
    db_dir: str = DEFAULT_DB_DIR
    save: bool = False
    disable_ilp: bool = False
    exact_backend: str = "auto"
    exact_time_limit: int = 60
    force_exact: bool = False


class ProveBoundRequest(BaseModel):
    m: int
    n: int
    k: int
    j: int
    s: int
    samples: Optional[str] = None
    coverage_mode: str = "at_least_one"
    aggregation_mode: str = "distinct_subsets"
    required_r: Optional[int] = None
    seed: Optional[int] = None
    target_size: int
    exact_backend: str = "auto"
    exact_time_limit: int = 300
    db_dir: str = DEFAULT_DB_DIR


# ── queue-based log handler ───────────────────────────────────────────────────
class _QueueHandler(logging.Handler):
    """Route log records to a thread-safe queue."""

    def __init__(self, log_queue: "queue.Queue[Optional[str]]"):
        super().__init__()
        self._queue = log_queue

    def emit(self, record: logging.LogRecord) -> None:
        try:
            self._queue.put_nowait(self.format(record))
        except Exception:
            self.handleError(record)


# ── solver runner (runs in background thread) ─────────────────────────────────
def _run_solve(job_id: str, req: SolveRequest) -> None:
    job = _JOBS[job_id]
    log_queue: "queue.Queue[Optional[str]]" = job["log_queue"]

    # Parse samples
    samples_tuple = None
    if req.samples:
        try:
            samples_tuple = tuple(
                int(x.strip()) for x in req.samples.split(",") if x.strip()
            )
        except ValueError as exc:
            log_queue.put(f"[error] Invalid samples: {exc}")
            log_queue.put(None)
            job["status"] = "error"
            job["error"] = str(exc)
            return

    # Attach a log handler so solver output flows into the queue
    handler = _QueueHandler(log_queue)
    handler.setFormatter(logging.Formatter("%(message)s"))
    root_logger = logging.getLogger("optimal_samples")
    root_logger.setLevel(logging.DEBUG)
    root_logger.addHandler(handler)

    try:
        config = ProblemConfig(
            m=req.m,
            n=req.n,
            k=req.k,
            j=req.j,
            s=req.s,
            samples=samples_tuple,
            coverage_mode=CoverageMode(req.coverage_mode),
            aggregation_mode=AggregationMode(req.aggregation_mode),
            required_r=req.required_r,
            seed=req.seed,
        )
        solver_cfg = SolverConfig(
            n_restarts=req.restarts,
            use_ilp=not req.disable_ilp,
            exact_backend=req.exact_backend,
            exact_time_limit=req.exact_time_limit,
            force_exact=req.force_exact,
            max_local_steps=req.local_steps,
            max_sa_iterations=req.sa_iterations,
            candidate_sample_size=req.candidate_sample_size,
            use_neural_guidance=False,
            save_result=req.save,
            db_dir=req.db_dir,
        )
        solver = OptimalSamplesSolver(config)
        result = solver.solve(solver_cfg)
        job["result"] = result.to_dict()
        job["status"] = "done"
    except Exception as exc:
        job["status"] = "error"
        job["error"] = str(exc)
        log_queue.put(f"[error] {exc}")
    finally:
        root_logger.removeHandler(handler)
        log_queue.put(None)  # sentinel


def _run_prove(job_id: str, req: ProveBoundRequest) -> None:
    job = _JOBS[job_id]
    log_queue: "queue.Queue[Optional[str]]" = job["log_queue"]

    from optimal_samples_system.exact import ILPSolver  # local import

    samples_tuple = None
    if req.samples:
        try:
            samples_tuple = tuple(
                int(x.strip()) for x in req.samples.split(",") if x.strip()
            )
        except ValueError as exc:
            log_queue.put(f"[error] Invalid samples: {exc}")
            log_queue.put(None)
            job["status"] = "error"
            job["error"] = str(exc)
            return

    handler = _QueueHandler(log_queue)
    handler.setFormatter(logging.Formatter("%(message)s"))
    root_logger = logging.getLogger("optimal_samples")
    root_logger.setLevel(logging.DEBUG)
    root_logger.addHandler(handler)

    try:
        config = ProblemConfig(
            m=req.m,
            n=req.n,
            k=req.k,
            j=req.j,
            s=req.s,
            samples=samples_tuple,
            coverage_mode=CoverageMode(req.coverage_mode),
            aggregation_mode=AggregationMode(req.aggregation_mode),
            required_r=req.required_r,
            seed=req.seed,
        )
        solver = OptimalSamplesSolver(config)
        prove_result = ILPSolver.prove_no_solution_at_or_below(
            solver.instance,
            cardinality_limit=req.target_size,
            backend=req.exact_backend,
            time_limit=req.exact_time_limit,
        )
        job["result"] = {
            "status": prove_result.status,
            "method": prove_result.method,
            "message": prove_result.message,
            "elapsed_seconds": prove_result.elapsed_seconds,
            "solution_size": len(prove_result.solution) if prove_result.solution else None,
            "target_size": req.target_size,
        }
        job["status"] = "done"
        log_queue.put(f"Proof target: no feasible solution with <= {req.target_size} groups")
        log_queue.put(f"Status: {prove_result.status}")
        log_queue.put(f"Method: {prove_result.method}")
        log_queue.put(f"Message: {prove_result.message}")
        if prove_result.solution is not None:
            log_queue.put(f"Found feasible solution size: {len(prove_result.solution)}")
        if prove_result.status == "infeasible":
            log_queue.put(
                "Certificate: infeasible at this target size. "
                "A feasible incumbent of target_size+1 would be globally optimal."
            )
    except Exception as exc:
        job["status"] = "error"
        job["error"] = str(exc)
        log_queue.put(f"[error] {exc}")
    finally:
        root_logger.removeHandler(handler)
        log_queue.put(None)


# ── SSE stream generator ──────────────────────────────────────────────────────
async def _event_stream(job_id: str):
    job = _JOBS.get(job_id)
    if job is None:
        yield f"data: {json.dumps({'type': 'error', 'message': 'Job not found'})}\n\n"
        return

    log_queue: "queue.Queue[Optional[str]]" = job["log_queue"]
    loop = asyncio.get_event_loop()

    while True:
        try:
            msg = await loop.run_in_executor(None, lambda: log_queue.get(timeout=0.1))
        except queue.Empty:
            # Still running - keep connection alive
            if job["status"] in ("done", "error"):
                break
            await asyncio.sleep(0.05)
            continue

        if msg is None:
            break

        yield f"data: {json.dumps({'type': 'log', 'message': msg})}\n\n"
        await asyncio.sleep(0)

    # Final status event
    payload: Dict[str, Any] = {"type": "done", "status": job["status"]}
    if job["status"] == "done":
        payload["result"] = job.get("result")
    else:
        payload["error"] = job.get("error", "Unknown error")
    yield f"data: {json.dumps(payload)}\n\n"


# ── endpoints ─────────────────────────────────────────────────────────────────
@app.post("/api/solve")
def start_solve(req: SolveRequest):
    job_id = str(uuid.uuid4())
    _JOBS[job_id] = {
        "id": job_id,
        "status": "running",
        "log_queue": queue.Queue(),
        "result": None,
        "error": None,
        "created_at": time.time(),
    }
    thread = threading.Thread(target=_run_solve, args=(job_id, req), daemon=True)
    thread.start()
    return {"job_id": job_id}


@app.get("/api/solve/{job_id}/stream")
async def stream_solve(job_id: str):
    if job_id not in _JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    return StreamingResponse(
        _event_stream(job_id),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/solve/{job_id}/status")
def job_status(job_id: str):
    job = _JOBS.get(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found")
    return {
        "job_id": job_id,
        "status": job["status"],
        "result": job.get("result"),
        "error": job.get("error"),
    }


@app.post("/api/prove-bound")
def start_prove(req: ProveBoundRequest):
    job_id = str(uuid.uuid4())
    _JOBS[job_id] = {
        "id": job_id,
        "status": "running",
        "log_queue": queue.Queue(),
        "result": None,
        "error": None,
        "created_at": time.time(),
    }
    thread = threading.Thread(target=_run_prove, args=(job_id, req), daemon=True)
    thread.start()
    return {"job_id": job_id}


@app.get("/api/prove-bound/{job_id}/stream")
async def stream_prove(job_id: str):
    if job_id not in _JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    return StreamingResponse(
        _event_stream(job_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.get("/api/results")
def list_results(db_dir: str = DEFAULT_DB_DIR):
    try:
        db = ResultDatabase(db_dir)
        return {"results": db.list_all()}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/results/{filename}")
def get_result(filename: str, db_dir: str = DEFAULT_DB_DIR):
    try:
        db = ResultDatabase(db_dir)
        data = db.load(filename)
        return data
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Result not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.delete("/api/results/{filename}")
def delete_result(filename: str, db_dir: str = DEFAULT_DB_DIR):
    try:
        db = ResultDatabase(db_dir)
        db.delete(filename)
        return {"message": f"Deleted {filename}"}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Result not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/results/{filename}/validate")
def validate_single(filename: str, db_dir: str = DEFAULT_DB_DIR):
    try:
        db = ResultDatabase(db_dir)
        data = db.load(filename)
        report = validate_result_data(data, source=filename)
        return {
            "is_valid": report.is_valid,
            "num_groups": report.num_groups,
            "unsatisfied_targets": report.unsatisfied_targets,
            "deficit_units": report.deficit_units,
            "issues": [{"severity": i.severity, "message": i.message} for i in report.issues],
            "uncovered_examples": report.uncovered_examples,
            "report_text": format_validation_report(report),
        }
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="Result not found")
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/validate-all")
def validate_all(db_dir: str = DEFAULT_DB_DIR):
    try:
        reports = validate_database(db_dir)
        return {
            "reports": [
                {
                    "source": r.source,
                    "is_valid": r.is_valid,
                    "num_groups": r.num_groups,
                    "unsatisfied_targets": r.unsatisfied_targets,
                    "deficit_units": r.deficit_units,
                    "issues": [
                        {"severity": i.severity, "message": i.message} for i in r.issues
                    ],
                    "report_text": format_validation_report(r),
                }
                for r in reports
            ]
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/health")
def health():
    return {"status": "ok"}
