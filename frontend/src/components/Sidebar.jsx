import { useState } from 'react';
import {
  Plus,
  X,
  GithubLogo,
  FolderSimple,
  Sun,
  Moon,
} from '@phosphor-icons/react';
import { ingestRepository } from '../services/api';
import MagneticButton from './MagneticButton';

export default function Sidebar({ repos, activeRepo, onSelectRepo, isHealthy, theme, onSetTheme }) {
  const [adding, setAdding] = useState(false);
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [repoId, setRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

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

  const closeForm = () => {
    setAdding(false);
    setFeedback(null);
    setInputPath('');
    setRepoId('');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-mark" aria-hidden="true">CC</div>
        <div>
          <span className="sidebar-logo-text">CodeCouncil</span>
          <span className="sidebar-logo-sub">Ask and review code</span>
        </div>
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
            <FolderSimple className="repo-icon" size={15} weight="regular" />
            <span className="repo-item-name">{r}</span>
          </button>
        ))}

        {!adding && (
          <button type="button" className="add-repo-btn" onClick={() => setAdding(true)}>
            <Plus size={14} weight="regular" />
            Add repository
          </button>
        )}

        {adding && (
          <form className="add-repo-form" onSubmit={handleIngest}>
            <div className="add-repo-form-inner">
              <div className="add-repo-tabs" role="tablist">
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
                  {sourceType === 'github' ? 'Repository URL' : 'Folder path'}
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
                <label htmlFor="repo-id">Identifier</label>
                <input
                  id="repo-id"
                  type="text"
                  value={repoId}
                  onChange={(e) => setRepoId(e.target.value)}
                  placeholder="Optional, derived from the path"
                  disabled={loading}
                />
              </div>

              {feedback && (
                <div className={`inline-msg ${feedback.type}`} role="status">
                  {feedback.msg}
                </div>
              )}

              <div className="form-actions">
                <MagneticButton
                  type="submit"
                  className="btn-primary btn-fill"
                  disabled={loading || !inputPath.trim()}
                >
                  {loading ? (sourceType === 'github' ? 'Cloning' : 'Indexing') : 'Index'}
                  <span className="btn-icon">
                    {sourceType === 'github'
                      ? <GithubLogo size={13} weight="regular" />
                      : <FolderSimple size={13} weight="regular" />}
                  </span>
                </MagneticButton>
                <button
                  type="button"
                  className="btn-ghost btn-icon-only"
                  onClick={closeForm}
                  disabled={loading}
                  aria-label="Cancel"
                >
                  <X size={14} weight="regular" />
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div className="sidebar-footer">
        <div className="status-pill">
          <span className={`status-dot${isHealthy ? ' on' : ''}`} aria-hidden="true" />
          <span>{isHealthy ? 'API online' : 'API offline'}</span>
        </div>
        <div className="theme-switch" role="group" aria-label="Color theme">
          <button
            type="button"
            className={`theme-opt${theme === 'light' ? ' active' : ''}`}
            onClick={() => onSetTheme('light')}
            aria-pressed={theme === 'light'}
          >
            <Sun size={13} weight="regular" />
            Light
          </button>
          <button
            type="button"
            className={`theme-opt${theme === 'dark' ? ' active' : ''}`}
            onClick={() => onSetTheme('dark')}
            aria-pressed={theme === 'dark'}
          >
            <Moon size={13} weight="regular" />
            Dark
          </button>
        </div>
      </div>
    </aside>
  );
}
