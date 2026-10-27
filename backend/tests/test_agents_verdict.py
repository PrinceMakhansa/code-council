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


def _agent_entry(role, status, risk_level):
    round2 = {
        "role": role,
        "status": status,
        "opinion": f"{role} opinion.",
        "risk_level": risk_level,
        "revised": False,
    }
    round1 = dict(round2, revised=False)
    return {"role": role, "round1": round1, "round2": round2}


def test_parse_approved_high_normalizes_to_flagged(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "approved",
            "opinion": "I see a critical vulnerability but approve anyway.",
            "risk_level": "high",
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "flagged"
    assert parsed["risk_level"] == "high"


def test_parse_approved_medium_normalizes_to_concerned(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {
            "status": "approved",
            "opinion": "Fine overall, some moderate risk.",
            "risk_level": "medium",
        }
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "concerned"
    assert parsed["risk_level"] == "medium"


def test_parse_consistent_outputs_unchanged(monkeypatch):
    module = _load_agents_module(monkeypatch)
    raw = json.dumps(
        {"status": "approved", "opinion": "Clean.", "risk_level": "low"}
    )

    parsed = module.parse_agent_response(raw)

    assert parsed["status"] == "approved"
    assert parsed["risk_level"] == "low"


def test_aggregate_all_approved_high_returns_needs_changes(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "high"),
        _agent_entry("Performance", "approved", "high"),
        _agent_entry("Architecture", "approved", "high"),
    ]

    verdict, summary = module.aggregate_verdict(agents)

    assert verdict == "NEEDS CHANGES"
    assert "Security" in summary


def test_aggregate_all_approved_low_returns_approved(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low"),
        _agent_entry("Performance", "approved", "none"),
        _agent_entry("Architecture", "approved", "low"),
    ]

    verdict, summary = module.aggregate_verdict(agents)

    assert verdict == "APPROVED"
    assert summary.startswith("All agents approved")


def test_aggregate_concerned_not_flagged_returns_needs_changes(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low"),
        _agent_entry("Performance", "concerned", "low"),
        _agent_entry("Architecture", "approved", "none"),
    ]

    verdict, summary = module.aggregate_verdict(agents)

    assert verdict == "NEEDS CHANGES"
    assert "Performance" in summary


def test_aggregate_empty_agents_returns_needs_changes_without_index_error(monkeypatch):
    module = _load_agents_module(monkeypatch)

    verdict, summary = module.aggregate_verdict([])

    assert verdict == "NEEDS CHANGES"
    assert summary == "No agents reported."


def test_parse_then_aggregate_unanimous_high_risk_cannot_approve(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = []
    for role in ["Security", "Performance", "Architecture"]:
        raw = json.dumps(
            {
                "status": "approved",
                "opinion": "Looks fine to me.",
                "risk_level": "high",
            }
        )
        parsed = module.parse_agent_response(raw)
        agents.append(_agent_entry(role, parsed["status"], parsed["risk_level"]))

    verdict, _ = module.aggregate_verdict(agents)

    assert verdict == "NEEDS CHANGES"
