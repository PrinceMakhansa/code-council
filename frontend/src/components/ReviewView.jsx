import { useState, useRef } from 'react';
import { ShieldCheck, Lightning, Cube, Play, WarningCircle } from '@phosphor-icons/react';
import { requestReview } from '../services/api';
import { gsap, useGSAP } from '../lib/gsapSetup';

const ROLE_META = {
  Security: { Icon: ShieldCheck, desc: 'Audits vulnerabilities, injection, path traversal, and unsafe executions.' },
  Performance: { Icon: Lightning, desc: 'Evaluates computational complexity, hot loops, and memory usage.' },
  Architecture: { Icon: Cube, desc: 'Assesses coupling, modularity, boundary contracts, and clean design.' },
};

function normalizeAgent(agent) {
  if (agent.round1 || agent.round2) {
    return {
      role: agent.role,
      round1: agent.round1 || {},
      round2: agent.round2 || agent.round1 || {},
    };
  }

  return {
    role: agent.role,
    round1: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
    round2: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
  };
}

function statusClass(status) {
  const s = (status || '').toLowerCase();
  if (s.includes('approv') || s === 'ok' || s === 'safe') return 'approved';
  if (s.includes('flag') || s === 'blocked' || s === 'failed') return 'flagged';
  if (s.includes('concern') || s.includes('warn') || s.includes('needs')) return 'concerned';
  return '';
}

export default function ReviewView({ activeRepo }) {
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const areaRef = useRef(null);
  const resultRef = useRef(null);

  useGSAP(() => {
    if (!result) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.verdict-banner', { y: 12, autoAlpha: 0, duration: 0.35 })
        .from('.agent-card', { y: 10, autoAlpha: 0, duration: 0.3, stagger: 0.06 }, '-=0.15');
    });
    return () => mm.revert();
  }, { scope: resultRef, dependencies: [result] });

  const handleReview = async (e) => {
    e.preventDefault();
    if (!desc.trim() || loading || !activeRepo) return;
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await requestReview(desc.trim(), activeRepo);
      setResult(data);
    } catch (err) {
      setError(err.message || 'Review request failed.');
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        const scroller = areaRef.current;
        if (!scroller) return;
        scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
      });
    }
  };

  const verdictApproved = result?.verdict === 'APPROVED';

  return (
    <div className="review-area" ref={areaRef} aria-busy={loading}>
      <p className="review-sub">
        Submit a proposed code change or pull request description. Three specialized agents
        (Security, Performance, Architecture) will analyze it against <strong>{activeRepo || 'no repository'}</strong>.
      </p>

      <form className="review-form" onSubmit={handleReview}>
        <div className="review-form-inner">
          <div className="field">
            <label htmlFor="change-desc">Change Description / Diff summary</label>
            <textarea
              id="change-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="e.g. Adding GitHub URL cloning with subprocess in the ingestion layer."
              disabled={loading || !activeRepo}
            />
          </div>
          <div className="review-form-footer">
            <span className="review-meta">Target: {activeRepo || 'None selected'}</span>
            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !desc.trim() || !activeRepo}
            >
              <Play size={12} weight="fill" />
              {loading ? 'Evaluating...' : 'Run Review'}
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="inline-msg err" role="alert" style={{ marginBottom: '16px' }}>
          <WarningCircle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px' }} />
          {error}
        </div>
      )}

      {loading && (
        <div className="agents-bento skeleton-bento" aria-label="Review in progress">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skel-card">
              <div className="skel-line" style={{ width: '30%' }} />
              <div className="skel-line" />
              <div className="skel-line short" />
            </div>
          ))}
        </div>
      )}

      {!loading && !result && !error && (
        <div className="review-empty">
          {Object.entries(ROLE_META).map(([name, { Icon, desc: roleDesc }]) => (
            <div key={name} className="role-row">
              <div className="role-icon" aria-hidden="true">
                <Icon size={14} weight="bold" />
              </div>
              <div>
                <div className="role-name">{name} Agent</div>
                <p className="role-copy">{roleDesc}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {result && (
        <div ref={resultRef}>
          <div className="verdict-banner">
            <div className="verdict-tag">Council Verdict</div>
            <div className={`verdict-title ${verdictApproved ? 'approved' : 'needs-changes'}`}>
              {result.verdict}
            </div>
            {result.summary && <p className="verdict-summary">{result.summary}</p>}
          </div>

          <div className="agents-bento">
            {result.agents?.map((agent, i) => {
              const a = normalizeAgent(agent);
              const meta = ROLE_META[a.role] || { Icon: Cube };
              const Icon = meta.Icon;
              const r2Status = a.round2?.status || a.round1?.status || 'unknown';
              const r2Risk = a.round2?.risk_level || a.round1?.risk_level;
              const cls = statusClass(r2Status);

              return (
                <article key={`${a.role}-${i}`} className="agent-card">
                  <div className="agent-card-header">
                    <span className="agent-role">
                      <Icon size={14} weight="bold" />
                      {a.role} Agent
                    </span>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      {r2Risk && r2Risk !== 'none' && (
                        <span className="agent-status" style={{ opacity: 0.85 }}>
                          risk: {r2Risk}
                        </span>
                      )}
                      <span className={`agent-status ${cls}`}>
                        {r2Status}
                      </span>
                    </div>
                  </div>

                  {a.round1?.opinion && (
                    <>
                      <div className="agent-round-label">Round 1 (Initial Analysis)</div>
                      <p className="agent-opinion">{a.round1.opinion}</p>
                    </>
                  )}

                  {a.round2?.opinion && a.round2.opinion !== a.round1?.opinion && (
                    <>
                      <div className="agent-round-label">Round 2 (Rebuttal / Revision)</div>
                      <p className="agent-opinion">{a.round2.opinion}</p>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
