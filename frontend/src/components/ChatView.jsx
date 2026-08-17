import { useState, useRef, useEffect } from 'react';
import { FileCode, PaperPlaneTilt } from '@phosphor-icons/react';
import { askQuestion } from '../services/api';
import { gsap, useGSAP } from '../lib/gsapSetup';
import { useSpotlight } from '../hooks/useSpotlight';
import MagneticButton from './MagneticButton';

const STARTERS = [
  'How does AST chunking work in this repo?',
  'What are the main API endpoints?',
  'How is ChromaDB used for retrieval?',
  'Summarise the architecture of this codebase.',
];

export default function ChatView({ activeRepo }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const areaRef = useRef(null);
  const emptyRef = useRef(null);
  const promptRef = useRef(null);

  useSpotlight(promptRef, [activeRepo, messages.length]);

  useEffect(() => {
    const scroller = areaRef.current;
    if (!scroller) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.to(scroller, {
      duration: reduce ? 0 : 0.45,
      scrollTo: { y: 'max' },
      ease: 'power2.out',
    });
  }, [messages, loading]);

  useGSAP(() => {
    if (messages.length > 0) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.empty-copy', { y: 14, autoAlpha: 0, duration: 0.48 })
        .from('.empty-visual', { y: 18, autoAlpha: 0, duration: 0.55 }, '<0.1')
        .from('.prompt-card', { y: 12, autoAlpha: 0, duration: 0.38, stagger: 0.06 }, '-=0.22');
    });
    return () => mm.revert();
  }, { scope: emptyRef, dependencies: [messages.length, activeRepo] });

  useGSAP(() => {
    if (messages.length === 0 && !loading) return;
    const rows = areaRef.current?.querySelectorAll('.msg-row');
    const last = rows?.[rows.length - 1];
    if (!last) return;
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from(last, { y: 12, autoAlpha: 0, duration: 0.4, ease: 'power3.out' });
    });
    return () => mm.revert();
  }, { scope: areaRef, dependencies: [messages.length, loading] });

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q || loading) return;
    setInput('');
    setMessages((p) => [...p, { role: 'user', content: q }]);
    setLoading(true);
    try {
      const data = await askQuestion(q, activeRepo);
      setMessages((p) => [...p, { role: 'assistant', content: data.answer, citations: data.citations || [] }]);
    } catch (err) {
      setMessages((p) => [...p, { role: 'assistant', content: err.message || 'Request failed.', isError: true }]);
    } finally {
      setLoading(false);
    }
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="view-pane">
      <div className="chat-area" ref={areaRef} aria-live="polite">
        {messages.length === 0 ? (
          <div className="empty-state" ref={emptyRef}>
            <div className="empty-copy">
              <h1 className="empty-title">
                {activeRepo ? `Ask about ${activeRepo}` : 'No repository connected'}
              </h1>
              <p className="empty-sub">
                {activeRepo
                  ? 'Answers come from indexed files, cited by path and line.'
                  : 'Add a repository in the sidebar to start.'}
              </p>
              {activeRepo && (
                <div className="prompt-grid" ref={promptRef}>
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="prompt-card"
                      data-spotlight
                      onClick={() => send(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <figure className="empty-visual">
              <img
                src="/empty-ask.png"
                alt="Overhead view of a meeting table with three notebooks and a closed laptop"
              />
            </figure>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={`${msg.role}-${i}`} className={`msg-row ${msg.role}`}>
              <div className="msg-label">
                {msg.role === 'user' ? 'You' : 'Assistant'}
              </div>
              <div className={`msg-bubble ${msg.role}${msg.isError ? ' error' : ''}`}>
                {msg.content}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="citations-block">
                    <div className="citations-label">Sources</div>
                    <div className="citation-list">
                      {msg.citations.map((c, ci) => (
                        <span key={`${c.file}-${ci}`} className="citation-pill">
                          <FileCode size={12} weight="regular" />
                          {c.file}:{c.line_start}-{c.line_end}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="msg-row assistant">
            <div className="msg-label">Assistant</div>
            <div className="msg-skeleton" aria-label="Waiting for answer">
              <div className="skel-line" />
              <div className="skel-line" />
              <div className="skel-line short" />
            </div>
          </div>
        )}
      </div>

      <div className="input-bar-wrap">
        <form
          className="input-bar"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="input-bar-inner">
            <label className="sr-only" htmlFor="chat-input">Question</label>
            <textarea
              id="chat-input"
              className="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder={activeRepo ? `Ask about ${activeRepo}` : 'Connect a repository first'}
              rows={1}
              disabled={loading || !activeRepo}
            />
            <p className="input-hint">
              <kbd>Enter</kbd> to send, <kbd>Shift</kbd>+<kbd>Enter</kbd> for a new line
            </p>
          </div>
          <MagneticButton
            type="submit"
            className="btn-primary"
            disabled={loading || !input.trim() || !activeRepo}
          >
            Send
            <span className="btn-icon">
              <PaperPlaneTilt size={13} weight="regular" />
            </span>
          </MagneticButton>
        </form>
      </div>
    </div>
  );
}
