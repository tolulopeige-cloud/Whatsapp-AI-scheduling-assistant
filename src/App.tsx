import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  MessageSquare,
  Calendar,
  History,
  Settings,
  LogOut,
  RefreshCcw,
  Sparkles,
  Server,
} from 'lucide-react';

import AuthScreen from './components/AuthScreen';
import Dashboard from './components/Dashboard';
import ChatInterface from './components/ChatInterface';
import SchedulerList from './components/SchedulerList';
import AuditLogs from './components/AuditLogs';
import ProviderSettings from './components/ProviderSettings';
import { DashboardStats, ScheduledMessage, AuditLog, ProviderConfig } from './types';

const DEFAULT_STATS: DashboardStats = {
  pending: 0,
  sent: 0,
  failed: 0,
  recurring: 0,
};

const DEFAULT_CONFIG: ProviderConfig = {
  activeProvider: 'playwright_simulation',
  whatsappBusiness: {
    phoneId: '1234567890',
    accessToken: '',
    templateName: 'hello_world',
  },
  playwrightSimulation: {
    browserType: 'chromium',
    headless: true,
    speed: 1,
  },
};

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(localStorage.getItem('auth_token'));
  const [userEmail, setUserEmail] = useState<string | null>(localStorage.getItem('user_email'));

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [loading, setLoading] = useState(false);

  // Core Data States
  const [stats, setStats] = useState<DashboardStats>(DEFAULT_STATS);
  const [messages, setMessages] = useState<ScheduledMessage[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [config, setConfig] = useState<ProviderConfig>(DEFAULT_CONFIG);

  // Handles authenticating sessions successfully
  const handleLoginSuccess = (token: string, email: string) => {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('user_email', email);
    setAuthToken(token);
    setUserEmail(email);
  };

  const handleLogout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_email');
    setAuthToken(null);
    setUserEmail(null);
    setActiveTab('dashboard');
  };

  // Orchestrated system refresh routine
  const refreshData = async () => {
    if (!authToken) return;
    setLoading(true);

    try {
      const headers = { Authorization: `Bearer ${authToken}` };

      // Fetch Stats
      const statsRes = await fetch('/api/stats', { headers });
      const statsData = await statsRes.json();

      // Fetch Messages
      const msgRes = await fetch('/api/messages', { headers });
      const msgData = await msgRes.json();

      // Fetch Logs
      const logsRes = await fetch('/api/logs', { headers });
      const logsData = await logsRes.json();

      // Fetch Config
      const configRes = await fetch('/api/config', { headers });
      const configData = await configRes.json();

      if (statsRes.ok) setStats(statsData);
      if (msgRes.ok) setMessages(msgData);
      if (logsRes.ok) setLogs(logsData);
      if (configRes.ok) setConfig(configData);
    } catch (e) {
      console.error('Error fetching dashboard telemetry:', e);
    } finally {
      setLoading(false);
    }
  };

  // Sync data on token load or tab changes
  useEffect(() => {
    if (authToken) {
      refreshData();

      // Start sub-polling on active scheduler tabs to observe live dispatcher outputs
      const timer = setInterval(() => {
        refreshData();
      }, 8000); // Poll every 8s

      return () => clearInterval(timer);
    }
  }, [authToken, activeTab]);

  if (!authToken) {
    return <AuthScreen onLoginSuccess={handleLoginSuccess} />;
  }

  const tabs = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'chat', name: 'AI Chat Scheduler', icon: MessageSquare },
    { id: 'scheduler', name: 'Schedules CRUD', icon: Calendar },
    { id: 'logs', name: 'Audit Logs', icon: History },
    { id: 'settings', name: 'Gateway & APIs', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex flex-col">
      
      {/* Master Platform Header */}
      <header className="bg-white border-b border-slate-100 shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center gap-4">
            
            {/* Title / Logo */}
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <span className="font-extrabold text-slate-900 text-base block tracking-tight">
                  WhatsApp Scheduler
                </span>
                <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider block">
                  AI Orchestrator
                </span>
              </div>
            </div>

            {/* Desktop Tabs Navigation */}
            <nav className="hidden md:flex space-x-1">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-slate-950 text-white shadow-md shadow-slate-900/10'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.name}
                  </button>
                );
              })}
            </nav>

            {/* User Profile Badge & Logout */}
            <div className="flex items-center gap-3">
              <div className="hidden lg:flex flex-col items-end text-xs">
                <span className="font-bold text-slate-700">{userEmail}</span>
                <span className="text-[10px] text-slate-400 font-medium inline-flex items-center gap-1">
                  <Server className="h-2.5 w-2.5" /> 
                  {config.activeProvider === 'playwright_simulation' ? 'Playwright Sandbox' : 'Official Graph API'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={refreshData}
                  disabled={loading}
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-all cursor-pointer disabled:opacity-50 shrink-0"
                  title="Force telemetry refresh"
                >
                  <RefreshCcw className={`h-4 w-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} />
                </button>
                <button
                  onClick={handleLogout}
                  className="p-2 border border-rose-100 text-rose-500 hover:bg-rose-50 hover:text-rose-600 rounded-lg transition-all cursor-pointer shrink-0 inline-flex items-center gap-1"
                  title="Sign out of system"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline text-xs font-bold">Sign Out</span>
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Mobile Navigation Rail */}
        <div className="md:hidden flex overflow-x-auto bg-slate-50/50 border-t border-slate-100 p-2 gap-1 justify-around">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`p-2.5 rounded-lg flex flex-col items-center gap-1 text-[9px] font-bold transition-all cursor-pointer ${
                  isActive ? 'bg-slate-900 text-white shadow' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                <span className="truncate">{tab.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Container Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'dashboard' && (
          <Dashboard
            stats={stats}
            logs={logs}
            activeProvider={config.activeProvider}
            onNavigateToTab={setActiveTab}
          />
        )}

        {activeTab === 'chat' && (
          <ChatInterface authToken={authToken} onScheduleCreated={refreshData} />
        )}

        {activeTab === 'scheduler' && (
          <SchedulerList messages={messages} authToken={authToken} onRefresh={refreshData} />
        )}

        {activeTab === 'logs' && <AuditLogs logs={logs} />}

        {activeTab === 'settings' && (
          <ProviderSettings config={config} authToken={authToken} onConfigSaved={refreshData} />
        )}
      </main>

      {/* Humble Footer */}
      <footer className="bg-white border-t border-slate-100 py-4 mt-12 text-center text-xs text-slate-400 font-medium">
        WhatsApp Scheduler © 2026. All operations securely compiled on Google Cloud Run.
      </footer>
    </div>
  );
}
