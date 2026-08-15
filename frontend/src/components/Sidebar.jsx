import React, { useState } from 'react';
import { ingestRepository } from '../services/api';

export default function Sidebar({ repos, activeRepo, onSelectRepo, isHealthy, theme, onToggleTheme }) {
  const [adding, setAdding] = useState(false);
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [repoId, setRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'ok' | 'err', msg }

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim()) return;
    setLoading(true);
    setFeedback(null);
    try {
      const derivedId = repoId.trim() ||
        inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '').split('/').pop() ||
        'repo';
      const res = await ingestRepository(inputPath.trim(), derivedId);
      setFeedback({ type: 'ok', msg: `Indexed ${res.chunks || 0} chunks` });
      onSelectRepo(res.repo_id);
      setTimeout(() => {
        setAdding(false);
        setInputPath('');
        setRepoId('');
        setFeedback(null);
      }, 1600);
    } catch (err) {
      setFeedback({ type: 'err', msg: err.message || 'Ingestion failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <div className="sidebar-mark">CC</div>
        <span className="sidebar-logo-text">CodeCouncil</span>
      </div>

      {/* Repo list */}
      <div className="sidebar-repos">
        <div className="sidebar-section-label" style={{ padding: '0 4px', marginBottom: 8 }}>
          REPOSITORIES
        </div>

        {repos.map((r) => (
          <button
            key={r}
            className={`repo-item ${r === activeRepo ? 'active' : ''}`}
            onClick={() => onSelectRepo(r)}
            style={{ width: '100%' }}
          >
            <span className={`repo-dot ${r === activeRepo ? 'active' : ''}`} />
            <span style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
            }}>
              {r}
            </span>
          </button>
        ))}

        {/* Add repo toggle */}
        {!adding && (
          <button className="add-repo-btn" onClick={() => setAdding(true)}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            <span style={{ fontSize: 12 }}>Add repository</span>
          </button>
        )}

        {/* Inline ingest form */}
        {adding && (
          <form className="add-repo-form" onSubmit={handleIngest}>
            {/* Source tabs */}
            <div className="add-repo-tabs">
              <button
                type="button"
                className={`add-repo-tab ${sourceType === 'github' ? 'active' : ''}`}
                onClick={() => setSourceType('github')}
              >
                GitHub URL
              </button>
              <button
                type="button"
                className={`add-repo-tab ${sourceType === 'local' ? 'active' : ''}`}
                onClick={() => setSourceType('local')}
              >
                Local Path
              </button>
            </div>

            <input
              type="text"
              value={inputPath}
              onChange={(e) => setInputPath(e.target.value)}
              placeholder={sourceType === 'github'
                ? 'https://github.com/owner/repo'
                : 'D:/projects/my-repo'}
              disabled={loading}
              autoFocus
            />
            <input
              type="text"
              value={repoId}
              onChange={(e) => setRepoId(e.target.value)}
              placeholder="ID (optional)"
              disabled={loading}
            />

            {feedback && (
              <div className="inline-msg" style={{
                color: feedback.type === 'err' ? 'var(--text)' : 'var(--text-2)',
                borderStyle: feedback.type === 'err' ? 'solid' : 'dashed',
              }}>
                {feedback.msg}
              </div>
            )}

            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || !inputPath.trim()}
                style={{ flex: 1, textAlign: 'center' }}
              >
                {loading ? (sourceType === 'github' ? 'Cloning…' : 'Indexing…') : 'Index'}
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => { setAdding(false); setFeedback(null); setInputPath(''); setRepoId(''); }}
                disabled={loading}
              >
                ✕
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Footer */}
      <div className="sidebar-footer">
        <div className="sidebar-footer-row">
          <div className="status-pill">
            <span className={`status-dot ${isHealthy ? 'on' : 'off'}`} />
            <span>{isHealthy ? 'API online' : 'API offline'}</span>
          </div>
          <button
            onClick={onToggleTheme}
            className="theme-toggle"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            style={{ width: 26, height: 26 }}
          >
            {theme === 'dark' ? (
              /* Sun */
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="5"/>
                <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
            ) : (
              /* Moon */
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            )}
          </button>
        </div>
      </div>
    </aside>
  );
}
