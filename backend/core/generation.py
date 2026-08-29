import os


def generate_answer(question: str, chunks: list[dict] | None = None, model: str = None) -> str:
    provider = os.environ.get("LLM_PROVIDER", "openrouter")
    if model is None:
        model = os.environ.get("LLM_MODEL", "google/gemini-2.0-flash-001")
    api_key = os.environ.get("LLM_API_KEY") or os.environ.get("GEMINI_API_KEY")

    if chunks is None:
        prompt = question
    else:
        context = "\n\n".join(
            f"[{c.get('file', '?')}:{c.get('start_line', '?')}-{c.get('end_line', '?')}]\n{c['text']}"
            for c in chunks
        )
        prompt = f"""Based on the following code, answer the question. Cite sources using [file:line] format.

Question: {question}

Code context:
{context}

Answer:"""

    if not api_key and provider != "ollama":
        # Fallback informative mock answer when no API key is supplied yet
        return f"Found {len(chunks or [])} relevant code chunks in repository context. Set LLM_API_KEY or GEMINI_API_KEY in your .env file to enable live LLM generation."

    if provider in ("openrouter", "gemini"):
        return _call_openrouter(prompt, model, api_key)
    elif provider == "openai":
        return _call_openai(prompt, model, api_key)
    elif provider == "ollama":
        return _call_ollama(prompt, model)
    else:
        raise ValueError(f"Unknown LLM_PROVIDER: {provider}")


def _call_openrouter(prompt: str, model: str, api_key: str) -> str:
    import time

    import requests

    resp = None
    for attempt in range(4):
        resp = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={"model": model, "messages": [{"role": "user", "content": prompt}]},
            timeout=60,
        )
        if resp.status_code != 429:
            break
        if attempt < 3:
            time.sleep(6 * (attempt + 1))
    resp.raise_for_status()
    return resp.json()["choices"][0]["message"]["content"]


def _call_openai(prompt: str, model: str, api_key: str) -> str:
    from openai import OpenAI
    client = OpenAI(api_key=api_key)
    resp = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
    )
    return resp.choices[0].message.content


def _call_ollama(prompt: str, model: str) -> str:
    import requests
    resp = requests.post(
        "http://localhost:11434/api/generate",
        json={"model": model, "prompt": prompt, "stream": False},
        timeout=120,
    )
    resp.raise_for_status()
    return resp.json()["response"]
