import logging
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from core.retrieval import retrieve_and_answer, ingest_repo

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


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/ask")
def ask(req: AskRequest):
    try:
        return retrieve_and_answer(req.question, req.repo_id)
    except Exception as e:
        log.exception("Error in /ask")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/ingest")
def ingest(req: IngestRequest):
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
