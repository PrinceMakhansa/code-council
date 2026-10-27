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


def _agent_entry(role, status, risk_level, confidence=80):
    round2 = {
        "role": role,
        "status": status,
        "opinion": f"{role} opinion.",
        "risk_level": risk_level,
        "confidence": confidence,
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


def test_run_mediator_agent_success_approved(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low", confidence=85),
        _agent_entry("Performance", "approved", "none", confidence=90),
        _agent_entry("Architecture", "approved", "low", confidence=88),
    ]
    mediator_payload = {
        "verdict": "APPROVED",
        "summary": "All domain specialists agree the proposed change meets security, performance, and architecture criteria.",
        "critical_concern": "None",
        "confidence": 95,
    }

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: json.dumps(mediator_payload),
    )

    verdict, summary = module.run_mediator_agent("Add caching to user profile", agents)

    assert verdict == "APPROVED"
    assert summary == mediator_payload["summary"]


def test_run_mediator_agent_success_needs_changes(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "flagged", "high", confidence=95),
        _agent_entry("Performance", "approved", "none", confidence=90),
        _agent_entry("Architecture", "concerned", "medium", confidence=75),
    ]
    mediator_payload = {
        "verdict": "NEEDS CHANGES",
        "summary": "Security specialist flagged unvalidated input reaching raw SQL queries; must be remediated.",
        "critical_concern": "SQL Injection vulnerability",
        "confidence": 92,
    }

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: json.dumps(mediator_payload),
    )

    verdict, summary = module.run_mediator_agent("Allow raw SQL query input", agents)

    assert verdict == "NEEDS CHANGES"
    assert summary == mediator_payload["summary"]


def test_run_mediator_agent_handles_markdown_fence(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low"),
    ]
    raw_markdown = (
        "```json\n"
        '{\n  "verdict": "APPROVED",\n  "summary": "Clean and well-structured refactor.",\n  "critical_concern": "None",\n  "confidence": 88\n}\n'
        "```"
    )

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: raw_markdown,
    )

    verdict, summary = module.run_mediator_agent("Refactor utils", agents)

    assert verdict == "APPROVED"
    assert summary == "Clean and well-structured refactor."


def test_run_mediator_agent_fallback_on_malformed_json(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "flagged", "high"),
        _agent_entry("Performance", "approved", "none"),
        _agent_entry("Architecture", "approved", "low"),
    ]

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: "I cannot formulate a valid JSON output.",
    )

    verdict, summary = module.run_mediator_agent("Dangerous SQL query", agents)

    assert verdict == "NEEDS CHANGES"
    assert "High-risk issues flagged by: Security" in summary


def test_run_mediator_agent_fallback_on_invalid_verdict_value(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low"),
        _agent_entry("Performance", "approved", "none"),
        _agent_entry("Architecture", "approved", "low"),
    ]
    bad_payload = {
        "verdict": "CONDITIONAL",
        "summary": "Conditionally approved if tested.",
    }

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: json.dumps(bad_payload),
    )

    verdict, summary = module.run_mediator_agent("Add helper", agents)

    assert verdict == "APPROVED"
    assert summary.startswith("All agents approved")


def test_run_mediator_agent_fallback_on_missing_summary(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "approved", "low"),
        _agent_entry("Performance", "approved", "none"),
        _agent_entry("Architecture", "approved", "low"),
    ]
    bad_payload = {
        "verdict": "APPROVED",
        "summary": "   ",
    }

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: json.dumps(bad_payload),
    )

    verdict, summary = module.run_mediator_agent("Add helper", agents)

    assert verdict == "APPROVED"
    assert summary.startswith("All agents approved")


def test_run_mediator_agent_fallback_on_exception(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "flagged", "high"),
    ]

    def boom(prompt, context):
        raise RuntimeError("LLM network failure")

    monkeypatch.setattr(module, "generate_answer", boom)

    verdict, summary = module.run_mediator_agent("Add route", agents)

    assert verdict == "NEEDS CHANGES"
    assert "High-risk issues flagged by: Security" in summary


def test_run_mediator_agent_fallback_on_none_response(monkeypatch):
    module = _load_agents_module(monkeypatch)
    agents = [
        _agent_entry("Security", "concerned", "medium"),
    ]

    monkeypatch.setattr(
        module,
        "generate_answer",
        lambda prompt, context: None,
    )

    verdict, summary = module.run_mediator_agent("Refactor db", agents)

    assert verdict == "NEEDS CHANGES"
    assert "Agents raised concerns: Security" in summary


def test_run_orchestration_invokes_mediator_and_retains_confidence(monkeypatch):
    module = _load_agents_module(monkeypatch)

    def mock_generate(prompt, context):
        if "Principal Software Engineer" in prompt:
            return json.dumps({
                "verdict": "APPROVED",
                "summary": "Council chair approves change after review.",
                "critical_concern": "None",
                "confidence": 92,
            })
        return json.dumps({
            "status": "approved",
            "opinion": "Looks sound.",
            "risk_level": "low",
            "confidence": 85,
        })

    monkeypatch.setattr(module, "generate_answer", mock_generate)

    res = module.run_orchestration("Add metrics counter", "test-repo")

    assert res["verdict"] == "APPROVED"
    assert res["summary"] == "Council chair approves change after review."
    assert len(res["agents"]) == 3
    for agent_entry in res["agents"]:
        assert agent_entry["round1"]["confidence"] == 85
        assert agent_entry["round2"]["confidence"] == 85
