import { Sun, Moon, List } from '@phosphor-icons/react';

export default function Header({ activeTab, setActiveTab, activeRepo, onMenu, theme, onSetTheme }) {
  const TABS = [
    { id: 'chat', label: 'Ask' },
    { id: 'review', label: 'Review' },
  ];

  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Toggle navigation">
        <List size={15} weight="bold" />
      </button>

      <span className="wordmark">CodeCouncil</span>

      <span className="topbar-divider" aria-hidden="true" />

      <nav className="tab-switcher" aria-label="Workspace view">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab${activeTab === t.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(t.id)}
            aria-current={activeTab === t.id ? 'page' : undefined}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <div className="topbar-spacer" />

      <div className="topbar-meta" title={`Active repository: ${activeRepo || 'None'}`}>
        repo:&nbsp;<span className="repo-name">{activeRepo || 'none'}</span>
      </div>

      <div className="theme-toggle" role="group" aria-label="Color theme">
        <button
          type="button"
          className={`theme-opt${theme === 'light' ? ' is-active' : ''}`}
          onClick={() => onSetTheme('light')}
          aria-pressed={theme === 'light'}
          aria-label="Light theme"
        >
          <Sun size={12} weight="regular" />
        </button>
        <button
          type="button"
          className={`theme-opt${theme === 'dark' ? ' is-active' : ''}`}
          onClick={() => onSetTheme('dark')}
          aria-pressed={theme === 'dark'}
          aria-label="Dark theme"
        >
          <Moon size={12} weight="regular" />
        </button>
      </div>
    </header>
  );
}