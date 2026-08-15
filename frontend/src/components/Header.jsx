import React from 'react';

export default function Header({ activeTab, setActiveTab }) {
  return (
    <div className="topbar">
      <div className="tab-switcher">
        <button
          className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          Code Q&A
        </button>
        <button
          className={`tab-btn ${activeTab === 'review' ? 'active' : ''}`}
          onClick={() => setActiveTab('review')}
        >
          Council Review
        </button>
      </div>

      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-3)' }}>
        CodeCouncil
      </div>
    </div>
  );
}
