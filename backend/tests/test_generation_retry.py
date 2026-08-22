import sys
import time
from pathlib import Path

import pytest
import requests

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from core.generation import _call_openrouter  # noqa: E402


class FakeResponse:
    def __init__(self, status_code, payload=None):
        self.status_code = status_code
        self._payload = payload or {
            "choices": [{"message": {"content": "ok answer"}}]
        }

    def raise_for_status(self):
        if self.status_code >= 400:
            raise requests.HTTPError(f"{self.status_code} error")

    def json(self):
        return self._payload


def test_openrouter_returns_immediately_on_success(monkeypatch):
    sleeps = []
    monkeypatch.setattr(time, "sleep", lambda s: sleeps.append(s))
    monkeypatch.setattr(
        requests, "post", lambda *a, **k: FakeResponse(200)
    )

    result = _call_openrouter("prompt", "model-x", "key")

    assert result == "ok answer"
    assert sleeps == []


def test_openrouter_retries_429_then_succeeds(monkeypatch):
    sleeps = []
    monkeypatch.setattr(time, "sleep", lambda s: sleeps.append(s))
    responses = [FakeResponse(429), FakeResponse(429), FakeResponse(200)]
    calls = []
    monkeypatch.setattr(
        requests,
        "post",
        lambda *a, **k: (calls.append(k), responses.pop(0))[1],
    )

    result = _call_openrouter("prompt", "model-x", "key")

    assert result == "ok answer"
    assert len(calls) == 3
    assert sleeps == [6, 12]


def test_openrouter_raises_after_exhausting_retries_without_final_sleep(monkeypatch):
    sleeps = []
    monkeypatch.setattr(time, "sleep", lambda s: sleeps.append(s))
    monkeypatch.setattr(
        requests, "post", lambda *a, **k: FakeResponse(429)
    )

    with pytest.raises(requests.HTTPError):
        _call_openrouter("prompt", "model-x", "key")

    assert len(sleeps) == 3
    assert 24 not in sleeps
