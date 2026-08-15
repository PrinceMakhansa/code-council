import React, { useState } from 'react';
import { requestReview } from '../services/api';

export default function ReviewView({ activeRepo }) {
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleReview = async (e) => {
    e.preventDefault();
    if (!desc.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await requestReview(desc, activeRepo);
      setResult(data);
    } catch (err) {
      setError(err.message);
      // UI preview with mock data
      setResult({
        verdict: 'NEEDS CHANGES',
        summary: 'Security agent flagged an unvalidated external input reaching the file system.',
        agents: [
          { role: 'Security', status: 'flagged', opinion: 'Missing path traversal check on external URL parameter passed to subprocess.' },
          { role: 'Performance', status: 'approved', opinion: 'AST chunking runs in O(N) with minimal memory overhead.' },
          { role: 'Architecture', status: 'approved', opinion: 'Follows the plain Python retrieval contract with zero framework coupling.' },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="review-area">
      <div className="review-heading">Council Review</div>
      <div className="review-sub">
        Describe a proposed change. Security, Performance, and Architecture agents will each review it against <strong style={{ color: 'var(--text-2)' }}>{activeRepo || 'no repo connected'}</strong>.
      </div>

      <form className="review-form" onSubmit={handleReview}>
        <textarea
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="e.g. Adding GitHub URL cloning support using subprocess in the ingestion layer."
          disabled={loading}
        />
        <div className="review-form-footer">
          <span className="review-meta">{activeRepo || '—'}</span>
          <button
            type="submit"
            className="btn-primary"
            disabled={loading || !desc.trim() || !activeRepo}
          >
            {loading ? 'Reviewing…' : 'Run Review'}
          </button>
        </div>
      </form>

      {error && (
        <div className="inline-msg" style={{ marginBottom: 20, borderStyle: 'dashed' }}>
          Note: {error} — showing preview layout.
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Verdict */}
          <div className="verdict-banner">
            <div className="verdict-tag">FINAL VERDICT</div>
            <div className={`verdict-title ${result.verdict === 'APPROVED' ? 'approved' : 'needs-changes'}`}>
              {result.verdict}
            </div>
            <div className="verdict-summary">{result.summary}</div>
          </div>

          {/* Agent cards */}
          <div className="agents-grid">
            {result.agents?.map((a, i) => (
              <div key={i} className="agent-card">
                <div className="agent-card-header">
                  <span className="agent-role">{a.role}</span>
                  <span className="agent-status">{a.status.toUpperCase()}</span>
                </div>
                <p className="agent-opinion">{a.opinion}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
