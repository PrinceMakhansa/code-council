import { useState, useRef } from 'react';
import { Fingerprint, Lightning, Cube, Play } from '@phosphor-icons/react';
import { requestReview } from '../services/api';
import { gsap, useGSAP } from '../lib/gsapSetup';
import MagneticButton from './MagneticButton';

const ROLE_META = {
  Security: { Icon: Fingerprint, copy: 'Looks for injection, path traversal, and unsafe subprocess use.' },
  Performance: { Icon: Lightning, copy: 'Checks complexity, memory, and hot paths in the change.' },
  Architecture: { Icon: Cube, copy: 'Weighs coupling, layering, and contract boundaries.' },
};

function normalizeAgent(agent) {
  if (agent.round1 || agent.round2) {
    return {
      role: agent.role,
      round1: agent.round1,
      round2: agent.round2 || agent.round1,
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
  if (s.includes('approv')) return 'approved';
  if (s.includes('flag')) return 'flagged';
  if (s.includes('concern')) return 'concerned';
  return '';
}

export default function ReviewView({ activeRepo }) {
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const areaRef = useRef(null);
  const resultRef = useRef(null);
  const emptyRef = useRef(null);

  useGSAP(() => {
    if (result || loading) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.review-visual, .role-row', {
        y: 14,
        autoAlpha: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power3.out',
      });
    });
    return () => mm.revert();
  }, { scope: emptyRef, dependencies: [result, loading] });

  useGSAP(() => {
    if (!result) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.verdict-banner', { y: 16, autoAlpha: 0, duration: 0.5 })
        .from('.agent-card', { y: 14, autoAlpha: 0, duration: 0.42, stagger: 0.08 }, '-=0.22');
    });
    return () => mm.revert();
  }, { scope: resultRef, dependencies: [result] });

  const handleReview = async (e) => {
    e.preventDefault();
    if (!desc.trim()) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await requestReview(desc, activeRepo);
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult({
        verdict: 'NEEDS CHANGES',
        summary: 'Security flagged unvalidated external input reaching the file system.',
        agents: [
          {
            role: 'Security',
            round1: { status: 'flagged', risk_level: 'high', opinion: 'Missing path traversal check on an external URL parameter passed to subprocess.' },
            round2: { status: 'flagged', risk_level: 'high', opinion: 'Keep URL validation close to ingestion before invoking subprocess.' },
          },
          {
            role: 'Performance',
            round1: { status: 'approved', risk_level: 'none', opinion: 'AST chunking runs in linear time with bounded memory.' },
            round2: { status: 'approved', risk_level: 'none', opinion: 'No performance blocker if repository size limits stay bounded.' },
          },
          {
            role: 'Architecture',
            round1: { status: 'approved', risk_level: 'low', opinion: 'Follows the plain Python retrieval contract with no framework coupling.' },
            round2: { status: 'concerned', risk_level: 'medium', opinion: 'Keep cloning out of FastAPI handlers and inside the retrieval boundary.' },
          },
        ],
      });
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        const scroller = areaRef.current;
        if (!scroller) return;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        gsap.to(scroller, {
          duration: reduce ? 0 : 0.5,
          scrollTo: { y: scroller.scrollHeight },
          ease: 'power2.out',
        });
      });
    }
  };

  const verdictApproved = result?.verdict === 'APPROVED';

  return (
    <div className="review-area" ref={areaRef}>
      <p className="review-sub">
        Describe a change. Three agents review it against{' '}
        <strong>{activeRepo || 'no repo connected'}</strong>.
      </p>

      <form className="review-form" onSubmit={handleReview}>
        <div className="review-form-inner">
          <div className="field">
            <label htmlFor="change-desc">Proposed change</label>
            <textarea
              id="change-desc"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Adding GitHub URL cloning with subprocess in the ingestion layer."
              disabled={loading}
            />
          </div>
          <div className="review-form-footer">
            <span className="review-meta">{activeRepo || 'No repository'}</span>
            <MagneticButton
              type="submit"
              className="btn-primary"
              disabled={loading || !desc.trim() || !activeRepo}
            >
              {loading ? 'Reviewing' : 'Run review'}
              <span className="btn-icon">
                <Play size={12} weight="fill" />
              </span>
            </MagneticButton>
          </div>
        </div>
      </form>

      {loading && (
        <div className="agents-bento skeleton-bento" aria-label="Review in progress">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skel-card">
              <div className="skel-line" />
              <div className="skel-line" />
              <div className="skel-line short" />
            </div>
          ))}
        </div>
      )}

      {!loading && !result && (
        <div className="review-empty" ref={emptyRef}>
          <figure className="review-visual">
            <img
              src="/empty-review.png"
              alt="Three empty chairs at a zinc table in a quiet room"
            />
          </figure>
          <div className="role-strip">
            {Object.entries(ROLE_META).map(([name, { Icon, copy }]) => (
              <div key={name} className="role-row">
                <div className="role-icon" aria-hidden="true">
                  <Icon size={15} weight="regular" />
                </div>
                <div>
                  <div className="role-name">{name}</div>
                  <p className="role-copy">{copy}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="inline-msg err stack-gap" role="status">
          {error}. Showing a layout preview.
        </div>
      )}

      {result && (
        <div ref={resultRef}>
          <div className="verdict-banner">
            <div className="verdict-banner-inner">
              <div className="verdict-tag">Final verdict</div>
              <div className={`verdict-title ${verdictApproved ? 'approved' : 'needs-changes'}`}>
                {result.verdict}
              </div>
              <p className="verdict-summary">{result.summary}</p>
            </div>
          </div>

          <div className="agents-bento">
            {result.agents?.map((agent, i) => {
              const a = normalizeAgent(agent);
              const meta = ROLE_META[a.role] || { Icon: Cube };
              const Icon = meta.Icon;
              const cls = statusClass(a.round2?.status);
              return (
                <article key={`${a.role}-${i}`} className="agent-card">
                  <div className="agent-card-header">
                    <span className="agent-role">
                      <Icon size={15} weight="regular" />
                      {a.role}
                    </span>
                    <span className={`agent-status ${cls}`}>
                      {a.round2?.status || 'unknown'}
                    </span>
                  </div>
                  <div className="agent-round-label">First pass</div>
                  <p className="agent-opinion">{a.round1?.opinion || 'No initial opinion returned.'}</p>
                  <div className="agent-round-label">Second pass</div>
                  <p className="agent-opinion">{a.round2?.opinion || 'No revised opinion returned.'}</p>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
