import os
import chromadb
from core.chunking import chunk_repo
from core.embeddings import encode, get_model
from core.generation import generate_answer


def get_client():
    return chromadb.PersistentClient(path=os.environ.get("CHROMA_DB_PATH", "./chroma_data"))


def ingest_repo(repo_id: str, repo_path: str) -> int:
    chunks = chunk_repo(repo_path)
    if not chunks:
        return 0
    vectors = encode(chunks)
    client = get_client()
    collection = client.get_or_create_collection(repo_id)
    ids = [f"{c['file']}:{c['start_line']}" for c in chunks]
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
