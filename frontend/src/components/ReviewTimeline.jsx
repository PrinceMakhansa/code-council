import { useState } from 'react';
import { ArrowsClockwise, CaretDown } from '@phosphor-icons/react';
import { ROLE_META, FALLBACK_ICON, normalizeAgent, roleTone, statusClass } from '../lib/reviewHelpers';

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

      {typeof data?.confidence === 'number' && (
        <div className="confidence-bar-wrap" title={`Confidence: ${data.confidence}%`}>
          <div
            className="confidence-bar"
            style={{ width: `${Math.max(0, Math.min(100, data.confidence))}%` }}
          />
          <span className="confidence-label">{Math.max(0, Math.min(100, data.confidence))}%</span>
        </div>
      )}

      {revised && (
        <span className="tl-revised">
          <ArrowsClockwise size={10} weight="bold" aria-hidden="true" />
          Revised
        </span>
      )}
    </div>
  );
}

function Lane({ agent }) {
  const { Icon } = ROLE_META[agent.role] || { Icon: FALLBACK_ICON };
  const tone = roleTone(agent.role);

  return (
    <article className="tl-lane">
      <div className="tl-agent">
        <span className={`tl-agent-icon ${tone}`} aria-hidden="true">
          <Icon size={15} weight="bold" />
        </span>
        <span className="tl-agent-name">{agent.role}</span>
      </div>

      <div className="tl-rounds">
        <OpinionCell variant="r1" label="Round 1 · initial" data={agent.round1} />

        <OpinionCell
          variant="r2"
          label="Round 2 · revision"
          data={agent.round2}
          compareOpinion={agent.round1?.opinion}
        />
      </div>
    </article>
  );
}

export default function ReviewTimeline({ result }) {
  const lanes = (result.agents || []).map(normalizeAgent);

  return (
    <div className="tl-board" aria-label="Agent review timeline">
      {lanes.map((agent, i) => (
        <Lane key={`${agent.role}-${i}`} agent={agent} />
      ))}
    </div>
  );
}
