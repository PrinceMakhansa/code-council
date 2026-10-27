import os
import re
import shutil
import stat
import hashlib
import threading
import subprocess
import logging
from collections import Counter
from urllib.parse import urlparse

import chromadb
from core.chunking import chunk_repo
from core.embeddings import encode, get_model
from core.generation import generate_answer

log = logging.getLogger(__name__)

REPO_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$")

GIT_TIMEOUT_SECONDS = 120


def _backend_dir() -> str:
    """Absolute path to the backend/ directory, regardless of cwd."""
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _repo_root() -> str:
    """Absolute path to the repository root (parent of backend/)."""
    return os.path.dirname(_backend_dir())


def _validate_repo_id(repo_id: str) -> str:
    """Reject ids that could escape the cache dir or corrupt collection names."""
    if not isinstance(repo_id, str) or not REPO_ID_PATTERN.match(repo_id):
        raise ValueError(
            "Invalid repo_id. Use 3-64 characters: letters, digits, '_' or '-'; "
            "must start with a letter or digit; no dots or path separators."
        )
    return repo_id


def get_client():
    env_path = os.environ.get("CHROMA_DB_PATH")
    if env_path:
        path = env_path if os.path.isabs(env_path) else os.path.join(_backend_dir(), env_path)
    else:
        path = os.path.join(_backend_dir(), "chroma_data")
    path = os.path.abspath(path)
    os.makedirs(path, exist_ok=True)
    return chromadb.PersistentClient(path=path)


def _rmtree(path: str) -> None:
    """Remove a directory tree, clearing read-only git files on Windows."""
    def _onexc(func, p, exc):
        try:
            os.chmod(p, stat.S_IWRITE)
            func(p)
        except OSError as retry_exc:
            raise retry_exc from exc

    shutil.rmtree(path, onexc=_onexc)


def _allowed_git_hosts() -> set[str]:
    hosts = os.environ.get(
        "CODECOUNCIL_ALLOWED_GIT_HOSTS",
        "github.com,gitlab.com,bitbucket.org",
    )
    return {h.strip().lower() for h in hosts.split(",") if h.strip()}


def _extract_remote_host(repo_path: str) -> str | None:
    if repo_path.startswith("git@"):
        # Example: git@github.com:owner/repo.git
        try:
            return repo_path.split("@", 1)[1].split(":", 1)[0].lower()
        except IndexError:
            return None

    parsed = urlparse(repo_path)
    if parsed.scheme in ("http", "https"):
        return (parsed.hostname or "").lower() or None
    return None


def _assert_allowed_remote(repo_path: str) -> None:
    host = _extract_remote_host(repo_path)
    if host is None:
        raise ValueError("Invalid remote repository URL.")

    allowed = _allowed_git_hosts()
    if host not in allowed:
        raise ValueError(
            f"Remote host '{host}' is not allowed. Allowed hosts: {', '.join(sorted(allowed))}."
        )


def _run_git(args: list[str]) -> subprocess.CompletedProcess:
    """Run a git command with a hard timeout; convert hangs to ValueError."""
    try:
        return subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=GIT_TIMEOUT_SECONDS,
        )
    except subprocess.TimeoutExpired as exc:
        raise ValueError(
            f"git command timed out after {GIT_TIMEOUT_SECONDS}s: "
            f"{' '.join(args[:4])}"
        ) from exc


def _origin_url(target_dir: str) -> str | None:
    result = _run_git(
        ["git", "-C", target_dir, "remote", "get-url", "origin"]
    )
    if result.returncode != 0:
        return None
    return result.stdout.strip()


def _normalize_repo_url(url: str) -> str:
    return url.rstrip("/").removesuffix(".git")


def _refresh_cached_repo(target_dir: str) -> bool:
    fetch = _run_git(
        ["git", "-C", target_dir, "fetch", "--depth", "1", "origin"]
    )
    if fetch.returncode != 0:
        return False

    reset = _run_git(
        ["git", "-C", target_dir, "reset", "--hard", "FETCH_HEAD"]
    )
    return reset.returncode == 0


def _local_ingest_allowed() -> bool:
    return os.environ.get("CODECOUNCIL_ALLOW_LOCAL_INGEST", "").strip().lower() in {
        "1", "true", "yes", "on",
    }


def _allowed_local_roots() -> list[str]:
    raw = os.environ.get("CODECOUNCIL_ALLOWED_LOCAL_ROOTS", "")
    return [r.strip() for r in raw.split(",") if r.strip()]


def _is_within(child: str, parent: str) -> bool:
    parent_real = os.path.realpath(parent)
    return child == parent_real or child.startswith(parent_real + os.sep)


def resolve_repo_path(repo_id: str, repo_path: str) -> str:
    """If repo_path is a GitHub URL or git link, clone it to a cache folder."""
    _validate_repo_id(repo_id)
    repo_path = repo_path.strip()
    is_remote = (
        repo_path.startswith("http://")
        or repo_path.startswith("https://")
        or repo_path.startswith("git@")
    )
    if not is_remote:
        if not _local_ingest_allowed():
            raise ValueError(
                "Local path ingestion is disabled. "
                "Set CODECOUNCIL_ALLOW_LOCAL_INGEST=1 to enable it."
            )
        if not os.path.isdir(repo_path):
            raise ValueError(f"Local repository path not found: {repo_path}")
        resolved = os.path.abspath(repo_path)
        roots = _allowed_local_roots()
        if roots:
            real = os.path.realpath(resolved)
            if not any(_is_within(real, root) for root in roots):
                raise ValueError(
                    "Local repository path is outside the allowed roots "
                    "(CODECOUNCIL_ALLOWED_LOCAL_ROOTS)."
                )
        return resolved

    # Ensure URL ends with .git
    url = repo_path.rstrip("/")
    if not url.endswith(".git"):
        url = url + ".git"

    _assert_allowed_remote(url)

    # Use path relative to this file so it works regardless of uvicorn's cwd
    base_dir = _backend_dir()
    cache_dir = os.path.abspath(os.path.join(base_dir, ".repos_cache"))
    # repo_id is already validated: no separators, dots or traversal possible.
    target_dir = os.path.abspath(os.path.join(cache_dir, repo_id))
    if os.path.dirname(target_dir) != cache_dir:
        raise ValueError("Resolved cache path escapes the repository cache directory.")

    cache_policy = os.environ.get("CODECOUNCIL_REPO_CACHE_POLICY", "refresh").lower()
    if cache_policy not in {"refresh", "reuse"}:
        cache_policy = "refresh"

    if os.path.isdir(target_dir):
        existing_origin = _origin_url(target_dir)
        if existing_origin and _normalize_repo_url(existing_origin) != _normalize_repo_url(url):
            _rmtree(target_dir)
        elif cache_policy == "reuse":
            return target_dir
        elif _refresh_cached_repo(target_dir):
            return target_dir
        else:
            _rmtree(target_dir)

    os.makedirs(cache_dir, exist_ok=True)
    result = _run_git(
        ["git", "clone", "--depth", "1", url, target_dir]
    )
    if result.returncode != 0:
        raise ValueError(
            f"git clone failed for {repo_path}:\n{result.stderr.strip()}"
        )

    return target_dir


def _make_chunk_id(
    file_path: str,
    start_line: int,
    base_path: str,
    symbol: str = "",
    text: str = "",
) -> str:
    """Generate a safe relative chunk ID — avoids Windows drive-letter colons.

    Format: file:line:symbol:hash8. The symbol plus a short sha1 of the chunk
    text keep same-line nested definitions (e.g. JS `class C { m() {} }`)
    from colliding into one another.
    """
    try:
        rel = os.path.relpath(file_path, base_path)
    except ValueError:
        rel = file_path
    # Normalise to forward slashes and strip any leading separators
    rel = rel.replace("\\", "/").lstrip("/")
    safe_symbol = re.sub(r"[^A-Za-z0-9_.-]", "_", symbol or "")
    digest = hashlib.sha1(text.encode("utf-8", errors="replace")).hexdigest()[:8]
    return f"{rel}:{start_line}:{safe_symbol}:{digest}"


_INGEST_LOCKS: dict[str, threading.Lock] = {}
_INGEST_LOCKS_GUARD = threading.Lock()


def _get_ingest_lock(repo_id: str) -> threading.Lock:
    with _INGEST_LOCKS_GUARD:
        lock = _INGEST_LOCKS.get(repo_id)
        if lock is None:
            lock = threading.Lock()
            _INGEST_LOCKS[repo_id] = lock
        return lock


def ingest_repo(repo_id: str, repo_path: str) -> int:
    _validate_repo_id(repo_id)
    with _get_ingest_lock(repo_id):
        local_path = resolve_repo_path(repo_id, repo_path)
        chunks = chunk_repo(local_path)
        client = get_client()
        existing = {c.name for c in client.list_collections()}
        if not chunks:
            # Keep stale-collection semantics: a repo that now yields nothing
            # drops its collection, but only when there is nothing to replace.
            if repo_id in existing:
                client.delete_collection(repo_id)
            return 0

        # Encode BEFORE touching the collection so model failures leave the
        # existing index intact.
        vectors = encode(chunks)
        ids = [
            _make_chunk_id(c["file"], c["start_line"], local_path, c.get("symbol", ""), c["text"])
            for c in chunks
        ]
        dupes = [cid for cid, n in Counter(ids).items() if n > 1]
        if dupes:
            sample = ", ".join(dupes[:5])
            raise ValueError(f"Duplicate chunk ids detected: {sample}")

        documents = [c["text"] for c in chunks]
        clean_meta = [{k: v for k, v in c.items() if k != "text"} for c in chunks]

        if repo_id in existing:
            collection = client.get_collection(repo_id)
            new_ids = set(ids)
            stale: list[str] = []
            try:
                prior = collection.get(include=[])
                stale = [i for i in prior.get("ids", []) if i not in new_ids]
            except Exception:
                log.warning("Could not list existing chunk ids for '%s'; skipping stale purge", repo_id)
            collection.upsert(
                ids=ids,
                documents=documents,
                embeddings=vectors,
                metadatas=clean_meta,
            )
            if stale:
                collection.delete(ids=stale)
        else:
            collection = client.get_or_create_collection(repo_id)
            collection.upsert(
                ids=ids,
                documents=documents,
                embeddings=vectors,
                metadatas=clean_meta,
            )
        return len(chunks)


def retrieve(question: str, repo_id: str, k: int = 5) -> list[dict]:
    model = get_model()
    question_vec = model.encode([question]).tolist()[0]
    client = get_client()
    existing = client.list_collections()
    if repo_id not in [c.name for c in existing]:
        raise ValueError(f"Repository '{repo_id}' not ingested. Call ingest_repo() first.")
    collection = client.get_collection(repo_id)
    min_similarity = float(os.environ.get("CODECOUNCIL_MIN_SIMILARITY", "0.25"))
    results = collection.query(
        query_embeddings=[question_vec],
        n_results=k,
        include=["metadatas", "documents", "embeddings"],
    )
    chunks = []
    for meta, doc, vec in zip(
        results["metadatas"][0], results["documents"][0], results["embeddings"][0]
    ):
        similarity = _cosine_similarity(question_vec, list(vec))
        if similarity < min_similarity:
            continue
        chunks.append({"text": doc, **meta})
    return chunks


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    import math

    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(x * x for x in b))
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)


def retrieve_and_answer(question: str, repo_id: str) -> dict:
    chunks = retrieve(question, repo_id)
    citations = [
        {"file": c["file"], "line_start": c["start_line"], "line_end": c["end_line"]}
        for c in chunks
    ]
    if not chunks:
        return {
            "answer": "No relevant code found for this question in the ingested repository.",
            "citations": [],
        }
    try:
        answer = generate_answer(question, chunks)
    except Exception as exc:
        log.exception("LLM generation failed; returning retrieved chunks without synthesis")
        answer = (
            "Retrieved relevant code below, but live answer generation failed "
            f"({type(exc).__name__}). Citations are still valid."
        )
    return {"answer": answer, "citations": citations}
