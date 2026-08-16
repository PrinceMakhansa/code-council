import asyncio
import json
import os
import sys

from httpx import ASGITransport, AsyncClient

repo_root = r"d:\\MU\\SEMESTER 5\\AI\\PROJECT\\code-council"
backend_dir = r"d:\\MU\\SEMESTER 5\\AI\\PROJECT\\code-council\\backend"
sys.path.insert(0, backend_dir)

from api.main import app

async def main():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        health = await client.get("/health")
        ingest = await client.post("/ingest", json={"repo_id": "code-council-local", "repo_path": repo_root})
        ask = await client.post("/ask", json={"repo_id": "code-council-local", "question": "How does ingestion work in this project?"})
        review = await client.post("/review", json={"repo_id": "code-council-local", "change_description": "Allow users to submit external Git repository URLs for ingestion."})

        def body(resp):
            try:
                return resp.json()
            except Exception:
                return {"raw": resp.text[:400]}

        ask_body = body(ask)
        review_body = body(review)

        summary = {
            "health": {"status_code": health.status_code, "body": body(health)},
            "ingest": {"status_code": ingest.status_code, "body": body(ingest)},
            "ask": {
                "status_code": ask.status_code,
                "answer_preview": (ask_body.get("answer", "")[:220] if ask.status_code == 200 else ask_body),
                "citations_count": (len(ask_body.get("citations", [])) if ask.status_code == 200 else 0),
            },
            "review": {
                "status_code": review.status_code,
                "verdict": (review_body.get("verdict") if review.status_code == 200 else None),
                "agents_count": (len(review_body.get("agents", [])) if review.status_code == 200 else 0),
                "summary_preview": (review_body.get("summary", "")[:220] if review.status_code == 200 else review_body),
            },
        }
        print(json.dumps(summary, indent=2))

asyncio.run(main())
