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
    assert parsed["opinion"]


def test_parse_agent_response_handles_none(monkeypatch):
    module = _load_agents_module(monkeypatch)
    parsed = module.parse_agent_response(None)

    assert parsed["status"] == "concerned"
    assert parsed["risk_level"] == "medium"
    assert parsed["opinion"] == "Agent returned empty response."


def test_parse_agent_response_extracts_json_from_prose(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = (
        'Sure, here is my review:\n'
        '{"status": "flagged", "opinion": "SQL injection risk.", '
        '"risk_level": "high"}\nThanks.'
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "flagged"
    assert parsed["opinion"] == "SQL injection risk."
    assert parsed["risk_level"] == "high"


def test_parse_agent_response_extracts_json_from_markdown_fence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = (
        '```json\n'
        '{"status": "approved", "opinion": "Fine.", "risk_level": "low"}\n'
        '```'
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "approved"
    assert parsed["opinion"] == "Fine."
    assert parsed["risk_level"] == "low"


def test_parse_agent_response_unwraps_nested_json_opinion(monkeypatch):
    module = _load_agents_module(monkeypatch)
    inner = json.dumps(
        {"status": "approved", "opinion": "Safe.", "risk_level": "none"}
    )
    outer = json.dumps({"opinion": inner})

    parsed = module.parse_agent_response(outer)

    assert parsed["status"] == "approved"
    assert parsed["opinion"] == "Safe."
    assert parsed["risk_level"] == "none"


def test_parse_agent_response_unwrap_is_bounded(monkeypatch):
    module = _load_agents_module(monkeypatch)
    payload = json.dumps(
        {"status": "approved", "opinion": "Safe.", "risk_level": "none"}
    )
    for _ in range(10):
        payload = json.dumps({"opinion": payload})

    parsed = module.parse_agent_response(payload)

    assert set(parsed) == {"status", "opinion", "risk_level"}
    assert parsed["opinion"]


def test_parse_agent_response_keeps_valid_outer_when_opinion_has_braces(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "concerned",
            "opinion": "Prefer {k: v} dict literals here.",
            "risk_level": "medium",
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "concerned"
    assert parsed["opinion"] == "Prefer {k: v} dict literals here."
    assert parsed["risk_level"] == "medium"