import React, { useState } from 'react';
import { requestReview } from '../services/api';

function normalizeAgent(agent) {
  if (agent.round1 || agent.round2) {
    return {
      role: agent.role,
      round1: agent.round1,
      round2: agent.round2 || agent.round1,
    };
  }

  return {
    role: agent.role,
    round1: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
    round2: {
      status: agent.status,
      risk_level: agent.risk_level || 'unknown',
      opinion: agent.opinion,
    },
  };
}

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
          {
            role: 'Security',
            round1: { status: 'flagged', risk_level: 'high', opinion: 'Missing path traversal check on external URL parameter passed to subprocess.' },
            round2: { status: 'flagged', risk_level: 'high', opinion: 'Keep URL validation close to ingestion before invoking subprocess.' },
          },
          {
            role: 'Performance',
            round1: { status: 'approved', risk_level: 'none', opinion: 'AST chunking runs in O(N) with minimal memory overhead.' },
            round2: { status: 'approved', risk_level: 'none', opinion: 'No performance blocker if repository size limits stay bounded.' },
          },
          {
            role: 'Architecture',
            round1: { status: 'approved', risk_level: 'low', opinion: 'Follows the plain Python retrieval contract with zero framework coupling.' },
            round2: { status: 'concerned', risk_level: 'medium', opinion: 'Keep cloning out of FastAPI handlers and inside the retrieval boundary.' },
          },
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
            {result.agents?.map((agent, i) => {
              const a = normalizeAgent(agent);
              return (
                <div key={i} className="agent-card">
                  <div className="agent-card-header">
                    <span className="agent-role">{a.role}</span>
                    <span className="agent-status">{a.round2?.status?.toUpperCase() || 'UNKNOWN'}</span>
                  </div>
                  <div className="agent-round-label">Round 1</div>
                  <p className="agent-opinion">{a.round1?.opinion || 'No initial opinion returned.'}</p>
                  <div className="agent-round-label">Round 2</div>
                  <p className="agent-opinion">{a.round2?.opinion || 'No revised opinion returned.'}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
