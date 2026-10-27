import os
import logging
import threading
from pathlib import Path

import requests
from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from core.retrieval import retrieve_and_answer, ingest_repo
from agents import run_agent_review

# Load environment variables from repo root and backend local .env, if present.
repo_root = Path(__file__).resolve().parents[2]
load_dotenv(repo_root / ".env", override=False)
load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

log = logging.getLogger(__name__)
app = FastAPI(title="CodeCouncil API")


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except (TypeError, ValueError):
        return default


_request_gate = threading.Semaphore(
    _env_int("CODECOUNCIL_MAX_CONCURRENT_REQUESTS", 2)
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class AskRequest(BaseModel):
    question: str
    repo_id: str


class IngestRequest(BaseModel):
    repo_path: str
    repo_id: str | None = None


class ReviewRequest(BaseModel):
    change_description: str
    repo_id: str


def _run_gated(fn, *args):
    """Run a blocking core function under the global concurrency gate."""
    _request_gate.acquire()
    try:
        return fn(*args)
    finally:
        _request_gate.release()


def _raise_http(exc: Exception, where: str):
    if isinstance(exc, ValueError):
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if isinstance(exc, FileNotFoundError):
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if isinstance(exc, requests.RequestException):
        log.exception("Upstream provider error in %s", where)
        raise HTTPException(
            status_code=502, detail="Upstream LLM provider failed"
        ) from exc
    log.exception("Unhandled error in %s", where)
    raise HTTPException(status_code=500, detail="Internal server error") from exc


@app.on_event("startup")
def _warmup():
    import threading
    from core.embeddings import get_model
    threading.Thread(target=get_model, daemon=True).start()


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/ask")
async def ask(req: AskRequest):
    try:
        return await run_in_threadpool(
            _run_gated, retrieve_and_answer, req.question, req.repo_id
        )
    except HTTPException:
        raise
    except Exception as exc:
        _raise_http(exc, "/ask")


@app.post("/ingest")
async def ingest(req: IngestRequest):
    try:
        repo_id = req.repo_id
        if not repo_id:
            cleaned = req.repo_path.rstrip("/").replace(".git", "")
            repo_id = cleaned.split("/")[-1].split("\\")[-1] or "repository"
        chunks = await run_in_threadpool(_run_gated, ingest_repo, repo_id, req.repo_path)
        return {"status": "ok", "repo_id": repo_id, "chunks": chunks}
    except HTTPException:
        raise
    except Exception as exc:
        _raise_http(exc, "/ingest")


@app.post("/review")
async def review(req: ReviewRequest):
    try:
        return await run_in_threadpool(
            _run_gated, run_agent_review, req.change_description, req.repo_id
        )
    except HTTPException:
        raise
    except Exception as exc:
        _raise_http(exc, "/review")
