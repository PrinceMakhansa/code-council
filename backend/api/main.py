from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from core.retrieval import retrieve_and_answer, ingest_repo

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
    repo_id: str
    repo_path: str


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/ask")
def ask(req: AskRequest):
    try:
        return retrieve_and_answer(req.question, req.repo_id)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/ingest")
def ingest(req: IngestRequest):
    try:
        chunks = ingest_repo(req.repo_id, req.repo_path)
        return {"status": "ok", "chunks": chunks}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
