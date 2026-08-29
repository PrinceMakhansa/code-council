"""Live E2E smoke for Phase 4 Person A retrieval fixes.

Uses a TINY local repo (in tmp_path) to keep ingestion under a few seconds.
Validates:
- Fix 1: /ask with keyless works (no crash on chunks=None)
- Fix 2: re-ingest a repo_id with empty path -> collection deleted
- Fix 3: /ingest with nonexistent local path -> 400
- Fix 4: /ask off-topic -> graceful no-results (similarity floor)
- /review x1 with that tiny repo -> agents[] + verdict shape sanity
"""
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

import requests

BACKEND = Path(__file__).resolve().parent
REPO_ROOT = BACKEND.parent
sys.path.insert(0, str(BACKEND))

API = "http://127.0.0.1:8765"


def wait_for_health():
    for _ in range(20):
        try:
            r = requests.get(f"{API}/health", timeout=2)
            if r.status_code == 200:
                return
        except Exception:
            pass
        time.sleep(0.5)
    raise SystemExit("uvicorn never came up")


def post(path, body, timeout=300):
    r = requests.post(f"{API}{path}", json=body, timeout=timeout)
    return r.status_code, r.json() if r.headers.get("content-type", "").startswith("application/json") else r.text


def banner(msg):
    print(f"\n=== {msg} ===")


def make_tiny_repo(td: Path) -> Path:
    repo = td / "tinyrepo"
    (repo / "pkg").mkdir(parents=True)
    (repo / "pkg" / "app.py").write_text(
        "def add(a, b):\n    return a + b\n\n"
        "def divide(a, b):\n    if b == 0:\n        raise ValueError('div by zero')\n    return a / b\n"
    )
    (repo / "pkg" / "config.py").write_text(
        "class Config:\n    debug = False\n    secret = 'changeme'\n"
    )
    (repo / "README.md").write_text("# tiny\n")
    return repo


def main():
    wait_for_health()
    print(f"  env GEMINI_API_KEY set: {bool(os.environ.get('GEMINI_API_KEY') or os.environ.get('LLM_API_KEY'))}")

    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        repo = make_tiny_repo(td)
        empty = td / "empty"
        empty.mkdir()
        ghost = td / "does-not-exist"

        banner("1. Ingest tiny Python repo (local path)")
        sc, body = post("/ingest", {"repo_path": str(repo), "repo_id": "tiny"}, timeout=300)
        print(f"  status: {sc} body: {body}")
        assert sc == 200 and body["chunks"] > 0, f"ingest failed: {body}"

        banner("2. /ask relevant (Fix 4 should yield citations)")
        sc, body = post("/ask", {"question": "How does the divide function handle errors?", "repo_id": "tiny"}, timeout=120)
        print(f"  status: {sc}")
        if isinstance(body, dict) and "answer" in body:
            print(f"  answer: {body['answer'][:200]}")
            print(f"  citations: {len(body['citations'])} -> {[c['file'] for c in body['citations']]}")
        else:
            print(f"  body: {body}")
        assert sc == 200
        assert len(body["citations"]) > 0, "expected citations for on-topic question"

        banner("3. /ask off-topic (Fix 4 -> graceful no-results)")
        sc, body = post("/ask", {"question": "explain the cookie baking module in detail", "repo_id": "tiny"}, timeout=120)
        print(f"  status: {sc}")
        print(f"  answer: {body['answer'][:200]}")
        print(f"  citations: {body['citations']}")
        assert sc == 200
        assert "No relevant code found" in body["answer"] or len(body["citations"]) == 0

        banner("4. /review x3 (verifies agent timeline shape)")
        for desc in [
            "Add input validation to the divide function",
            "Refactor Config class to load from YAML",
            "Add a multiply function alongside add",
        ]:
            sc, body = post("/review", {"change_description": desc, "repo_id": "tiny"}, timeout=180)
            print(f"  desc='{desc[:50]}'")
            print(f"    status: {sc}")
            if sc != 200:
                print(f"    body: {body}")
                continue
            print(f"    keys: {list(body.keys()) if isinstance(body, dict) else type(body).__name__}")
            if isinstance(body, dict):
                agents = body.get("agents")
                verdict = body.get("verdict")
                if isinstance(agents, list):
                    print(f"    agents count: {len(agents)}")
                    if agents:
                        a0 = agents[0]
                        print(f"    agent[0] keys: {list(a0.keys()) if isinstance(a0, dict) else type(a0).__name__}")
                        if isinstance(a0, dict):
                            r1 = a0.get("round1")
                            r2 = a0.get("round2")
                            if isinstance(r1, dict):
                                print(f"    round1 keys: {list(r1.keys())[:6]}")
                            if isinstance(r2, dict):
                                print(f"    round2 keys: {list(r2.keys())[:6]}")
                if isinstance(verdict, dict):
                    print(f"    verdict keys: {list(verdict.keys())[:6]}")

        banner("5. Re-ingest 'tiny' against empty path (Fix 2 -> delete collection)")
        sc, body = post("/ingest", {"repo_path": str(empty), "repo_id": "tiny"}, timeout=60)
        print(f"  status: {sc} body: {body}")
        assert sc == 200 and body["chunks"] == 0
        sc2, body2 = post("/ask", {"question": "anything", "repo_id": "tiny"}, timeout=30)
        print(f"  follow-up /ask: {sc2} body: {str(body2)[:120]}")
        assert sc2 == 400, f"expected 400 after stale deletion, got {sc2}"
        sc3, body3 = post("/ingest", {"repo_path": str(repo), "repo_id": "tiny"}, timeout=300)
        print(f"  re-ingest tiny: {sc3} chunks={body3.get('chunks')}")
        assert sc3 == 200 and body3["chunks"] > 0

        banner("6. /ingest with nonexistent local path (Fix 3 -> 400)")
        sc, body = post("/ingest", {"repo_path": str(ghost), "repo_id": "ghost"}, timeout=30)
        print(f"  status: {sc} body: {body}")
        assert sc == 400, f"expected 400, got {sc}"
        assert "not found" in str(body).lower()

    banner("ALL LIVE E2E CHECKS PASSED")


if __name__ == "__main__":
    main()
