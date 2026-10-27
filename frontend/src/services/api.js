const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export async function checkHealth(signal) {
  try {
    const res = await fetch(`${API_BASE_URL}/health`, { signal });
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'ok';
  } catch {
    return false;
  }
}

export async function ingestRepository(repoPath, repoId = '', signal) {
  const res = await fetch(`${API_BASE_URL}/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      repo_path: repoPath,
      repo_id: repoId.trim() || undefined,
    }),
    signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to ingest repository' }));
    throw new Error(errorData.detail || 'Ingestion failed');
  }

  return await res.json();
}

export async function askQuestion(question, repoId, signal) {
  const res = await fetch(`${API_BASE_URL}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question,
      repo_id: repoId,
    }),
    signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Failed to get answer' }));
    throw new Error(errorData.detail || 'API Request failed');
  }

  return await res.json();
}

export async function requestReview(changeDescription, repoId, signal) {
  const res = await fetch(`${API_BASE_URL}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      change_description: changeDescription,
      repo_id: repoId,
    }),
    signal,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ detail: 'Review endpoint not active yet' }));
    throw new Error(errorData.detail || 'Review request failed');
  }

  return await res.json();
}
