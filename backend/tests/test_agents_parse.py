import importlib
import json
import sys
import types
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parents[1]


def _load_agents_module(monkeypatch):
    sys.path.insert(0, str(BACKEND_DIR))

    core_package = types.ModuleType("core")
    core_package.__path__ = [str(BACKEND_DIR / "core")]

    retrieval_module = types.ModuleType("core.retrieval")
    retrieval_module.retrieve = lambda *args, **kwargs: []

    generation_module = types.ModuleType("core.generation")
    generation_module.generate_answer = lambda *args, **kwargs: "{}"

    monkeypatch.setitem(sys.modules, "core", core_package)
    monkeypatch.setitem(sys.modules, "core.retrieval", retrieval_module)
    monkeypatch.setitem(sys.modules, "core.generation", generation_module)

    for module_name in ["agents", "agents.agents", "agents.prompts"]:
        sys.modules.pop(module_name, None)

    return importlib.import_module("agents.agents")


def test_parse_agent_response_normalizes_status_and_risk(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "APPROVED",
            "opinion": "Looks good.",
            "risk_level": "Minimal",
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "approved"
    assert parsed["risk_level"] == "none"
    assert parsed["confidence"] == 70


def test_parse_agent_response_maps_synonyms(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "REJECTED",
            "opinion": "Unsafe.",
            "risk_level": "Critical",
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "flagged"
    assert parsed["risk_level"] == "high"


def test_parse_agent_response_handles_invalid_json(monkeypatch):
    module = _load_agents_module(monkeypatch)
    parsed = module.parse_agent_response("not-json")

    assert parsed["status"] == "concerned"
    assert parsed["risk_level"] == "medium"
    assert parsed["confidence"] == 50
    assert parsed["opinion"]


def test_parse_agent_response_handles_none(monkeypatch):
    module = _load_agents_module(monkeypatch)
    parsed = module.parse_agent_response(None)

    assert parsed["status"] == "concerned"
    assert parsed["risk_level"] == "medium"
    assert parsed["confidence"] == 50
    assert parsed["opinion"] == "Agent returned empty response."


def test_parse_agent_response_extracts_json_from_prose(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = (
        'Sure, here is my review:\n'
        '{"status": "flagged", "opinion": "SQL injection risk.", '
        '"risk_level": "high", "confidence": 95}\nThanks.'
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "flagged"
    assert parsed["opinion"] == "SQL injection risk."
    assert parsed["risk_level"] == "high"
    assert parsed["confidence"] == 95


def test_parse_agent_response_extracts_json_from_markdown_fence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = (
        '```json\n'
        '{"status": "approved", "opinion": "Fine.", "risk_level": "low", "confidence": 80}\n'
        '```'
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "approved"
    assert parsed["opinion"] == "Fine."
    assert parsed["risk_level"] == "low"
    assert parsed["confidence"] == 80


def test_parse_agent_response_unwraps_nested_json_opinion(monkeypatch):
    module = _load_agents_module(monkeypatch)
    inner = json.dumps(
        {"status": "approved", "opinion": "Safe.", "risk_level": "none", "confidence": 92}
    )
    outer = json.dumps({"opinion": inner})

    parsed = module.parse_agent_response(outer)

    assert parsed["status"] == "approved"
    assert parsed["opinion"] == "Safe."
    assert parsed["risk_level"] == "none"
    assert parsed["confidence"] == 92


def test_parse_agent_response_unwrap_is_bounded(monkeypatch):
    module = _load_agents_module(monkeypatch)
    payload = json.dumps(
        {"status": "approved", "opinion": "Safe.", "risk_level": "none"}
    )
    for _ in range(10):
        payload = json.dumps({"opinion": payload})

    parsed = module.parse_agent_response(payload)

    assert set(parsed) == {"status", "opinion", "risk_level", "confidence"}
    assert parsed["opinion"]


def test_parse_agent_response_keeps_valid_outer_when_opinion_has_braces(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "concerned",
            "opinion": "Prefer {k: v} dict literals here.",
            "risk_level": "medium",
            "confidence": 75,
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "concerned"
    assert parsed["opinion"] == "Prefer {k: v} dict literals here."
    assert parsed["risk_level"] == "medium"
    assert parsed["confidence"] == 75


def test_parse_agent_response_extracts_and_converts_confidence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw_int = json.dumps({"confidence": 85})
    assert module.parse_agent_response(raw_int)["confidence"] == 85

    raw_str = json.dumps({"confidence": "90"})
    assert module.parse_agent_response(raw_str)["confidence"] == 90

    raw_pct = json.dumps({"confidence": "80%"})
    assert module.parse_agent_response(raw_pct)["confidence"] == 80

    raw_float = json.dumps({"confidence": 75.6})
    assert module.parse_agent_response(raw_float)["confidence"] == 76


def test_parse_agent_response_clamps_confidence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw_under = json.dumps({"confidence": -20})
    assert module.parse_agent_response(raw_under)["confidence"] == 0

    raw_over = json.dumps({"confidence": 150})
    assert module.parse_agent_response(raw_over)["confidence"] == 100


def test_parse_agent_response_defaults_confidence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    # Missing confidence in valid json defaults to 70
    raw_missing = json.dumps({"status": "approved", "opinion": "Fine."})
    assert module.parse_agent_response(raw_missing)["confidence"] == 70

    # Unparseable confidence defaults to 70
    raw_bad = json.dumps({"confidence": "not-a-number"})
    assert module.parse_agent_response(raw_bad)["confidence"] == 70

    # None response defaults to 50
    assert module.parse_agent_response(None)["confidence"] == 50

    # Invalid JSON defaults to 50
    assert module.parse_agent_response("not-json")["confidence"] == 50
