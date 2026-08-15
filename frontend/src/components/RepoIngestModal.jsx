import React, { useState } from 'react';
import { ingestRepository } from '../services/api';

export default function RepoIngestModal({ isOpen, onClose, onRepoIngested }) {
  const [sourceType, setSourceType] = useState('github'); // 'github' | 'local'
  const [inputPath, setInputPath] = useState('');
  const [customRepoId, setCustomRepoId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const handleIngest = async (e) => {
    e.preventDefault();
    if (!inputPath.trim()) {
      setError('Please provide a valid GitHub URL or directory path.');
      return;
    }

    setLoading(true);
    setError('');
    setSuccessMsg('');

    try {
      // Derive repoId if empty
      let derivedRepoId = customRepoId.trim();
      if (!derivedRepoId) {
        const cleaned = inputPath.trim().replace(/\/+$/, '').replace(/\.git$/, '');
        const parts = cleaned.split('/');
        derivedRepoId = parts[parts.length - 1] || 'repo';
      }

      const res = await ingestRepository(inputPath.trim(), derivedRepoId);
      setSuccessMsg(`Successfully ingested ${res.chunks || 0} code chunks for repository '${res.repo_id}'!`);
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

  const setExample = (type, path, id) => {
    setSourceType(type);
    setInputPath(path);
    setCustomRepoId(id);
    setError('');
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(9, 10, 15, 0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      padding: '20px',
    }}>
      <div style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-medium)',
        borderRadius: 'var(--radius-lg)',
        width: '100%',
        maxWidth: '520px',
        boxShadow: 'var(--shadow-lg)',
        overflow: 'hidden',
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '20px 24px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Connect Repository
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Index code chunks into ChromaDB vector store
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              color: 'var(--text-muted)',
              fontSize: '18px',
              padding: '4px',
              borderRadius: '4px',
            }}
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleIngest} style={{ padding: '24px' }}>
          {/* Source Type Selector */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            marginBottom: '20px',
            backgroundColor: 'var(--bg-primary)',
            padding: '4px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}>
            <button
              type="button"
              onClick={() => setSourceType('github')}
              style={{
                padding: '8px',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 500,
                color: sourceType === 'github' ? 'var(--text-primary)' : 'var(--text-muted)',
                backgroundColor: sourceType === 'github' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              GitHub URL
            </button>
            <button
              type="button"
              onClick={() => setSourceType('local')}
              style={{
                padding: '8px',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 500,
                color: sourceType === 'local' ? 'var(--text-primary)' : 'var(--text-muted)',
                backgroundColor: sourceType === 'local' ? 'var(--bg-elevated)' : 'transparent',
              }}
            >
              Local Directory Path
            </button>
          </div>

          {/* Path Input */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              {sourceType === 'github' ? 'GitHub Repository Link' : 'Local Folder Absolute Path'}
            </label>
            <input
              type="text"
              value={inputPath}
              onChange={(e) => setInputPath(e.target.value)}
              placeholder={sourceType === 'github' ? 'https://github.com/pallets/flask' : 'd:/projects/my-repo'}
              style={{ width: '100%' }}
              disabled={loading}
            />
          </div>

          {/* Repo ID Input (Optional) */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              Repository Identifier (Optional)
            </label>
            <input
              type="text"
              value={customRepoId}
              onChange={(e) => setCustomRepoId(e.target.value)}
              placeholder="e.g. flask-main or test-repo"
              style={{ width: '100%' }}
              disabled={loading}
            />
          </div>

          {/* Examples */}
          <div style={{ marginBottom: '20px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Quick presets: </span>
            <button
              type="button"
              onClick={() => setExample('github', 'https://github.com/pallets/flask', 'flask')}
              style={{ color: 'var(--accent-primary)', textDecoration: 'underline', marginRight: '8px', fontSize: '12px' }}
            >
              Flask (GitHub)
            </button>
            <button
              type="button"
              onClick={() => setExample('local', './', 'code-council')}
              style={{ color: 'var(--accent-primary)', textDecoration: 'underline', fontSize: '12px' }}
            >
              Current Workspace
            </button>
          </div>

          {/* Alerts */}
          {error && (
            <div style={{
              backgroundColor: 'var(--danger-subtle)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--danger)',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              marginBottom: '16px',
            }}>
              {error}
            </div>
          )}

          {successMsg && (
            <div style={{
              backgroundColor: 'var(--success-subtle)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              color: 'var(--success)',
              padding: '10px 14px',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              marginBottom: '16px',
            }}>
              {successMsg}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                padding: '9px 16px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                color: 'var(--text-secondary)',
                border: '1px solid var(--border-medium)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '9px 20px',
                borderRadius: 'var(--radius-sm)',
                fontSize: '13px',
                fontWeight: 500,
                backgroundColor: 'var(--accent-primary)',
                color: '#ffffff',
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (sourceType === 'github' ? 'Cloning & Indexing...' : 'Indexing AST Chunks...') : 'Connect & Index'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
