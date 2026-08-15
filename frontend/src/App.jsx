import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import ChatView from './components/ChatView';
import ReviewView from './components/ReviewView';
import { checkHealth } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('chat');
  const [repos, setRepos] = useState(['code-council']);
  const [activeRepo, setActiveRepo] = useState('code-council');
  const [isHealthy, setIsHealthy] = useState(false);

  const [theme, setTheme] = useState(() => localStorage.getItem('cc_theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('cc_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  useEffect(() => {
    const check = async () => setIsHealthy(await checkHealth());
    check();
    const id = setInterval(check, 10000);
    return () => clearInterval(id);
  }, []);

  const handleSelectRepo = (id) => {
    setActiveRepo(id);
    setRepos((prev) => prev.includes(id) ? prev : [...prev, id]);
  };

  return (
    <div className="app-shell">
      <Sidebar
        repos={repos}
        activeRepo={activeRepo}
        onSelectRepo={handleSelectRepo}
        isHealthy={isHealthy}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <div className="main-area">
        <Header activeTab={activeTab} setActiveTab={setActiveTab} />
        {activeTab === 'chat'
          ? <ChatView activeRepo={activeRepo} />
          : <ReviewView activeRepo={activeRepo} />
        }
      </div>
    </div>
  );
}