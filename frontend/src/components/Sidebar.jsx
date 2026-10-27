import { useEffect, useRef, useState } from 'react';
import {
  Plus,
  X,
  Folder,
  CheckCircle,
  WarningCircle,
} from '@phosphor-icons/react';
import { ingestRepository } from '../services/api';

function CouncilMark() {
  return (
    <svg
      className="sidebar-mark"
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
    >
      <rect x="0.5" y="0.5" width="25" height="25" rx="6.5" stroke="currentColor" strokeOpacity="0.28" />
      <circle cx="13" cy="8" r="2.2" fill="currentColor" />
      <circle cx="7.8" cy="17.2" r="2.2" fill="currentColor" fillOpacity="0.72" />
      <circle cx="18.2" cy="17.2" r="2.2" fill="currentColor" fillOpacity="0.72" />
      <path d="M11.6 9.9 9.2 15.2M14.4 9.9l2.4 5.3M9.9 17.2h6.2" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" />
    </svg>
  );
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 860px)').matches);
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 860px)');
    const onChange = (e) => setIsMobile(e.matches);
    mql.addEventListener('change', onChange);
    setIsMobile(mql.matches);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  return isMobile;
}

export default function Sidebar({
  repos,
  activeRepo,
  onSelectRepo,
  isHealthy,
  navOpen = true,
  onCloseNav,
  healthStatus,
}) {
  const [adding, setAdding] = useState(false);
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [repoId, setRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const isMobile = useIsMobile();
  const navClosed = isMobile && !navOpen;
  const successTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(successTimerRef.current), []);

  const health = healthStatus || (isHealthy ? 'online' : 'offline');

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim() || loading) return;
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    setLoading(true);
    setFeedback(null);

    try {
      const derivedId = repoId.trim() ||
        inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '').split('/').pop()?.split('\\').pop() ||
        'repository';
      const res = await ingestRepository(inputPath.trim(), derivedId);
      setFeedback({ type: 'ok', msg: `Indexed ${res.chunks || 0} chunks successfully.` });
      onSelectRepo(res.repo_id || derivedId);
      successTimerRef.current = setTimeout(() => {
        successTimerRef.current = null;
        setAdding(false);
        setInputPath('');
        setRepoId('');
        setFeedback(null);
      }, 1500);
    } catch (err) {
      setFeedback({ type: 'err', msg: err.message || 'Ingestion failed.' });
    } finally {
      setLoading(false);
    }
  };

  const closeForm = () => {
    if (successTimerRef.current) {
      clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
    setAdding(false);
    setFeedback(null);
    setInputPath('');
    setRepoId('');
  };

  return (
    <aside
      className="sidebar"
      id="workspace-navigation"
      tabIndex={-1}
      aria-label="Workspace navigation"
      aria-hidden={navClosed ? 'true' : undefined}
      inert={navClosed ? true : undefined}
    >
      <div className="sidebar-brand">
        <CouncilMark />
        <div>
          <span className="sidebar-logo-text">CodeCouncil</span>
          <span className="sidebar-logo-sub">AI codebase intelligence</span>
        </div>
        <button
          type="button"
          className="sidebar-close-btn btn-ghost btn-icon-only"
          onClick={onCloseNav}
          aria-label="Close navigation"
        >
          <X size={14} weight="bold" />
        </button>
      </div>

      <div className="sidebar-repos">
        <div className="sidebar-section-label">Repositories</div>

        {repos.map((r) => (
          <button
            key={r}
            type="button"
            className={`repo-item${r === activeRepo ? ' active' : ''}`}
            onClick={() => onSelectRepo(r)}
            aria-current={r === activeRepo ? 'true' : undefined}
          >
            <Folder className="repo-icon" size={14} weight={r === activeRepo ? 'fill' : 'regular'} />
            <span className="repo-item-name">{r}</span>
          </button>
        ))}

        {!adding && (
          <button type="button" className="add-repo-btn" onClick={() => setAdding(true)}>
            <Plus size={13} weight="bold" />
            Index repository
          </button>
        )}

        {adding && (
          <form className="add-repo-form" onSubmit={handleIngest}>
            <div className="add-repo-form-inner">
              <div className="add-repo-tabs" role="tablist" aria-label="Repository source">
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceType === 'github'}
                  className={`add-repo-tab${sourceType === 'github' ? ' active' : ''}`}
                  onClick={() => setSourceType('github')}
                >
                  GitHub URL
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={sourceType === 'local'}
                  className={`add-repo-tab${sourceType === 'local' ? ' active' : ''}`}
                  onClick={() => setSourceType('local')}
                >
                  Local path
                </button>
              </div>

              <div className="field">
                <label htmlFor="repo-path">
                  {sourceType === 'github' ? 'Git remote URL' : 'Local directory path'}
                </label>
                <input
                  id="repo-path"
                  type="text"
                  value={inputPath}
                  onChange={(e) => setInputPath(e.target.value)}
                  placeholder={sourceType === 'github'
                    ? 'https://github.com/owner/repo'
                    : 'D:/projects/my-repo'}
                  disabled={loading}
                  autoFocus
                />
              </div>

              <div className="field">
                <label htmlFor="repo-id">Repository identifier (optional)</label>
                <input
                  id="repo-id"
                  type="text"
                  value={repoId}
                  onChange={(e) => setRepoId(e.target.value)}
                  placeholder="Derived from the path"
                  disabled={loading}
                />
              </div>

              {feedback && (
                <div
                  className={`inline-msg ${feedback.type}`}
                  role={feedback.type === 'err' ? 'alert' : 'status'}
                >
                  {feedback.type === 'ok'
                    ? <CheckCircle size={13} aria-hidden="true" />
                    : <WarningCircle size={13} aria-hidden="true" />}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn-primary btn-fill"
                  disabled={loading || !inputPath.trim()}
                >
                  {loading ? (
                    <span role="status" aria-live="polite">
                      {sourceType === 'github' ? 'Cloning and indexing' : 'Indexing'}
                    </span>
                  ) : 'Ingest'}
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-icon-only"
                  onClick={closeForm}
                  disabled={loading}
                  aria-label="Cancel"
                >
                  <X size={13} weight="bold" />
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div className="sidebar-footer">
        <div className="status-pill" aria-busy={health === 'checking' ? 'true' : undefined}>
          <span className={`status-dot${health === 'online' ? ' on' : ''}`} aria-hidden="true" />
          <span>
            {health === 'checking'
              ? 'Checking backend…'
              : health === 'online'
                ? 'Backend connected'
                : 'Backend offline'}
          </span>
        </div>
      </div>
    </aside>
  );
}
