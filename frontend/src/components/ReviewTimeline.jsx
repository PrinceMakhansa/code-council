import { useState } from 'react';
import { ArrowsClockwise, SealCheck, Wrench, CaretDown } from '@phosphor-icons/react';
import { ROLE_META, FALLBACK_ICON, normalizeAgent, statusClass } from '../lib/reviewHelpers';

const CLAMP_LIMIT = 180;

function RiskBadge({ level }) {
  if (!level || level === 'none') return null;
  return <span className={`tl-risk tl-risk-${level}`}>risk: {level}</span>;
}

function OpinionCell({ variant, label, data, compareOpinion }) {
  const [open, setOpen] = useState(false);
  if (!data?.opinion && !data?.status) return null;

  const cls = statusClass(data.status);
  const opinion = data.opinion || '';
  const long = opinion.length > CLAMP_LIMIT;
  const revised =
    variant === 'r2' &&
    (data.revised === true || (compareOpinion != null && opinion !== compareOpinion));

  return (
    <div className={`tl-cell tl-${variant}${revised ? ' is-revised' : ''}`}>
      <div className="tl-cell-top">
        <span className="tl-round-label">{label}</span>
        <div className="tl-cell-badges">
          <RiskBadge level={data.risk_level} />
          <span className={`agent-status ${cls}`}>{data.status || 'unknown'}</span>
        </div>
      </div>

      <p className={`tl-opinion${open || !long ? '' : ' clamped'}`}>{opinion}</p>

      {long && (
        <button
          type="button"
          className="tl-toggle"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Show less' : 'Show more'}
          <CaretDown size={10} weight="bold" className={`tl-caret${open ? ' up' : ''}`} />
        </button>
      )}

      {revised && (
        <span className="tl-revised">
          <ArrowsClockwise size={10} weight="bold" />
          revised
        </span>
      )}
    </div>
  );
}

function Lane({ agent }) {
  const { Icon } = ROLE_META[agent.role] || { Icon: FALLBACK_ICON };

  return (
    <article className="tl-lane">
      <div className="tl-agent">
        <span className="tl-agent-icon" aria-hidden="true">
          <Icon size={14} weight="bold" />
        </span>
        <span className="tl-agent-name">{agent.role}</span>
      </div>

      <OpinionCell variant="r1" label="Round 1 · Initial" data={agent.round1} />

      <OpinionCell
        variant="r2"
        label="Round 2 · Revision"
        data={agent.round2}
        compareOpinion={agent.round1?.opinion}
      />
    </article>
  );
}

export default function ReviewTimeline({ result }) {
  const lanes = (result.agents || []).map(normalizeAgent);
  const approved = result.verdict === 'APPROVED';
  const VerdictIcon = approved ? SealCheck : Wrench;

  return (
    <div
      className={`tl-board${approved ? ' approved' : ' needs-changes'}`}
      aria-label="Agent review timeline"
    >
      {lanes.map((agent, i) => (
        <Lane key={`${agent.role}-${i}`} agent={agent} />
      ))}

      <div
        className="tl-verdict"
        style={{ gridRow: `1 / span ${Math.max(lanes.length, 1)}` }}
      >
        <span className="tl-verdict-tag">Final Verdict</span>
        <VerdictIcon size={20} weight="duotone" aria-hidden="true" />
        <span className="tl-verdict-value">{result.verdict}</span>
      </div>
    </div>
  );
}
