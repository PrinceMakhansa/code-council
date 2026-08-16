import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException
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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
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


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/ask")
async def ask(req: AskRequest):
    try:
        return retrieve_and_answer(req.question, req.repo_id)
    except Exception as e:
        log.exception("Error in /ask")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/ingest")
async def ingest(req: IngestRequest):
    try:
        repo_id = req.repo_id
        if not repo_id:
            cleaned = req.repo_path.rstrip("/").replace(".git", "")
            repo_id = cleaned.split("/")[-1].split("\\")[-1] or "repository"
        chunks = ingest_repo(repo_id, req.repo_path)
        return {"status": "ok", "repo_id": repo_id, "chunks": chunks}
    except Exception as e:
        log.exception("Error in /ingest")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/review")
async def review(req: ReviewRequest):
    try:
        return run_agent_review(req.change_description, req.repo_id)
    except Exception as e:
        log.exception("Error in /review")
        raise HTTPException(status_code=400, detail=str(e))
