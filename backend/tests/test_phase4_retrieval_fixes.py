import sys
from pathlib import Path

import numpy as np
import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from core.generation import generate_answer  # noqa: E402
from core.retrieval import (  # noqa: E402
    get_client,
    ingest_repo,
    resolve_repo_path,
    retrieve,
    retrieve_and_answer,
)


@pytest.fixture(autouse=True)
def _isolate_storage(monkeypatch, tmp_path):
    """Keep every test in this file off the real CHROMA_DB_PATH and allow local ingest."""
    monkeypatch.setenv("CHROMA_DB_PATH", str(tmp_path / "chroma"))
    monkeypatch.setenv("CODECOUNCIL_ALLOW_LOCAL_INGEST", "1")


def test_generate_answer_without_key_and_no_chunks_returns_mock(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    result = generate_answer("You are a review agent.", None)

    assert "LLM_API_KEY" in result


def test_ingest_repo_removes_stale_collection_when_new_repo_has_no_chunks(monkeypatch, tmp_path):
    monkeypatch.setattr(
        "core.retrieval.encode", lambda chunks: [[0.1, 0.2, 0.3] for _ in chunks]
    )
    repo_dir = tmp_path / "real-repo"
    (repo_dir / "pkg").mkdir(parents=True)
    (repo_dir / "pkg" / "calc.py").write_text("def add(a, b):\n    return a + b\n")
    empty_dir = tmp_path / "empty-dir"
    empty_dir.mkdir()

    assert ingest_repo("stale-check", str(repo_dir)) == 1
    assert ingest_repo("stale-check", str(empty_dir)) == 0

    names = {c.name for c in get_client().list_collections()}
    assert "stale-check" not in names


def test_resolve_repo_path_rejects_missing_local_path(tmp_path):
    missing = tmp_path / "does-not-exist"

    with pytest.raises(ValueError, match="not found"):
        resolve_repo_path("missing-repo", str(missing))


class FakeModel:
    def __init__(self, question_vec):
        self._question_vec = question_vec

    def encode(self, texts, **kwargs):
        return np.array([self._question_vec for _ in texts])


def _seed_collection(repo_id: str, docs: list[tuple[str, list[float]]]):
    client = get_client()
    if repo_id in {c.name for c in client.list_collections()}:
        client.delete_collection(repo_id)
    collection = client.get_or_create_collection(repo_id)
    ids = [f"{repo_id}/doc_{i}.py:{i + 1}" for i in range(len(docs))]
    collection.add(
        ids=ids,
        documents=[text for text, _ in docs],
        embeddings=[vec for _, vec in docs],
        metadatas=[
            {
                "file": f"{repo_id}/doc_{i}.py",
                "start_line": i + 1,
                "end_line": i + 4,
                "symbol": f"sym{i}",
                "language": "python",
            }
            for i in range(len(docs))
        ],
    )


def test_retrieve_filters_chunks_below_similarity_floor(monkeypatch, tmp_path):
    monkeypatch.setenv("CHROMA_DB_PATH", str(tmp_path / "chroma"))
    monkeypatch.setattr(
        "core.retrieval.get_model", lambda: FakeModel(np.array([1.0, 0.0]))
    )
    _seed_collection(
        "edge-repo",
        [
            ("def clone_repo(url):\n    subprocess.run(['git', 'clone', url])", [0.95, 0.05]),
            ("def parse_template(source):\n    return jinja_env.parse(source)", [0.85, 0.1]),
            ("COOKIES = [('chocolate', 3)]\nBAKING_TIME = 12\n", [-0.9, 0.05]),
        ],
    )

    chunks = retrieve("how are git repositories cloned?", "edge-repo", k=3)

    files = [c["file"] for c in chunks]
    assert "edge-repo/doc_0.py" in files
    assert "edge-repo/doc_2.py" not in files


def test_retrieve_and_answer_returns_graceful_message_when_all_chunks_filtered(
    monkeypatch, tmp_path
):
    monkeypatch.setenv("CHROMA_DB_PATH", str(tmp_path / "chroma"))
    monkeypatch.setenv("CODECOUNCIL_MIN_SIMILARITY", "0.9999")
    monkeypatch.setattr(
        "core.retrieval.get_model", lambda: FakeModel(np.array([1.0, 0.0]))
    )
    _seed_collection(
        "off-topic-repo",
        [("UNRELATED_CONSTANT = 'nothing about cookies'\n", [0.6, 0.8])],
    )

    result = retrieve_and_answer("explain the cookie baking module", "off-topic-repo")

    assert "No relevant code found" in result["answer"]
    assert result["citations"] == []


def test_similarity_threshold_env_var_is_respected(monkeypatch, tmp_path):
    monkeypatch.setenv("CHROMA_DB_PATH", str(tmp_path / "chroma"))
    monkeypatch.setenv("CODECOUNCIL_MIN_SIMILARITY", "-1")
    monkeypatch.setattr(
        "core.retrieval.get_model", lambda: FakeModel(np.array([1.0, 0.0]))
    )
    _seed_collection(
        "threshold-repo",
        [("TOTALLY_UNRELATED = 42\n", [-0.9, 0.1])],
    )

    chunks = retrieve("anything at all", "threshold-repo", k=1)

    assert len(chunks) == 1
