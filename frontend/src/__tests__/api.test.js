import { describe, it, expect, vi, afterEach } from 'vitest';
import { askQuestion, requestReview, ingestRepository, checkHealth } from '../services/api';

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body, ok = true) {
  return { ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) };
}

describe('api service', () => {
  it('askQuestion surfaces the detail from an error response body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ detail: 'Repo not indexed yet' }, false),
    ));
    await expect(askQuestion('q', 'repo')).rejects.toThrow('Repo not indexed yet');
  });

  it('requestReview falls back to default detail when body is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      json: () => Promise.reject(new Error('not json')),
    }));
    await expect(requestReview('desc', 'repo')).rejects.toThrow('Review endpoint not active yet');
  });

  it('askQuestion returns parsed data and passes the AbortSignal through', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ answer: 'A', citations: [] }));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    const data = await askQuestion('q', 'repo', controller.signal);
    expect(data).toEqual({ answer: 'A', citations: [] });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/ask'),
      expect.objectContaining({ signal: controller.signal }),
    );
  });

  it('requestReview passes the AbortSignal through', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ verdict: 'APPROVED' }));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    await requestReview('desc', 'repo', controller.signal);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/review'),
      expect.objectContaining({ signal: controller.signal }),
    );
  });

  it('ingestRepository passes the AbortSignal through and omits blank repo_id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    await ingestRepository('/some/path', '  ', controller.signal);
    const [, opts] = fetchMock.mock.calls[0];
    expect(opts.signal).toBe(controller.signal);
    expect(JSON.parse(opts.body).repo_id).toBeUndefined();
  });

  it('checkHealth returns true only when status is ok and false on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' })));
    await expect(checkHealth()).resolves.toBe(true);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
    await expect(checkHealth()).resolves.toBe(false);
  });
});
