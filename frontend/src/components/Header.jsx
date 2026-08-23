import { ChatCircleText, Scales, List } from '@phosphor-icons/react';
import { TabList, Tab } from '@astryxdesign/core/TabList';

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

      <div className="topbar-meta" title={`Active Repository: ${activeRepo || 'None'}`}>
        repo: {activeRepo || 'none'}
      </div>
    </header>
  );
}
