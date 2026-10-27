import { ChatCircleText, Scales, List, Sun, Moon } from '@phosphor-icons/react';
import { TabList, Tab } from '@astryxdesign/core/TabList';

const TABS = [
  { id: 'chat', label: 'Q&A Chat', Icon: ChatCircleText },
  { id: 'review', label: 'Council Review', Icon: Scales },
];

export default function Header({
  activeTab,
  setActiveTab,
  activeRepo,
  onMenu,
  navOpen,
  theme,
  onToggleTheme,
}) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  return (
    <header className="topbar">
      <button
        type="button"
        className="menu-btn"
        id="nav-menu-button"
        onClick={onMenu}
        aria-label="Open navigation"
        aria-expanded={!!navOpen}
        aria-controls="workspace-navigation"
      >
        <List size={15} weight="bold" />
      </button>

      <TabList
        className="tab-switcher"
        aria-label="Workspace view"
        value={activeTab}
        onChange={setActiveTab}
      >
        {TABS.map(({ id, label, Icon }) => (
          <Tab
            key={id}
            value={id}
            label={label}
            icon={<Icon size={14} weight="regular" />}
            selectedIcon={<Icon size={14} weight="bold" />}
          />
        ))}
      </TabList>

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
