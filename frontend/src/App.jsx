import { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatView from './components/ChatView';
import ReviewView from './components/ReviewView';
import SkipLink from './components/SkipLink';
import { checkHealth } from './services/api';

const THEME_COLOR = { dark: '#0b1220', light: '#f8fafc' };
const HEALTH_POLL_MS = 8000;
const MOBILE_DRAWER_QUERY = '(max-width: 860px)';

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
  const [repos, setRepos] = useState(['itsdangerous', 'flask-e2e']);
  const [activeRepo, setActiveRepo] = useState('itsdangerous');
  const [healthStatus, setHealthStatus] = useState('checking');
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState(initialTheme);
  const wasNavOpenRef = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('cc_theme', theme);
    } catch {
      /* storage blocked */
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
  }, [theme]);

  useEffect(() => {
    let active = true;
    let timerId;
    const poll = async () => {
      const healthy = await checkHealth();
      if (!active) return;
      setHealthStatus(healthy ? 'online' : 'offline');
      timerId = setTimeout(poll, HEALTH_POLL_MS);
    };
    poll();
    return () => {
      active = false;
      clearTimeout(timerId);
    };
  }, []);

  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  useEffect(() => {
    if (navOpen && !wasNavOpenRef.current && window.matchMedia(MOBILE_DRAWER_QUERY).matches) {
      document.getElementById('workspace-navigation')?.focus();
    }
    if (!navOpen && wasNavOpenRef.current) {
      document.getElementById('nav-menu-button')?.focus();
    }
    wasNavOpenRef.current = navOpen;
  }, [navOpen]);

  const handleSelectRepo = (id) => {
    setActiveRepo(id);
    setRepos((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setNavOpen(false);
  };

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <div className={`app-shell${navOpen ? ' nav-open' : ''}`}>
      <SkipLink />
      <button
        type="button"
        className="nav-scrim"
        aria-label="Close navigation"
        tabIndex={navOpen ? 0 : -1}
        onClick={() => setNavOpen(false)}
      />
      <Sidebar
        repos={repos}
        activeRepo={activeRepo}
        onSelectRepo={handleSelectRepo}
        isHealthy={healthStatus === 'online'}
        healthStatus={healthStatus}
        navOpen={navOpen}
        onCloseNav={() => setNavOpen(false)}
      />
      <div className="main-area" id="main-content" tabIndex={-1}>
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeRepo={activeRepo}
          onMenu={() => setNavOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          navOpen={navOpen}
        />
        {activeTab === 'chat'
          ? <ChatView key={activeRepo} activeRepo={activeRepo} />
          : <ReviewView key={activeRepo} activeRepo={activeRepo} />}
      </div>
    </div>
  );
}


