import asyncio
import importlib
import json
import sys
import types
from pathlib import Path

import httpx


BACKEND_DIR = Path(__file__).resolve().parents[1]


def _load_app_with_stubbed_core(monkeypatch):
    """Load the FastAPI app with deterministic core boundaries for E2E testing."""
    sys.path.insert(0, str(BACKEND_DIR))

    ingested_repos = set()
    chunks = [
        {
            "text": "def clone_repo(repo_url):\n    subprocess.run(['git', 'clone', repo_url])",
            "file": "backend/core/retrieval.py",
            "start_line": 15,
            "end_line": 16,
            "symbol": "clone_repo",
            "language": "python",
        }
    ]

    def ingest_repo(repo_id, repo_path):
        assert repo_path == "/tmp/sample-codebase"
        ingested_repos.add(repo_id)
        return len(chunks)

    def retrieve(question, repo_id, k=5):
        if repo_id not in ingested_repos:
            raise ValueError(f"Repository '{repo_id}' not ingested. Call ingest_repo() first.")
        return chunks[:k]

    def retrieve_and_answer(question, repo_id):
        found = retrieve(question, repo_id)
        return {
            "answer": "The ingestion layer shells out to git clone and should validate the repository URL.",
            "citations": [
                {
                    "file": chunk["file"],
                    "line_start": chunk["start_line"],
                    "line_end": chunk["end_line"],
                }
                for chunk in found
            ],
        }

    def generate_answer(prompt, context_chunks):
        if "Senior Security Engineer" in prompt:
            payload = {
                "status": "flagged",
                "opinion": "External repository input reaches subprocess clone; restrict schemes and reject shell-like input.",
                "risk_level": "high",
            }
        elif "Senior Performance Engineer" in prompt:
            payload = {
                "status": "approved",
                "opinion": "The retrieved path does a bounded clone and indexing step for one repository.",
                "risk_level": "none",
            }
        else:
            payload = {
                "status": "concerned",
                "opinion": "Keep cloning in the retrieval layer boundary and keep FastAPI as a thin caller.",
                "risk_level": "medium",
            }
        return json.dumps(payload)

    core_package = types.ModuleType("core")
    core_package.__path__ = [str(BACKEND_DIR / "core")]

    retrieval_module = types.ModuleType("core.retrieval")
    retrieval_module.ingest_repo = ingest_repo
    retrieval_module.retrieve = retrieve
    retrieval_module.retrieve_and_answer = retrieve_and_answer

    generation_module = types.ModuleType("core.generation")
    generation_module.generate_answer = generate_answer

    monkeypatch.setitem(sys.modules, "core", core_package)
    monkeypatch.setitem(sys.modules, "core.retrieval", retrieval_module)
    monkeypatch.setitem(sys.modules, "core.generation", generation_module)

    for module_name in [
        "api.main",
        "agents",
        "agents.agents",
        "agents.prompts",
    ]:
        sys.modules.pop(module_name, None)

    return importlib.import_module("api.main").app


def test_ingest_ask_review_flow_returns_cited_answer_and_multi_agent_verdict(monkeypatch):
    asyncio.run(_run_ingest_ask_review_flow(monkeypatch))


async def _run_ingest_ask_review_flow(monkeypatch):
    app = _load_app_with_stubbed_core(monkeypatch)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:

        health = await client.get("/health")
        assert health.status_code == 200
        assert health.json() == {"status": "ok"}

        ingest = await client.post(
            "/ingest",
            json={"repo_id": "sample-repo", "repo_path": "/tmp/sample-codebase"},
        )
        assert ingest.status_code == 200
        assert ingest.json() == {"status": "ok", "repo_id": "sample-repo", "chunks": 1}

        ask = await client.post(
            "/ask",
            json={"repo_id": "sample-repo", "question": "How does repository cloning work?"},
        )
        assert ask.status_code == 200
        assert ask.json()["citations"] == [
            {
                "file": "backend/core/retrieval.py",
                "line_start": 15,
                "line_end": 16,
            }
        ]

        review = await client.post(
            "/review",
            json={
                "repo_id": "sample-repo",
                "change_description": "Allow users to submit GitHub URLs that are cloned with subprocess.",
            },
        )
        assert review.status_code == 200
        data = review.json()

        assert data["verdict"] == "NEEDS CHANGES"
        assert "Security" in data["summary"]
        assert len(data["agents"]) == 3

        security = next(agent for agent in data["agents"] if agent["role"] == "Security")
        assert security["round1"]["risk_level"] == "high"
        assert security["round2"]["status"] == "flagged"
