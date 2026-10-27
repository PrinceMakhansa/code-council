import { useState, useRef, useEffect } from 'react';
import { Play, WarningCircle, X, ArrowUpRight } from '@phosphor-icons/react';
import { requestReview } from '../services/api';
import { ROLE_META } from '../lib/reviewHelpers';
import ReviewTimeline from './ReviewTimeline';
import { gsap, useGSAP } from '../lib/gsapSetup';

const EXAMPLES = [
  'Add GitHub URL cloning through subprocess in the ingestion layer.',
  'Cache embeddings in memory across requests to cut latency.',
  'Return raw exception messages from /ask to the client.',
];

const REVIEW_TIMEOUT_MS = 120000;

function isAbortError(err) {
  return err?.name === 'AbortError';
}

function scrollBehavior() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export default function ReviewView({ activeRepo }) {
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelled, setCancelled] = useState(false);
  const [result, setResult] = useState(null);
  const areaRef = useRef(null);
  const resultRef = useRef(null);
  const textareaRef = useRef(null);
  const controllerRef = useRef(null);
  const requestGenRef = useRef(0);
  const repoAtRequestRef = useRef(null);
  const timedOutRef = useRef(false);
  const latestRepoRef = useRef(activeRepo);
  latestRepoRef.current = activeRepo;

  useGSAP(() => {
    if (!result) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.verdict-banner', { y: 12, autoAlpha: 0, duration: 0.35 })
        .from(
          '.tl-lane',
          { y: 10, autoAlpha: 0, duration: 0.3, stagger: 0.06 },
          '-=0.15'
        );
    });
    return () => mm.revert();
  }, { scope: resultRef, dependencies: [result] });

  useEffect(() => () => {
    controllerRef.current?.abort();
  }, []);

  const handleReview = async (e) => {
    e.preventDefault();
    if (!desc.trim() || loading || !activeRepo) return;
    setLoading(true);
    setError('');
    setCancelled(false);
    setResult(null);

    const gen = ++requestGenRef.current;
    repoAtRequestRef.current = activeRepo;
    const controller = new AbortController();
    controllerRef.current = controller;
    const timeoutId = setTimeout(() => {
      timedOutRef.current = true;
      controller.abort();
    }, REVIEW_TIMEOUT_MS);

    try {
      const data = await requestReview(desc.trim(), activeRepo, controller.signal);
      // Drop the response if this request is stale or the repo changed mid-flight.
      if (gen !== requestGenRef.current || repoAtRequestRef.current !== latestRepoRef.current) {
        return;
      }
      setResult(data);
    } catch (err) {
      if (gen !== requestGenRef.current) return;
      if (isAbortError(err)) {
        if (timedOutRef.current) setError('Review request timed out.');
        else setCancelled(true);
        return;
      }
      setError(err.message || 'Review request failed.');
    } finally {
      clearTimeout(timeoutId);
      timedOutRef.current = false;
      if (gen === requestGenRef.current) {
        controllerRef.current = null;
        setLoading(false);
        requestAnimationFrame(() => {
          const scroller = areaRef.current;
          if (!scroller || typeof scroller.scrollTo !== 'function') return;
          scroller.scrollTo({ top: scroller.scrollHeight, behavior: scrollBehavior() });
        });
      }
    }
  };

  const cancelReview = () => {
    if (!loading) return;
    requestGenRef.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setLoading(false);
    setCancelled(true);
  };

  const applyExample = (text) => {
    setDesc(text);
    textareaRef.current?.focus();
  };

  const approved = result?.verdict === 'APPROVED';

  return (
    <div className="view-pane">
      <header className="view-head">
        <div className="view-head-inner wide">
          <h1 className="view-title">Council review</h1>
          <p className="view-sub">
            Three agents read the change, revise after seeing each other, then issue one verdict
            against <strong>{activeRepo || 'no repository'}</strong>.
          </p>
        </div>
      </header>

      <div className="review-area" ref={areaRef} aria-busy={loading}>
        <form className="review-form" onSubmit={handleReview}>
          <div className="review-form-inner">
            <div className="field">
              <label htmlFor="change-desc">Change description or diff summary</label>
              <textarea
                id="change-desc"
                ref={textareaRef}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="e.g. Adding GitHub URL cloning with subprocess in the ingestion layer."
                disabled={loading || !activeRepo}
              />
            </div>
            <div className="review-form-footer">
              <span className="review-meta">Target: {activeRepo || 'none selected'}</span>
              {loading && (
                <button
                  type="button"
                  className="btn-ghost btn-cancel"
                  onClick={cancelReview}
                >
                  <X size={13} weight="bold" aria-hidden="true" />
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || !desc.trim() || !activeRepo}
              >
                <Play size={12} weight="fill" aria-hidden="true" />
                {loading ? 'Evaluating' : 'Run review'}
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="inline-msg err" role="alert">
            <WarningCircle size={14} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {cancelled && !loading && !result && !error && (
          <div className="inline-msg" role="status">
            <span>Review cancelled.</span>
          </div>
        )}

        {loading && (
          <div
            className="agents-bento skeleton-bento"
            role="status"
            aria-live="polite"
            aria-label="Review in progress"
          >
            <span className="sr-only">
              Security, Performance and Architecture agents are reviewing this change…
            </span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="skel-card">
                <div className="skel-line" style={{ width: '30%' }} />
                <div className="skel-line" />
                <div className="skel-line short" />
              </div>
            ))}
          </div>
        )}

        {!loading && !result && !error && !cancelled && (
          <div className="review-empty">
            <div className="review-empty-main">
              <h2 className="empty-title">What the council checks</h2>
              <p className="empty-sub">
                Each agent reads the change against the indexed repo. Round two revises the first
                opinion after seeing the others.
              </p>

              <div className="role-list">
                {Object.entries(ROLE_META).map(([name, { Icon, desc: roleDesc }]) => (
                  <div key={name} className="role-row">
                    <span className={`role-icon ${name.toLowerCase()}`} aria-hidden="true">
                      <Icon size={16} weight="bold" />
                    </span>
                    <div>
                      <div className="role-name">{name} agent</div>
                      <p className="role-copy">{roleDesc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="prompt-block">
                <p className="prompt-label">Try an example</p>
                <ul className="prompt-list">
                  {EXAMPLES.map((ex) => (
                    <li key={ex}>
                      <button type="button" className="prompt-chip" onClick={() => applyExample(ex)}>
                        <span>{ex}</span>
                        <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

          </div>
        )}

        {result && (
          <div ref={resultRef}>
            <div
              className={`verdict-banner ${approved ? 'approved' : 'needs-changes'}`}
              role="status"
              aria-live="polite"
            >
              <div className="verdict-tag">Council verdict</div>
              <div className={`verdict-title ${approved ? 'approved' : 'needs-changes'}`}>
                {result.verdict}
              </div>
              {result.summary && <p className="verdict-summary">{result.summary}</p>}
              <p className="verdict-meta">
                <span>{result.agents?.length ?? 0} agents</span>
                <span aria-hidden="true">·</span>
                <span>2 rounds</span>
                <span aria-hidden="true">·</span>
                <span className="verdict-repo">{activeRepo}</span>
              </p>
            </div>

            <ReviewTimeline result={result} />
          </div>
        )}
      </div>
    </div>
  );
}
