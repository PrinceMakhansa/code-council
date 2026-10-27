import { useState, useRef, useEffect } from 'react';
import {
  FileCode,
  PaperPlaneRight,
  WarningCircle,
  Check,
  Copy,
  X,
  ArrowUpRight,
} from '@phosphor-icons/react';
import { askQuestion } from '../services/api';
import Markdown from './Markdown';
import { useGSAP } from '../lib/gsapSetup';

const SUGGESTIONS = [
  'Where is the retrieval pipeline implemented?',
  'How are functions and classes chunked?',
  'Which files call the Gemini API?',
];

function isAbortError(err) {
  return err?.name === 'AbortError';
}

function scrollBehavior() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

export default function ChatView({ activeRepo }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [copyFailedIndex, setCopyFailedIndex] = useState(null);
  const areaRef = useRef(null);
  const inputRef = useRef(null);
  const copyResetTimerRef = useRef(null);
  const controllerRef = useRef(null);
  const requestGenRef = useRef(0);
  const repoAtRequestRef = useRef(null);
  const latestRepoRef = useRef(activeRepo);
  latestRepoRef.current = activeRepo;

  const scrollToBottom = () => {
    const scroller = areaRef.current;
    if (!scroller || typeof scroller.scrollTo !== 'function') return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: scrollBehavior() });
  };

  useGSAP(() => {
    scrollToBottom();
  }, { scope: areaRef, dependencies: [messages.length, loading] });

  useEffect(() => () => {
    controllerRef.current?.abort();
    if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
  }, []);

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q || loading || !activeRepo) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = '';
    setMessages((p) => [...p, { role: 'user', content: q }]);
    setLoading(true);

    const gen = ++requestGenRef.current;
    repoAtRequestRef.current = activeRepo;
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const data = await askQuestion(q, activeRepo, controller.signal);
      // Drop the response if this request is stale or the repo changed mid-flight.
      if (
        gen !== requestGenRef.current ||
        repoAtRequestRef.current !== latestRepoRef.current ||
        controller.signal.aborted
      ) {
        return;
      }
      setMessages((p) => [
        ...p,
        {
          role: 'assistant',
          content: data.answer,
          citations: data.citations || [],
        },
      ]);
    } catch (err) {
      if (gen !== requestGenRef.current || isAbortError(err)) return;
      setMessages((p) => [
        ...p,
        {
          role: 'assistant',
          content: err.message || 'Failed to retrieve answer from backend.',
          isError: true,
        },
      ]);
    } finally {
      if (gen === requestGenRef.current) {
        controllerRef.current = null;
        setLoading(false);
      }
    }
  };

  const cancelRequest = () => {
    if (!loading) return;
    requestGenRef.current++;
    controllerRef.current?.abort();
    controllerRef.current = null;
    setLoading(false);
    setMessages((p) => [
      ...p,
      { role: 'assistant', content: 'Cancelled.', isCancelled: true },
    ]);
  };

  const resetCopyFeedback = () => {
    if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    copyResetTimerRef.current = setTimeout(() => {
      setCopiedIndex(null);
      setCopyFailedIndex(null);
    }, 1500);
  };

  const handleCopy = async (content, index) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      setCopyFailedIndex(null);
    } catch {
      setCopiedIndex(null);
      setCopyFailedIndex(index);
    }
    resetCopyFeedback();
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="view-pane">
      <header className="view-head">
        <div className="view-head-inner">
          <h1 className="view-title">{activeRepo ? `Ask ${activeRepo}` : 'Ask a codebase'}</h1>
          <p className="view-sub">
            {activeRepo
              ? 'Natural-language answers, cited down to the file and line range they came from.'
              : 'Select or index a repository in the sidebar to start asking questions.'}
          </p>
        </div>
      </header>

      <div className="chat-area" ref={areaRef} aria-live="polite" aria-busy={loading}>
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="empty-copy">
              <h2 className="empty-title">Start with a question</h2>
              <p className="empty-sub">
                {activeRepo
                  ? 'Ask about architecture, a data flow, or one function. Every answer returns the chunks it used.'
                  : 'Index a repository to unlock questions about its structure and implementation.'}
              </p>

              {activeRepo && (
                <ul className="prompt-list">
                  {SUGGESTIONS.map((q) => (
                    <li key={q}>
                      <button type="button" className="prompt-chip" onClick={() => send(q)}>
                        <span>{q}</span>
                        <ArrowUpRight size={13} weight="bold" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={`${msg.role}-${i}`} className={`msg-row ${msg.role}`}>
              <div className="msg-label">
                {msg.role === 'user' ? 'You' : 'CodeCouncil'}
              </div>
              <div className={`msg-bubble ${msg.role}${msg.isError ? ' error' : ''}`}>
                {msg.isError && (
                  <WarningCircle size={14} className="msg-error-icon" aria-hidden="true" />
                )}
                {msg.role === 'assistant' && !msg.isError && !msg.isCancelled ? (
                  <Markdown>{msg.content}</Markdown>
                ) : (
                  msg.content
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="citations-block">
                    <div className="citations-label">Sources cited</div>
                    <div className="citation-list">
                      {msg.citations.map((c, ci) => (
                        <span
                          key={`${c.file}-${ci}`}
                          className="citation-pill"
                          title={`${c.file}:${c.line_start}-${c.line_end}`}
                        >
                          <FileCode size={12} weight="bold" aria-hidden="true" />
                          {c.file}:{c.line_start}-{c.line_end}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {msg.role === 'assistant' && !msg.isError && !msg.isCancelled && (
                <button
                  type="button"
                  onClick={() => handleCopy(msg.content, i)}
                  className="msg-action"
                  title="Copy answer"
                >
                  {copiedIndex === i ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                  <span>
                    {copiedIndex === i ? 'Copied' : copyFailedIndex === i ? 'Copy failed' : 'Copy'}
                  </span>
                </button>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="msg-row assistant">
            <div className="msg-label">CodeCouncil</div>
            <div className="msg-skeleton" aria-label="Retrieving context and answering">
              <div className="skel-line" style={{ width: '40%' }} />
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
            <label className="sr-only" htmlFor="chat-input">Ask a question</label>
            <textarea
              id="chat-input"
              ref={inputRef}
              className="chat-input"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                const el = e.target;
                el.style.height = 'auto';
                el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
              }}
              onKeyDown={onKey}
              placeholder={activeRepo ? `Ask anything about ${activeRepo}...` : 'Select or ingest a repository first'}
              rows={1}
              disabled={loading || !activeRepo}
            />
            <p className="input-hint">
              <kbd>Enter</kbd> to submit, <kbd>Shift</kbd>+<kbd>Enter</kbd> for newline
            </p>
          </div>
          {loading && (
            <button type="button" className="btn-ghost btn-cancel" onClick={cancelRequest}>
              <X size={13} weight="bold" aria-hidden="true" />
              Cancel
            </button>
          )}
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || !input.trim() || !activeRepo}
          >
            <PaperPlaneRight size={13} weight="bold" aria-hidden="true" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
