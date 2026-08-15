import os
import chromadb
from core.chunking import chunk_repo
from core.embeddings import encode, get_model
from core.generation import generate_answer


def _backend_dir() -> str:
    """Absolute path to the backend/ directory, regardless of cwd."""
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def get_client():
    default_path = os.path.join(_backend_dir(), "chroma_data")
    return chromadb.PersistentClient(path=os.environ.get("CHROMA_DB_PATH", default_path))


def resolve_repo_path(repo_id: str, repo_path: str) -> str:
    """If repo_path is a GitHub URL or git link, clone it to a cache folder."""
    import subprocess
    repo_path = repo_path.strip()
    is_remote = (
        repo_path.startswith("http://")
        or repo_path.startswith("https://")
        or repo_path.startswith("git@")
    )
    if not is_remote:
        return repo_path

    # Ensure URL ends with .git
    url = repo_path.rstrip("/")
    if not url.endswith(".git"):
        url = url + ".git"

    # Use path relative to this file so it works regardless of uvicorn's cwd
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    cache_dir = os.path.join(base_dir, ".repos_cache")
    safe_id = repo_id.replace("/", "_").replace("\\", "_")
    target_dir = os.path.join(cache_dir, safe_id)

    if os.path.isdir(target_dir):
        return target_dir

    os.makedirs(cache_dir, exist_ok=True)
    result = subprocess.run(
        ["git", "clone", "--depth", "1", url, target_dir],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise ValueError(
            f"git clone failed for {repo_path}:\n{result.stderr.strip()}"
        )

    return target_dir



def _make_chunk_id(file_path: str, start_line: int, base_path: str) -> str:
    """Generate a safe relative chunk ID — avoids Windows drive-letter colons."""
    try:
        rel = os.path.relpath(file_path, base_path)
    except ValueError:
        rel = file_path
    # Normalise to forward slashes and strip any leading separators
    rel = rel.replace("\\", "/").lstrip("/")
    return f"{rel}:{start_line}"


def ingest_repo(repo_id: str, repo_path: str) -> int:
    local_path = resolve_repo_path(repo_id, repo_path)
    chunks = chunk_repo(local_path)
    if not chunks:
        return 0
    vectors = encode(chunks)
    client = get_client()
    collection = client.get_or_create_collection(repo_id)
    ids = [_make_chunk_id(c["file"], c["start_line"], local_path) for c in chunks]
    clean_meta = [{k: v for k, v in c.items() if k != "text"} for c in chunks]
    collection.upsert(
        ids=ids,
        documents=[c["text"] for c in chunks],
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
    results = collection.query(
        query_embeddings=[question_vec],
        n_results=k,
        include=["metadatas", "documents"],
    )
    chunks = []
    for meta, doc in zip(results["metadatas"][0], results["documents"][0]):
        chunks.append({"text": doc, **meta})
    return chunks


def retrieve_and_answer(question: str, repo_id: str) -> dict:
    chunks = retrieve(question, repo_id)
    if not chunks:
        return {
            "answer": "No relevant code found for this question in the ingested repository.",
            "citations": [],
        }
    answer = generate_answer(question, chunks)
    citations = [
        {"file": c["file"], "line_start": c["start_line"], "line_end": c["end_line"]}
        for c in chunks
    ]
    return {"answer": answer, "citations": citations}
