import { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatView from './components/ChatView';
import ReviewView from './components/ReviewView';
import SkipLink from './components/SkipLink';
import { checkHealth } from './services/api';

const THEME_COLOR = { dark: '#0b1220', light: '#f8fafc' };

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

  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
        isHealthy={isHealthy}
      />
      <div className="main-area" id="main-content" tabIndex={-1}>
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          activeRepo={activeRepo}
          onMenu={() => setNavOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        {activeTab === 'chat'
          ? <ChatView activeRepo={activeRepo} />
          : <ReviewView activeRepo={activeRepo} />}
      </div>
    </div>
  );
}
