import { useState, useRef } from 'react';
import { FileCode, PaperPlaneRight, WarningCircle, Check, Copy } from '@phosphor-icons/react';
import { askQuestion } from '../services/api';
import { useGSAP } from '../lib/gsapSetup';

export default function ChatView({ activeRepo }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const areaRef = useRef(null);
  const inputRef = useRef(null);

  useGSAP(() => {
    const scroller = areaRef.current;
    if (!scroller) return;
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'smooth' });
  }, { scope: areaRef, dependencies: [messages.length, loading] });

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q || loading || !activeRepo) return;
    setInput('');
    if (inputRef.current) inputRef.current.style.height = '';
    setMessages((p) => [...p, { role: 'user', content: q }]);
    setLoading(true);

    try {
      const data = await askQuestion(q, activeRepo);
      setMessages((p) => [
        ...p,
        {
          role: 'assistant',
          content: data.answer,
          citations: data.citations || [],
        },
      ]);
    } catch (err) {
      setMessages((p) => [
        ...p,
        {
          role: 'assistant',
          content: err.message || 'Failed to retrieve answer from backend.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (content, index) => {
    navigator.clipboard.writeText(content);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="view-pane">
      <div className="chat-area" ref={areaRef} aria-live="polite" aria-busy={loading}>
        {messages.length === 0 ? (
          <div className="empty-state">
            <h1 className="empty-title">
              {activeRepo ? `Ask ${activeRepo}` : 'No Repository Selected'}
            </h1>
            <p className="empty-sub">
              {activeRepo
                ? 'Ask natural language questions about architecture, functions, or data flows. Answers include exact file and line citations.'
                : 'Select or index a repository in the sidebar to start asking questions.'}
            </p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={`${msg.role}-${i}`} className={`msg-row ${msg.role}`}>
              <div className="msg-label">
                {msg.role === 'user' ? 'Question' : 'CodeCouncil'}
              </div>
              <div className={`msg-bubble ${msg.role}${msg.isError ? ' error' : ''}`}>
                {msg.isError && (
                  <WarningCircle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px' }} />
                )}
                {msg.content}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="citations-block">
                    <div className="citations-label">Sources Cited</div>
                    <div className="citation-list">
                      {msg.citations.map((c, ci) => (
                        <span key={`${c.file}-${ci}`} className="citation-pill" title={`${c.file}:${c.line_start}-${c.line_end}`}>
                          <FileCode size={12} weight="bold" />
                          {c.file}:{c.line_start}-{c.line_end}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {msg.role === 'assistant' && !msg.isError && (
                <button
                  type="button"
                  onClick={() => handleCopy(msg.content, i)}
                  className="btn-ghost"
                  style={{ alignSelf: 'flex-start', padding: '2px 6px', fontSize: '11px', marginTop: '2px' }}
                  title="Copy answer"
                >
                  {copiedIndex === i ? <Check size={12} /> : <Copy size={12} />}
                  <span style={{ marginLeft: '4px' }}>{copiedIndex === i ? 'Copied' : 'Copy'}</span>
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
            <label className="sr-only" htmlFor="chat-input">Ask Question</label>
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
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || !input.trim() || !activeRepo}
          >
            <PaperPlaneRight size={13} weight="bold" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
