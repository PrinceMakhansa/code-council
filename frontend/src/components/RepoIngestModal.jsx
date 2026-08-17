import { useState } from 'react';
import { X, GithubLogo, FolderSimple } from '@phosphor-icons/react';
import { ingestRepository } from '../services/api';
import MagneticButton from './MagneticButton';

export default function RepoIngestModal({ isOpen, onClose, onRepoIngested }) {
  const [sourceType, setSourceType] = useState('github');
  const [inputPath, setInputPath] = useState('');
  const [customRepoId, setCustomRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim()) {
      setError('Provide a GitHub URL or directory path.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      let derivedRepoId = customRepoId.trim();
      if (!derivedRepoId) {
        const cleaned = inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '');
        const parts = cleaned.split('/');
        derivedRepoId = parts[parts.length - 1] || 'repo';
      }

      const res = await ingestRepository(inputPath.trim(), derivedRepoId);
      setSuccessMsg(`Indexed ${res.chunks || 0} chunks for ${res.repo_id}`);
      onRepoIngested(res.repo_id);
      setTimeout(() => {
        onClose();
        setSuccessMsg('');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to ingest repository.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-scrim" role="dialog" aria-modal="true" aria-labelledby="ingest-title">
      <div className="modal-panel">
        <div className="modal-panel-inner">
          <div className="modal-head">
            <div>
              <h3 id="ingest-title">Connect repository</h3>
              <p>Index code chunks into the vector store</p>
            </div>
            <button
              type="button"
              className="btn-ghost btn-icon-only"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={14} weight="regular" />
            </button>
          </div>

          <form className="modal-body" onSubmit={handleIngest}>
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
              <label htmlFor="modal-repo-path">
                {sourceType === 'github' ? 'Repository URL' : 'Folder path'}
              </label>
              <input
                id="modal-repo-path"
                type="text"
                value={inputPath}
                onChange={(e) => setInputPath(e.target.value)}
                placeholder={sourceType === 'github' ? 'https://github.com/pallets/flask' : 'D:/projects/my-repo'}
                disabled={loading}
              />
            </div>

            <div className="field">
              <label htmlFor="modal-repo-id">Identifier</label>
              <input
                id="modal-repo-id"
                type="text"
                value={customRepoId}
                onChange={(e) => setCustomRepoId(e.target.value)}
                placeholder="Optional, derived from the path"
                disabled={loading}
              />
            </div>

            {error && <div className="inline-msg err" role="alert">{error}</div>}
            {successMsg && <div className="inline-msg ok" role="status">{successMsg}</div>}

            <div className="modal-actions">
              <button type="button" className="btn-ghost" onClick={onClose} disabled={loading}>
                Cancel
              </button>
              <MagneticButton type="submit" className="btn-primary" disabled={loading}>
                {loading ? (sourceType === 'github' ? 'Cloning' : 'Indexing') : 'Index'}
                <span className="btn-icon">
                  {sourceType === 'github'
                    ? <GithubLogo size={13} weight="regular" />
                    : <FolderSimple size={13} weight="regular" />}
                </span>
              </MagneticButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
