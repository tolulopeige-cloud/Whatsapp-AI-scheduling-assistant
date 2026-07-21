import React, { useState } from 'react';
import {
  Server,
  Zap,
  Lock,
  Eye,
  EyeOff,
  Code,
  Terminal,
  FileText,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { ProviderConfig } from '../types.js';

interface ProviderSettingsProps {
  config: ProviderConfig;
  authToken: string;
  onConfigSaved: () => void;
}

export default function ProviderSettings({
  config,
  authToken,
  onConfigSaved,
}: ProviderSettingsProps) {
  const [activeProvider, setActiveProvider] = useState(config.activeProvider);
  
  // WhatsApp Business Settings state
  const [phoneId, setPhoneId] = useState(config.whatsappBusiness.phoneId);
  const [accessToken, setAccessToken] = useState(config.whatsappBusiness.accessToken);
  const [templateName, setTemplateName] = useState(config.whatsappBusiness.templateName);
  const [showToken, setShowToken] = useState(false);

  // Playwright automation settings state
  const [browserType, setBrowserType] = useState(config.playwrightSimulation.browserType);
  const [headless, setHeadless] = useState(config.playwrightSimulation.headless);
  const [speed, setSpeed] = useState(config.playwrightSimulation.speed);

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // REST API Docs active endpoint state
  const [activeDocRoute, setActiveDocRoute] = useState('auth-login');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const payload: ProviderConfig = {
        activeProvider,
        whatsappBusiness: {
          phoneId: phoneId.trim(),
          accessToken: accessToken.trim(),
          templateName: templateName.trim(),
        },
        playwrightSimulation: {
          browserType,
          headless,
          speed: Number(speed),
        },
      };

      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Failed to update config settings.');
      }

      setSuccess(true);
      onConfigSaved();
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Operation failed.');
    } finally {
      setLoading(false);
    }
  };

  const apiDocs = [
    {
      id: 'auth-login',
      method: 'POST',
      path: '/api/auth/login',
      description: 'Exchange administrative credentials for a session Bearer token.',
      body: JSON.stringify({ email: 'admin@whatsapp.local', password: 'admin123' }, null, 2),
      curl: `curl -X POST http://localhost:3000/api/auth/login \\\n  -H "Content-Type: application/json" \\\n  -d '{"email": "admin@whatsapp.local", "password": "admin123"}'`,
      response: JSON.stringify({ token: 'e0f49ba87631bcde...', email: 'admin@whatsapp.local' }, null, 2),
    },
    {
      id: 'msg-list',
      method: 'GET',
      path: '/api/messages',
      description: 'Fetch the sorted schedule queue containing pending, sent, and failed items.',
      body: null,
      curl: `curl -H "Authorization: Bearer <your_token>" \\\n  http://localhost:3000/api/messages`,
      response: JSON.stringify([
        {
          id: 'b62ca709...',
          recipient: '+15551234567',
          message: 'Hello!',
          sendTime: '2026-07-22T09:00:00.000Z',
          recurrence: 'daily',
          status: 'pending',
          retryCount: 0,
          createdAt: '2026-07-21T12:00:00.000Z',
        }
      ], null, 2),
    },
    {
      id: 'msg-create',
      method: 'POST',
      path: '/api/messages',
      description: 'Manually insert a specific scheduled message task.',
      body: JSON.stringify({
        recipient: '+15551234567',
        message: 'Manual push message',
        sendTime: '2026-07-22T09:00:00.000Z',
        recurrence: 'none'
      }, null, 2),
      curl: `curl -X POST http://localhost:3000/api/messages \\\n  -H "Authorization: Bearer <your_token>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"recipient": "+15551234567", "message": "Manual push message", "sendTime": "2026-07-22T09:00:00.000Z", "recurrence": "none"}'`,
      response: JSON.stringify({
        id: '92cd91fa...',
        recipient: '+15551234567',
        message: 'Manual push message',
        sendTime: '2026-07-22T09:00:00.000Z',
        recurrence: 'none',
        status: 'pending',
        retryCount: 0,
      }, null, 2),
    },
    {
      id: 'nlp-parse',
      method: 'POST',
      path: '/api/parse',
      description: 'Leverage Gemini 3.5 Flash server-side parser to extract structured inputs from natural speech.',
      body: JSON.stringify({ text: 'Send hi to +15559876543 daily tomorrow morning' }, null, 2),
      curl: `curl -X POST http://localhost:3000/api/parse \\\n  -H "Authorization: Bearer <your_token>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"text": "Send hi to +15559876543 daily tomorrow morning"}'`,
      response: JSON.stringify({
        recipient: '+15559876543',
        message: 'hi',
        sendTime: '2026-07-22T08:00:00.000Z',
        recurrence: 'daily',
        explanation: "I have scheduled your message to +15559876543 daily tomorrow at 8:00 AM."
      }, null, 2),
    },
  ];

  const currentDoc = apiDocs.find((doc) => doc.id === activeDocRoute) || apiDocs[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 animate-fade-in text-slate-800">
      
      {/* Configuration Form */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">Gateway Provider Settings</h3>
          <p className="text-xs text-slate-400">Configure credentials for official API sending or local Playwright drivers</p>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {success && (
            <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-xl flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
              <span className="text-sm text-emerald-800 font-medium">Gateway configurations updated successfully.</span>
            </div>
          )}
          {error && (
            <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-r-xl flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
              <span className="text-sm text-rose-800 font-medium">{error}</span>
            </div>
          )}

          {/* Toggle Gateway Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Active Gateway Provider
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveProvider('playwright_simulation')}
                className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                  activeProvider === 'playwright_simulation'
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Terminal className={`h-5 w-5 ${activeProvider === 'playwright_simulation' ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div className="mt-4">
                  <span className="block font-bold text-sm">Playwright Sandbox</span>
                  <span className="block text-[10px] text-slate-400 mt-1 leading-relaxed">
                    Local browser driver simulation. Best for sandboxed dev testing.
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveProvider('whatsapp_business')}
                className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                  activeProvider === 'whatsapp_business'
                    ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <Server className={`h-5 w-5 ${activeProvider === 'whatsapp_business' ? 'text-emerald-600' : 'text-slate-400'}`} />
                <div className="mt-4">
                  <span className="block font-bold text-sm">Official Graph API</span>
                  <span className="block text-[10px] text-slate-400 mt-1 leading-relaxed">
                    Official WhatsApp Business Cloud platform. Requires developer token.
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Context-specific Fields */}
          {activeProvider === 'whatsapp_business' ? (
            <div className="space-y-4 border-t border-slate-100 pt-5 animate-fade-in">
              <h4 className="text-xs font-extrabold text-emerald-800 uppercase tracking-widest">
                Graph API Credentials
              </h4>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp Phone Number ID</label>
                <input
                  type="text"
                  value={phoneId}
                  onChange={(e) => setPhoneId(e.target.value)}
                  placeholder="e.g. 104875320573982"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">System Access Token (Bearer)</label>
                <div className="relative">
                  <input
                    type={showToken ? 'text' : 'password'}
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder="Enter Meta System User Token..."
                    className="w-full pl-3 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pre-registered Template Name</label>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. hello_world"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4 border-t border-slate-100 pt-5 animate-fade-in">
              <h4 className="text-xs font-extrabold text-emerald-800 uppercase tracking-widest">
                Local Playwright Sandbox Parameters
              </h4>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Target Engine Driver</label>
                <select
                  value={browserType}
                  onChange={(e) => setBrowserType(e.target.value as any)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none text-sm cursor-pointer"
                >
                  <option value="chromium">Chromium (Recommended)</option>
                  <option value="firefox">Mozilla Firefox</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <div className="space-y-0.5">
                  <span className="block text-xs font-bold text-slate-700">Run in Headless Context</span>
                  <span className="block text-[10px] text-slate-400">Do not spawn visible window frames during background threads</span>
                </div>
                <input
                  type="checkbox"
                  checked={headless}
                  onChange={(e) => setHeadless(e.target.checked)}
                  className="h-4 w-4 text-emerald-600 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Keystroke Delay Speed Multiplier</label>
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none text-sm cursor-pointer"
                >
                  <option value={1}>1.0x (Standard Human speed)</option>
                  <option value={2}>2.0x (Accelerated Automation)</option>
                  <option value={5}>5.0x (Instantaneous dispatch)</option>
                </select>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-850 active:scale-98 transition-all text-sm cursor-pointer block text-center disabled:opacity-50"
          >
            {loading ? 'Saving Configurations...' : 'Save Settings'}
          </button>
        </form>
      </div>

      {/* API OpenAPI Docs Panel */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between h-full space-y-6">
        <div>
          <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
            <Code className="h-5 w-5 text-emerald-600" />
            Interactive REST API OpenAPI Docs
          </h3>
          <p className="text-xs text-slate-400">Review OpenAPI specifications and triggers to automate externally</p>
        </div>

        {/* Inner layout for route docs */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 flex-1">
          {/* Menu Selector */}
          <div className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-x-visible">
            {apiDocs.map((doc) => (
              <button
                key={doc.id}
                onClick={() => setActiveDocRoute(doc.id)}
                className={`px-3 py-2 text-left rounded-xl transition-all cursor-pointer block text-xs font-semibold shrink-0 ${
                  activeDocRoute === doc.id
                    ? 'bg-slate-50 border border-slate-200 text-slate-900'
                    : 'text-slate-400 hover:bg-slate-50/50'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[8px] font-extrabold ${
                      doc.method === 'POST' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {doc.method}
                  </span>
                  <span className="truncate">{doc.path.substring(4)}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Details Console */}
          <div className="sm:col-span-3 bg-slate-900 text-slate-100 p-4 rounded-3xl font-mono text-[11px] space-y-4 overflow-y-auto max-h-[430px] shadow-lg">
            <div>
              <span className="text-slate-500 uppercase font-bold text-[9px] block">Endpoint description</span>
              <p className="text-slate-300 font-sans text-xs mt-1 leading-relaxed">{currentDoc.description}</p>
            </div>

            <div>
              <span className="text-slate-500 uppercase font-bold text-[9px] block">Request URL</span>
              <div className="bg-black/30 p-2.5 rounded-xl text-emerald-400 font-bold flex justify-between items-center mt-1">
                <span>{currentDoc.method} {currentDoc.path}</span>
              </div>
            </div>

            {currentDoc.body && (
              <div>
                <span className="text-slate-500 uppercase font-bold text-[9px] block">Request Body Schema</span>
                <pre className="bg-black/30 p-2.5 rounded-xl text-amber-400 mt-1 whitespace-pre">{currentDoc.body}</pre>
              </div>
            )}

            <div>
              <span className="text-slate-500 uppercase font-bold text-[9px] block">Copy cURL Request Command</span>
              <pre className="bg-black/30 p-2.5 rounded-xl text-sky-300 mt-1 whitespace-pre overflow-x-auto leading-relaxed select-all">
                {currentDoc.curl}
              </pre>
            </div>

            <div>
              <span className="text-slate-500 uppercase font-bold text-[9px] block">Mock HTTP 200 Response Payload</span>
              <pre className="bg-black/40 p-3 rounded-xl text-emerald-300 mt-1 whitespace-pre">{currentDoc.response}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
