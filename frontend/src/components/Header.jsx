import { useRef } from 'react';
import { ChatCircleText, Scales, List } from '@phosphor-icons/react';
import { gsap, useGSAP, Flip } from '../lib/gsapSetup';

const TABS = [
  { id: 'chat', label: 'Code Q&A', Icon: ChatCircleText },
  { id: 'review', label: 'Council Review', Icon: Scales },
];

export default function Header({ activeTab, setActiveTab, activeRepo, onMenu }) {
  const switcherRef = useRef(null);
  const indicatorRef = useRef(null);

  useGSAP((context, contextSafe) => {
    const switcher = switcherRef.current;
    const indicator = indicatorRef.current;
    const active = switcher?.querySelector('.tab-btn.active');
    if (!switcher || !indicator || !active) return;

    const pad = 3;
    const apply = (animate) => {
      const s = switcher.getBoundingClientRect();
      const a = active.getBoundingClientRect();
      const next = {
        x: a.left - s.left - pad,
        width: a.width,
        height: a.height,
      };
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!animate || reduce || !indicator.dataset.ready) {
        gsap.set(indicator, next);
        indicator.dataset.ready = '1';
        return;
      }
      const state = Flip.getState(indicator);
      gsap.set(indicator, next);
      Flip.from(state, { duration: 0.42, ease: 'power3.out' });
    };

    apply(true);

    const onResize = contextSafe(() => apply(false));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, { dependencies: [activeTab], scope: switcherRef });

  return (
    <header className="topbar">
      <button type="button" className="menu-btn" onClick={onMenu} aria-label="Open navigation">
        <List size={16} weight="regular" />
      </button>

      <nav className="tab-switcher" ref={switcherRef} aria-label="Workspace modes">
        <span ref={indicatorRef} className="tab-indicator" aria-hidden="true" />
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`tab-btn${activeTab === id ? ' active' : ''}`}
            onClick={() => setActiveTab(id)}
            aria-current={activeTab === id ? 'page' : undefined}
          >
            <Icon size={15} weight="regular" />
            <span className="label">{label}</span>
          </button>
        ))}
      </nav>

      <div className="topbar-meta" title={activeRepo}>
        {activeRepo || 'No repository'}
      </div>
    </header>
  );
}
