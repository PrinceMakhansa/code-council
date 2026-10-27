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
        prompt = f"""You are CodeCouncil, answering a question about a repository using only the code context below.

Formatting rules (the UI renders GitHub-flavoured Markdown):
- Open with one sentence that answers the question directly.
- Then use short `##` sections or bullet lists, one point per line. No preamble, no restating the question.
- Use a Markdown table only when comparing three or more items; otherwise prefer bullets.
- Put file paths, symbol names and short expressions in `backticks`; use fenced blocks with a language tag for multi-line code.
- Cite every claim inline as [path:start-end] using the exact paths and line ranges from the context.
- Do not write a "Sources" or "References" section at the end; the UI lists citations separately.
- If the context does not answer the question, say so in one sentence and name what is missing.
- Keep it under roughly 250 words unless the question genuinely needs more.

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
    models_payload = {}
    if isinstance(model, list):
        models_payload = {"models": model}
    elif isinstance(model, str) and "," in model:
        models_payload = {"models": [m.strip() for m in model.split(",") if m.strip()]}
    elif isinstance(model, str) and model.endswith(":free") and model != "openrouter/free":
        models_payload = {"models": [model, "openrouter/free"]}
    else:
        models_payload = {"model": model}

    for attempt in range(4):
        resp = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {api_key}"},
            json={**models_payload, "messages": [{"role": "user", "content": prompt}]},
            timeout=60,
        )
        if resp.status_code != 429:
            break
        if attempt < 3:
            headers = getattr(resp, "headers", {}) or {}
            retry_after = headers.get("Retry-After")
            if retry_after is not None:
                try:
                    sleep_time = float(retry_after)
                except (ValueError, TypeError):
                    sleep_time = 6 * (attempt + 1)
            else:
                sleep_time = 6 * (attempt + 1)
            time.sleep(sleep_time)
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
