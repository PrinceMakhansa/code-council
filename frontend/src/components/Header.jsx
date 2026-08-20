import { ChatCircleText, Scales, List } from '@phosphor-icons/react';

const TABS = [
  { id: 'chat', label: 'Q&A Chat', Icon: ChatCircleText },
  { id: 'review', label: 'Council Review', Icon: Scales },
];

export default function Header({ activeTab, setActiveTab, activeRepo, onMenu }) {
  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Toggle navigation">
        <List size={15} weight="bold" />
      </button>

      <nav className="tab-switcher" aria-label="Workspace view">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`tab-btn${activeTab === id ? ' active' : ''}`}
            onClick={() => setActiveTab(id)}
            aria-current={activeTab === id ? 'page' : undefined}
          >
            <Icon size={14} weight={activeTab === id ? 'bold' : 'regular'} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="topbar-meta" title={`Active Repository: ${activeRepo || 'None'}`}>
        repo: {activeRepo || 'none'}
      </div>
    </header>
  );
}
