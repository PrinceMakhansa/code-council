from sentence_transformers import SentenceTransformer

_model = None


def get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        _model = SentenceTransformer("all-MiniLM-L6-v2")
    return _model


def encode(chunks: list[dict]) -> list[list[float]]:
    model = get_model()
    texts = [c["text"] for c in chunks]
    vectors = model.encode(texts, show_progress_bar=False)
    return vectors.tolist()
