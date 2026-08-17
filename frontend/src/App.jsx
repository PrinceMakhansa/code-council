import { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatView from './components/ChatView';
import ReviewView from './components/ReviewView';
import SkipLink from './components/SkipLink';
import NoiseOverlay from './components/NoiseOverlay';
import { checkHealth } from './services/api';
import { gsap, useGSAP } from './lib/gsapSetup';

function initialTheme() {
  try {
    const saved = localStorage.getItem('cc_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* ignore */
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [activeTab, setActiveTab] = useState('chat');
  const [repos, setRepos] = useState(['code-council']);
  const [activeRepo, setActiveRepo] = useState('code-council');
  const [isHealthy, setIsHealthy] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const shellRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cc_theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#121214' : '#f4f4f5');
  }, [theme]);

  useEffect(() => {
    const check = async () => setIsHealthy(await checkHealth());
    check();
    const id = setInterval(check, 10000);
    return () => clearInterval(id);
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.sidebar', { x: -24, autoAlpha: 0, duration: 0.55 })
        .from('.main-area', { autoAlpha: 0, duration: 0.45 }, '-=0.3');
    });
    return () => mm.revert();
  }, { scope: shellRef });

  const handleSelectRepo = (id) => {
    setActiveRepo(id);
    setRepos((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setNavOpen(false);
  };

  return (
    <div ref={shellRef} className={`app-shell${navOpen ? ' nav-open' : ''}`}>
      <SkipLink />
      <NoiseOverlay />
      <button
        type="button"
        className="nav-scrim"
        aria-label="Close navigation"
        onClick={() => setNavOpen(false)}
      />
      <Sidebar
        repos={repos}
        activeRepo={activeRepo}
        onSelectRepo={handleSelectRepo}
        isHealthy={isHealthy}
        theme={theme}
        onSetTheme={setTheme}
      />
      <div className="main-area" id="main-content" tabIndex={-1}>
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeRepo={activeRepo}
          onMenu={() => setNavOpen(true)}
        />
        {activeTab === 'chat'
          ? <ChatView activeRepo={activeRepo} />
          : <ReviewView activeRepo={activeRepo} />}
      </div>
    </div>
  );
}
