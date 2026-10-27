import { ChatCircleText, Scales, List, Sun, Moon } from '@phosphor-icons/react';

const TABS = [
  { id: 'chat', label: 'Q&A Chat', Icon: ChatCircleText },
  { id: 'review', label: 'Council Review', Icon: Scales },
];

export default function Header({
  activeTab,
  setActiveTab,
  activeRepo,
  onMenu,
  theme,
  onToggleTheme,
}) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Open navigation">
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

      <div className="topbar-right">
        <div className="topbar-meta" title={`Active repository: ${activeRepo || 'none'}`}>
          <span className="topbar-meta-label">repo</span>
          <span className="topbar-meta-name">{activeRepo || 'none'}</span>
        </div>
        <button
          type="button"
          className="theme-btn"
          onClick={onToggleTheme}
          aria-label={`Switch to ${nextTheme} theme`}
          title={`Switch to ${nextTheme} theme`}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
