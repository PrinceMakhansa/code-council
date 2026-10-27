import sys
from pathlib import Path

import pytest
import requests
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import api.main as api_main  # noqa: E402


@pytest.fixture()
def client():
    return TestClient(api_main.app)


def test_ask_happy_path(client, monkeypatch):
    monkeypatch.setattr(
        api_main,
        "retrieve_and_answer",
        lambda question, repo_id: {"answer": f"ok:{question}", "citations": []},
    )

    resp = client.post("/ask", json={"question": "what?", "repo_id": "good-repo"})

    assert resp.status_code == 200
    assert resp.json() == {"answer": "ok:what?", "citations": []}


def test_ask_validation_error_returns_400_with_detail(client, monkeypatch):
    def boom(question, repo_id):
        raise ValueError("Invalid repo_id.")

    monkeypatch.setattr(api_main, "retrieve_and_answer", boom)

    resp = client.post("/ask", json={"question": "what?", "repo_id": "bad id"})

    assert resp.status_code == 400
    assert resp.json()["detail"] == "Invalid repo_id."


def test_ask_unexpected_error_returns_generic_500(client, monkeypatch):
    def boom(question, repo_id):
        raise RuntimeError("secret internal state leaked")

    monkeypatch.setattr(api_main, "retrieve_and_answer", boom)

    resp = client.post("/ask", json={"question": "what?", "repo_id": "good-repo"})

    assert resp.status_code == 500
    assert resp.json()["detail"] == "Internal server error"
    assert "secret" not in resp.text


def test_ask_provider_error_returns_502_generic(client, monkeypatch):
    def boom(question, repo_id):
        raise requests.HTTPError("429 Too Many Requests")

    monkeypatch.setattr(api_main, "retrieve_and_answer", boom)

    resp = client.post("/ask", json={"question": "what?", "repo_id": "good-repo"})

    assert resp.status_code == 502
    assert resp.json()["detail"] == "Upstream LLM provider failed"
    assert "429" not in resp.text


def test_ask_missing_repo_returns_404(client, monkeypatch):
    def boom(question, repo_id):
        raise FileNotFoundError("repo dir gone")

    monkeypatch.setattr(api_main, "retrieve_and_answer", boom)

    resp = client.post("/ask", json={"question": "what?", "repo_id": "good-repo"})

    assert resp.status_code == 404


def test_ingest_happy_path(client, monkeypatch):
    monkeypatch.setattr(api_main, "ingest_repo", lambda repo_id, repo_path: 7)

    resp = client.post(
        "/ingest", json={"repo_path": "https://github.com/o/r.git", "repo_id": "my-repo"}
    )

    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "repo_id": "my-repo", "chunks": 7}


def test_ingest_validation_error_returns_400(client, monkeypatch):
    def boom(repo_id, repo_path):
        raise ValueError("Invalid repo_id. Use 3-64 characters.")

    monkeypatch.setattr(api_main, "ingest_repo", boom)

    resp = client.post(
        "/ingest", json={"repo_path": "https://github.com/o/r.git", "repo_id": ".."}
    )

    assert resp.status_code == 400
    assert "Invalid repo_id" in resp.json()["detail"]


def test_ingest_unexpected_error_returns_generic_500(client, monkeypatch):
    def boom(repo_id, repo_path):
        raise RuntimeError("chroma exploded with secrets")

    monkeypatch.setattr(api_main, "ingest_repo", boom)

    resp = client.post(
        "/ingest", json={"repo_path": "https://github.com/o/r.git", "repo_id": "my-repo"}
    )

    assert resp.status_code == 500
    assert resp.json()["detail"] == "Internal server error"
    assert "secrets" not in resp.text


def test_review_happy_path(client, monkeypatch):
    monkeypatch.setattr(
        api_main,
        "run_agent_review",
        lambda change_description, repo_id: {"verdict": "APPROVE", "summary": "fine"},
    )

    resp = client.post(
        "/review",
        json={"change_description": "add caching", "repo_id": "good-repo"},
    )

    assert resp.status_code == 200
    assert resp.json()["verdict"] == "APPROVE"


def test_review_validation_error_returns_400(client, monkeypatch):
    def boom(change_description, repo_id):
        raise ValueError("Repository 'x' not ingested.")

    monkeypatch.setattr(api_main, "run_agent_review", boom)

    resp = client.post(
        "/review",
        json={"change_description": "add caching", "repo_id": "x"},
    )

    assert resp.status_code == 400
    assert "not ingested" in resp.json()["detail"]


def test_review_unexpected_error_returns_generic_500(client, monkeypatch):
    def boom(change_description, repo_id):
        raise RuntimeError("internal token xyz")

    monkeypatch.setattr(api_main, "run_agent_review", boom)

    resp = client.post(
        "/review",
        json={"change_description": "add caching", "repo_id": "good-repo"},
    )

    assert resp.status_code == 500
    assert resp.json()["detail"] == "Internal server error"
    assert "token" not in resp.text
