import React, { useState, useRef, useEffect } from 'react';
import { askQuestion } from '../services/api';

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
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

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
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Messages */}
      <div className="chat-area">
        {messages.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">&lt;/&gt;</div>
            <div className="empty-title">
              {activeRepo ? `Ask about ${activeRepo}` : 'No repository connected'}
            </div>
            <div className="empty-sub">
              {activeRepo
                ? 'Ask anything about functions, architecture, dependencies, or security logic.'
                : 'Add a repository from the sidebar to get started.'}
            </div>
            {activeRepo && (
              <div className="prompt-grid">
                {STARTERS.map((s, i) => (
                  <button key={i} className="prompt-card" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`msg-row ${msg.role}`}>
              <div className="msg-label">
                {msg.role === 'user' ? 'YOU' : 'ASSISTANT'}
              </div>
              <div className={`msg-bubble ${msg.role} ${msg.isError ? 'error' : ''}`}>
                {msg.content}
                {msg.citations && msg.citations.length > 0 && (
                  <div className="citations-block">
                    <div className="citations-label">SOURCES</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {msg.citations.map((c, ci) => (
                        <span key={ci} className="citation-pill">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                          </svg>
                          {c.file}:{c.line_start}–{c.line_end}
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
            <div className="msg-label">ASSISTANT</div>
            <div className="typing-row">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="input-bar-wrap">
        <div className="input-bar">
          <textarea
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKey}
            placeholder={activeRepo ? `Ask about ${activeRepo}…` : 'Connect a repository first…'}
            rows={1}
            disabled={loading || !activeRepo}
          />
          <button
            className="btn-primary"
            onClick={() => send()}
            disabled={loading || !input.trim() || !activeRepo}
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
