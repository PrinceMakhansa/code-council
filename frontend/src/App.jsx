import { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatView from './components/ChatView';
import ReviewView from './components/ReviewView';
import SkipLink from './components/SkipLink';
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
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#09090b' : '#fafafa');
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const healthy = await checkHealth();
      if (mounted) setIsHealthy(healthy);
    };
    check();
    const id = setInterval(check, 8000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.sidebar', { x: -16, autoAlpha: 0, duration: 0.35 })
        .from('.main-area', { autoAlpha: 0, duration: 0.3 }, '-=0.15');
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
          theme={theme}
          onSetTheme={setTheme}
        />
        {activeTab === 'chat'
          ? <ChatView activeRepo={activeRepo} />
          : <ReviewView activeRepo={activeRepo} />}
      </div>
    </div>
  );
}
