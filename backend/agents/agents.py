import concurrent.futures
import json

from core.retrieval import retrieve
from core.generation import generate_answer
from agents.prompts import AGENT_ROLES, MEDIATOR_PROMPT


def format_context(chunks: list[dict]) -> str:
    """Format retrieved chunks into a readable context string."""
    if not chunks:
        return "No relevant code found in the repository."
    return "\n\n".join(
        f"[{c.get('file', '?')}:{c.get('start_line', '?')}-{c.get('end_line', '?')}]\n{c['text']}"
        for c in chunks
    )


def extract_json_payload(text: str) -> dict | None:
    """Extract and parse the first valid JSON object found in text."""
    if not isinstance(text, str):
        return None

    cleaned = text.strip()
    candidates = [cleaned]

    # Handle markdown code fence
    fence_start = cleaned.find("```")
    if fence_start != -1:
        fence_end = cleaned.rfind("```")
        if fence_end > fence_start:
            fence_block = cleaned[fence_start : fence_end + 3]
            lines = fence_block.splitlines()
            if len(lines) >= 3:
                candidates.append("\n".join(lines[1:-1]).strip())

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end > start:
        candidates.append(cleaned[start : end + 1])

    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict):
                return parsed
        except (json.JSONDecodeError, TypeError):
            continue
    return None


def normalize_confidence(value, default: int = 70) -> int:
    """Convert confidence value to int clamped between 0 and 100."""
    if value is None:
        return default
    try:
        if isinstance(value, str):
            value = value.strip().rstrip("%")
        val = int(round(float(value)))
        return max(0, min(100, val))
    except (ValueError, TypeError):
        return default


def parse_agent_response(response: str | None) -> dict:
    """Parse the agent's JSON response, with fallback for malformed output."""

    def normalize_status(value: str) -> str:
        status = (value or "").strip().lower()
        if status in {"flagged", "reject", "rejected", "blocked", "fail", "failed"}:
            return "flagged"
        if status in {"approved", "approve", "ok", "safe", "pass", "passed"}:
            return "approved"
        if status in {"concerned", "warning", "warn", "needs_changes", "needs changes"}:
            return "concerned"
        return "concerned"

    def normalize_risk(value: str) -> str:
        risk = (value or "").strip().lower()
        if risk in {"none", "no", "minimal"}:
            return "none"
        if risk in {"low", "minor"}:
            return "low"
        if risk in {"high", "critical", "severe"}:
            return "high"
        if risk in {"medium", "moderate"}:
            return "medium"
        return "medium"

    if response is None:
        return {
            "status": "concerned",
            "opinion": "Agent returned empty response.",
            "risk_level": "medium",
            "confidence": 50,
        }

    if not isinstance(response, str):
        response = str(response)

    parsed = extract_json_payload(response)
    depth = 0
    while isinstance(parsed, dict) and depth < 3:
        inner = parsed.get("opinion")
        if not isinstance(inner, str):
            break
        unwrapped = extract_json_payload(inner)
        if unwrapped is None:
            break
        parsed = unwrapped
        depth += 1

    if parsed is not None:
        status = normalize_status(str(parsed.get("status", "concerned")))
        risk_level = normalize_risk(str(parsed.get("risk_level", "medium")))
        confidence = normalize_confidence(parsed.get("confidence"), default=70)

        if risk_level == "high":
            status = "flagged"
        elif risk_level == "medium" and status == "approved":
            status = "concerned"

        return {
            "status": status,
            "opinion": str(parsed.get("opinion", "No opinion provided.")),
            "risk_level": risk_level,
            "confidence": confidence,
        }

    return {
        "status": "concerned",
        "opinion": response.strip()[:500] if response.strip() else "Agent returned invalid response.",
        "risk_level": "medium",
        "confidence": 50,
    }


def run_single_agent(role: str, change_description: str, repo_id: str, context_chunks: list[dict] = None) -> dict:  # type: ignore
    """
    Run a single agent review.
    
    Args:
        role: Agent role name (Security, Performance, Architecture)
        change_description: Description of the proposed change
        repo_id: Repository ID to retrieve context from
        context_chunks: Pre-retrieved chunks (optional, will retrieve if not provided)
    
    Returns:
        Dict with role, status, opinion, risk_level, confidence
    """
    if role not in AGENT_ROLES:
        raise ValueError(f"Unknown agent role: {role}. Available: {list(AGENT_ROLES.keys())}")
    
    agent_config = AGENT_ROLES[role]
    
    if context_chunks is None:
        context_chunks = retrieve(change_description, repo_id, k=5)
    
    context = format_context(context_chunks)
    prompt = agent_config["prompt_template"].format(
        change_description=change_description,
        context=context
    )
    
    response = generate_answer(prompt, None)
    result = parse_agent_response(response)
    
    return {
        "role": agent_config["name"],
        "status": result["status"],
        "opinion": result["opinion"],
        "risk_level": result["risk_level"],
        "confidence": result["confidence"],
    }


def format_agent_opinions(agents: list[dict]) -> str:
    """Format final round agent opinions for the mediator prompt."""
    if not agents:
        return "No agent evaluations available."
    lines = []
    for agent in agents:
        role = agent.get("role", "Unknown")
        info = agent.get("round2", agent)
        status = info.get("status", "unknown")
        risk = info.get("risk_level", "unknown")
        confidence = info.get("confidence", "unknown")
        opinion = info.get("opinion", "No opinion provided.")
        lines.append(
            f"- {role} (Status: {status}, Risk: {risk}, Confidence: {confidence}%):\n  {opinion}"
        )
    return "\n".join(lines)


def run_mediator_agent(change_description: str, final_agents: list[dict]) -> tuple[str, str]:
    """
    Run the Council Chair / Mediator agent to synthesize specialist evaluations into a final verdict.
    Falls back to aggregate_verdict(final_agents) if generation or parsing fails.

    Returns:
        tuple of (verdict, summary)
    """
    try:
        agent_opinions = format_agent_opinions(final_agents)
        prompt = MEDIATOR_PROMPT.format(
            change_description=change_description,
            agent_opinions=agent_opinions,
        )
        response = generate_answer(prompt, None)
        if not response or not isinstance(response, str):
            return aggregate_verdict(final_agents)

        parsed = extract_json_payload(response)
        if not isinstance(parsed, dict):
            return aggregate_verdict(final_agents)

        raw_verdict = parsed.get("verdict")
        if not isinstance(raw_verdict, str):
            return aggregate_verdict(final_agents)

        normalized_verdict = raw_verdict.strip().upper().replace("_", " ")
        if normalized_verdict not in {"APPROVED", "NEEDS CHANGES"}:
            return aggregate_verdict(final_agents)

        summary = parsed.get("summary")
        if not summary or not isinstance(summary, str) or not summary.strip():
            return aggregate_verdict(final_agents)

        return normalized_verdict, summary.strip()
    except Exception:
        return aggregate_verdict(final_agents)


def run_orchestration(change_description: str, repo_id: str) -> dict:
    """
    Run the full multi-agent orchestration:
    Round 1: Each agent gives independent opinion
    Round 2: Each agent sees others' Round 1 opinions and can revise once
    Mediator: Principal Engineer synthesizes final verdict and summary
    
    Returns:
        Dict with agents (list of round results), verdict, summary
    """
    roles = list(AGENT_ROLES.keys())
    
    context_chunks = retrieve(change_description, repo_id, k=8)
    
    round1_results = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(roles)) as executor:
        futs = {
            executor.submit(run_single_agent, role, change_description, repo_id, context_chunks): role
            for role in roles
        }
        for fut in concurrent.futures.as_completed(futs):
            role = futs[fut]
            round1_results[role] = fut.result()
    
    def _run_round2_agent(role: str) -> dict:
        other_opinions = "\n".join(
            f"- {r}: {round1_results[r]['opinion']} (Status: {round1_results[r]['status']}, Risk: {round1_results[r]['risk_level']}, Confidence: {round1_results[r]['confidence']}%)"
            for r in roles if r != role
        )
        agent_config = AGENT_ROLES[role]
        revision_prompt = f"""{agent_config['prompt_template'].format(
            change_description=change_description,
            context=format_context(context_chunks)
        )}

Other agents' Round 1 opinions:
{other_opinions}

You may revise your opinion based on their input. Respond with the same JSON format."""
        
        response = generate_answer(revision_prompt, None)
        result = parse_agent_response(response)
        return {
            "role": agent_config["name"],
            "status": result["status"],
            "opinion": result["opinion"],
            "risk_level": result["risk_level"],
            "confidence": result["confidence"],
            "revised": result["opinion"] != round1_results[role]["opinion"],
        }

    round2_results = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(roles)) as executor:
        futs = {
            executor.submit(_run_round2_agent, role): role
            for role in roles
        }
        for fut in concurrent.futures.as_completed(futs):
            role = futs[fut]
            round2_results[role] = fut.result()
    
    final_agents = []
    for role in roles:
        final_agents.append({
            "role": role,
            "round1": round1_results[role],
            "round2": round2_results[role]
        })
    
    verdict, summary = run_mediator_agent(change_description, final_agents)
    
    return {
        "agents": final_agents,
        "verdict": verdict,
        "summary": summary
    }


def aggregate_verdict(agents: list[dict]) -> tuple[str, str]:
    """
    Aggregate final agent opinions into a verdict.
    Rule-based: any agent flags high-risk -> NEEDS CHANGES
                any agent flags medium-risk -> NEEDS CHANGES (with concern)
                all approve -> APPROVED
    """
    if not agents:
        return "NEEDS CHANGES", "No agents reported."

    flagged_high = []
    flagged_medium = []
    approved = []
    concerned = []
    
    for agent in agents:
        round2 = agent["round2"]
        role = agent["role"]
        status = round2["status"]
        risk = round2["risk_level"]
        
        if status == "flagged":
            if risk == "high":
                flagged_high.append(role)
            else:
                flagged_medium.append(role)
        elif risk == "high":
            flagged_high.append(role)
        elif status == "approved":
            approved.append(role)
        else:
            concerned.append(role)
    
    if flagged_high:
        verdict = "NEEDS CHANGES"
        summary = f"High-risk issues flagged by: {', '.join(flagged_high)}. " + \
                  f"Medium concerns from: {', '.join(flagged_medium) if flagged_medium else 'none'}. " + \
                  f"Approved by: {', '.join(approved) if approved else 'none'}."
    elif flagged_medium:
        verdict = "NEEDS CHANGES"
        summary = f"Medium-risk concerns from: {', '.join(flagged_medium)}. " + \
                  f"Approved by: {', '.join(approved) if approved else 'none'}. " + \
                  f"Concerns from: {', '.join(concerned) if concerned else 'none'}."
    elif concerned:
        verdict = "NEEDS CHANGES"
        summary = f"Agents raised concerns: {', '.join(concerned)}. " + \
                  f"Approved by: {', '.join(approved) if approved else 'none'}."
    else:
        verdict = "APPROVED"
        summary = f"All agents approved: {', '.join(approved)}."
    
    return verdict, summary


def run_agent_review(change_description: str, repo_id: str) -> dict:
    """
    Main entry point for the multi-agent review.
    Matches the integration contract for Phase 3.
    
    Returns:
        {
            "verdict": "APPROVED" | "NEEDS CHANGES",
            "summary": str,
            "agents": [
                {"role": str, "round1": {...}, "round2": {...}}, ...
            ]
        }
    """
    return run_orchestration(change_description, repo_id)
