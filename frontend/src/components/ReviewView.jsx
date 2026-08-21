import { useState, useRef } from 'react';
import { Play, WarningCircle } from '@phosphor-icons/react';
import { requestReview } from '../services/api';
import { ROLE_META } from '../lib/reviewHelpers';
import ReviewTimeline from './ReviewTimeline';
import { gsap, useGSAP } from '../lib/gsapSetup';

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
        .from(
          '.tl-agent, .tl-cell',
          { y: 10, autoAlpha: 0, duration: 0.3, stagger: 0.05 },
          '-=0.15'
        )
        .from('.tl-verdict', { scale: 0.92, autoAlpha: 0, duration: 0.3 }, '-=0.1');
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
            <div className={`verdict-title ${result.verdict === 'APPROVED' ? 'approved' : 'needs-changes'}`}>
              {result.verdict}
            </div>
            {result.summary && <p className="verdict-summary">{result.summary}</p>}
          </div>

          <ReviewTimeline result={result} />
        </div>
      )}
    </div>
  );
}
