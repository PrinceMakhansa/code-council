import os
import sys
from pathlib import Path
from unittest import mock

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from core.chunking import chunk_repo  # noqa: E402
from core.retrieval import (  # noqa: E402
    _make_chunk_id,
    _validate_repo_id,
    get_client,
    ingest_repo,
    resolve_repo_path,
)


@pytest.fixture(autouse=True)
def _isolate_storage(monkeypatch, tmp_path):
    monkeypatch.setenv("CHROMA_DB_PATH", str(tmp_path / "chroma"))
    monkeypatch.delenv("CODECOUNCIL_ALLOW_LOCAL_INGEST", raising=False)
    monkeypatch.delenv("CODECOUNCIL_ALLOWED_LOCAL_ROOTS", raising=False)


@pytest.mark.parametrize(
    "bad_id",
    [
        "..",
        "a/b",
        "a\\b",
        "../../evil",
        "repo.name",  # dots not allowed
        "no dots",  # spaces not allowed
        "ab",  # too short
        "a" * 65,  # too long
        "",
        "-lead",
        "_lead",
    ],
)
def test_validate_repo_id_rejects_bad_ids(bad_id):
    with pytest.raises(ValueError):
        _validate_repo_id(bad_id)


@pytest.mark.parametrize("good_id", ["my-repo_1", "abc", "A1" + "-" * 60 + "z2"])
def test_validate_repo_id_accepts_good_ids(good_id):
    assert _validate_repo_id(good_id) == good_id


def test_resolve_repo_path_rejects_traversal_before_touching_disk(monkeypatch):
    monkeypatch.setattr("core.retrieval.os.path.isdir", lambda p: True)
    fake_run = mock.Mock()
    fake_rmtree = mock.Mock()
    monkeypatch.setattr("core.retrieval.subprocess.run", fake_run)
    monkeypatch.setattr("core.retrieval.shutil.rmtree", fake_rmtree)

    with pytest.raises(ValueError):
        resolve_repo_path("../../evil", "https://github.com/owner/repo.git")

    fake_run.assert_not_called()
    fake_rmtree.assert_not_called()


def test_ingest_repo_rejects_traversal_id_without_side_effects(monkeypatch):
    fake_run = mock.Mock()
    fake_rmtree = mock.Mock()
    monkeypatch.setattr("core.retrieval.subprocess.run", fake_run)
    monkeypatch.setattr("core.retrieval.shutil.rmtree", fake_rmtree)

    with pytest.raises(ValueError):
        ingest_repo("..\\..\\windows", "https://github.com/owner/repo.git")

    fake_run.assert_not_called()
    fake_rmtree.assert_not_called()


def test_local_path_ingest_rejected_when_disabled(tmp_path):
    repo = tmp_path / "some-repo"
    repo.mkdir()

    with pytest.raises(ValueError, match="disabled"):
        resolve_repo_path("local-repo", str(repo))


def test_local_path_ingest_allowed_when_enabled(tmp_path, monkeypatch):
    monkeypatch.setenv("CODECOUNCIL_ALLOW_LOCAL_INGEST", "1")
    repo = tmp_path / "some-repo"
    repo.mkdir()

    resolved = resolve_repo_path("local-repo", str(repo))

    assert resolved == os.path.abspath(str(repo))


def test_allowed_local_roots_enforced(tmp_path, monkeypatch):
    monkeypatch.setenv("CODECOUNCIL_ALLOW_LOCAL_INGEST", "true")
    inside = tmp_path / "allowed" / "repo"
    inside.mkdir(parents=True)
    outside = tmp_path / "other" / "repo"
    outside.mkdir(parents=True)
    monkeypatch.setenv("CODECOUNCIL_ALLOWED_LOCAL_ROOTS", str(tmp_path / "allowed"))

    assert resolve_repo_path("ok-repo", str(inside)) == os.path.abspath(str(inside))

    with pytest.raises(ValueError, match="outside"):
        resolve_repo_path("bad-repo", str(outside))


def test_chunk_repo_skips_symlinked_files(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "ok.py").write_text("def hello():\n    return 1\n")

    secret = tmp_path / "outside-secret.py"
    secret.write_text("TOP_SECRET_OUTSIDE_MARKER = 42\n")
    link = repo / "leak.py"
    try:
        os.symlink(str(secret), str(link))
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation not permitted on this platform")

    chunks = chunk_repo(str(repo))
    texts = [c["text"] for c in chunks]
    files = [c["file"] for c in chunks]

    assert not any("TOP_SECRET_OUTSIDE_MARKER" in t for t in texts)
    assert str(link) not in files
    assert any("def hello" in t for t in texts)


def test_chunk_repo_skips_symlinked_dirs(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "ok.py").write_text("def hello():\n    return 1\n")

    outside_dir = tmp_path / "outside-dir"
    outside_dir.mkdir()
    (outside_dir / "secret.py").write_text("DIR_SECRET_MARKER = 99\n")
    link = repo / "linked"
    try:
        os.symlink(str(outside_dir), str(link), target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation not permitted on this platform")

    chunks = chunk_repo(str(repo))

    assert not any("DIR_SECRET_MARKER" in c["text"] for c in chunks)


def test_chunk_repo_skips_oversized_files(tmp_path, monkeypatch):
    monkeypatch.setenv("CODECOUNCIL_MAX_FILE_BYTES", "40")
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "small.py").write_text("def ok():\n    return 1\n")
    (repo / "big.py").write_text("X = '" + "y" * 500 + "'\n")

    chunks = chunk_repo(str(repo))

    assert not any("X = 'yyy" in c["text"] for c in chunks)
    assert any("def ok" in c["text"] for c in chunks)


def test_chunk_repo_raises_when_repo_bytes_exceeded(tmp_path, monkeypatch):
    monkeypatch.setenv("CODECOUNCIL_MAX_REPO_BYTES", "10")
    repo = tmp_path / "repo"
    repo.mkdir()
    (repo / "a.py").write_text("A = 1234567890\n")
    (repo / "b.py").write_text("B = 1234567890\n")

    with pytest.raises(ValueError, match="MAX_REPO_BYTES"):
        chunk_repo(str(repo))


def test_make_chunk_id_unique_for_same_line_nested_symbols():
    base = "/repo"
    id_class = _make_chunk_id("/repo/a.js", 1, base, "C", "class C { m() {} }")
    id_method = _make_chunk_id("/repo/a.js", 1, base, "m", "m() {}")

    assert id_class != id_method

    # Even with identical symbols, different text hashes differently.
    id_a = _make_chunk_id("/repo/a.py", 3, base, "f", "def f(): pass")
    id_b = _make_chunk_id("/repo/a.py", 3, base, "f", "def f(): return 1")
    assert id_a != id_b


def test_same_line_nested_chunks_get_unique_ids_after_ingest(tmp_path, monkeypatch):
    monkeypatch.setenv("CODECOUNCIL_ALLOW_LOCAL_INGEST", "1")
    monkeypatch.setattr(
        "core.retrieval.encode", lambda chunks: [[0.1, 0.2, 0.3] for _ in chunks]
    )
    repo = tmp_path / "jsrepo"
    repo.mkdir()
    (repo / "class.js").write_text("class C { m() {} }\n")

    chunk_count = len(chunk_repo(str(repo)))
    assert ingest_repo("dup-ids", str(repo)) == chunk_count
    # Re-ingest must not collapse ids either.
    assert ingest_repo("dup-ids", str(repo)) == chunk_count

    stored = get_client().get_collection("dup-ids").get(include=[])
    ids = stored["ids"]
    assert len(ids) == chunk_count
    assert len(set(ids)) == len(ids)
