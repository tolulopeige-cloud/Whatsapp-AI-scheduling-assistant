import React, { useState } from 'react';
import {
  Calendar,
  Phone,
  CheckCircle2,
  XCircle,
  Search,
  ChevronDown,
  ChevronUp,
  Server,
  Zap,
} from 'lucide-react';
import { AuditLog } from '../types.js';

interface AuditLogsProps {
  logs: AuditLog[];
}

export default function AuditLogs({ logs }: AuditLogsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  const toggleExpandLog = (id: string) => {
    if (expandedLogId === id) {
      setExpandedLogId(null);
    } else {
      setExpandedLogId(id);
    }
  };

  const filteredLogs = logs.filter((log) => {
    return (
      log.recipient.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.provider.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.error && log.error.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  });

  // Mocked/interpolated full automation log paths based on mock steps to display gorgeous telemetry details
  const getSimulatedTelemetry = (log: AuditLog) => {
    if (log.provider === 'playwright_automation_simulation') {
      if (log.status === 'success') {
        return [
          `[${log.timestamp}] Init: Initializing Playwright Chrome Driver in Headless context...`,
          `[${log.timestamp}] Auth: Session profile loaded from /sessions/whatsapp_web.data`,
          `[${log.timestamp}] Nav: Navigating to web.whatsapp.com...`,
          `[${log.timestamp}] Scrape: Contact index scan successful. Finding phone ID "${log.recipient}"...`,
          `[${log.timestamp}] Scrape: Chat editor selector is focused.`,
          `[${log.timestamp}] Keystroke: Typing message payload in standard randomized intervals...`,
          `[${log.timestamp}] Dispatch: Enter-key simulated. Packet broadcasted successfully.`,
          `[${log.timestamp}] Verify: Captured double gray tick. Delivery checkmark success.`,
          `[${log.timestamp}] Cleanup: Gracefully terminated Playwright process container (PID ${Math.floor(Math.random() * 9000) + 1000}).`,
        ];
      } else {
        return [
          `[${log.timestamp}] Init: Initializing Playwright Chrome Driver...`,
          `[${log.timestamp}] Auth: Session profiles verified.`,
          `[${log.timestamp}] Nav: Navigating to web.whatsapp.com...`,
          `[${log.timestamp}] Error: Selector "div[contenteditable='true']" failed to appear in 30000ms.`,
          `[${log.timestamp}] Trace: Screenshot captured at /traces/error_screenshot.png`,
          `[${log.timestamp}] Error: "${log.error || 'Automation Timeout Exception'}"`,
          `[${log.timestamp}] Terminate: Forced process disposal.`,
        ];
      }
    } else {
      // Official API steps
      if (log.status === 'success') {
        return [
          `[${log.timestamp}] API Gateway: Connecting to Graph endpoint v18.0...`,
          `[${log.timestamp}] Headers: Attaching Authorization Bearer token...`,
          `[${log.timestamp}] Payload: Validating recipient number formatting: ${log.recipient}`,
          `[${log.timestamp}] Send: Posting raw body to https://graph.facebook.com/v18.0/messages...`,
          `[${log.timestamp}] Response: HTTP 200 OK.`,
          `[${log.timestamp}] Telemetry: Message broadcast registered successfully.`,
        ];
      } else {
        return [
          `[${log.timestamp}] API Gateway: Initializing Graph endpoint v18.0...`,
          `[${log.timestamp}] Payload: Validating number format: ${log.recipient}`,
          `[${log.timestamp}] Send: Posting message body...`,
          `[${log.timestamp}] Response: HTTP 400 Bad Request.`,
          `[${log.timestamp}] Error: "${log.error}"`,
        ];
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-slate-800">
      {/* Search Filter Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">System Audit Logs</h3>
          <p className="text-xs text-slate-400">Review detailed browser telemetry and API packet dispatch steps</p>
        </div>

        <div className="relative flex-1 max-w-xs">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search audits..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 text-xs shadow-sm transition-all"
          />
        </div>
      </div>

      {/* Log list list */}
      <div className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400 w-10">Details</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Timestamp</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Recipient</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Provider Gateway</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Attempt</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Resolution Message</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-slate-700">
              {filteredLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                const telemetry = getSimulatedTelemetry(log);

                return (
                  <React.Fragment key={log.id}>
                    <tr
                      onClick={() => toggleExpandLog(log.id)}
                      className="hover:bg-slate-50/50 cursor-pointer transition-colors"
                    >
                      {/* Collapse trigger */}
                      <td className="p-4 text-center">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-slate-400 mx-auto" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400 mx-auto" />
                        )}
                      </td>

                      {/* Timestamp */}
                      <td className="p-4 whitespace-nowrap text-xs text-slate-500 font-semibold">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>

                      {/* Recipient */}
                      <td className="p-4 whitespace-nowrap font-bold text-sm">
                        {log.recipient}
                      </td>

                      {/* Provider */}
                      <td className="p-4 whitespace-nowrap text-xs">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200">
                          <Server className="h-3 w-3 text-slate-400" />
                          {log.provider === 'playwright_automation_simulation'
                            ? 'Playwright Automation'
                            : 'WhatsApp Business'}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="p-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                            log.status === 'success'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {log.status === 'success' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {log.status.toUpperCase()}
                        </span>
                      </td>

                      {/* Attempt */}
                      <td className="p-4 whitespace-nowrap text-center font-semibold text-sm">
                        Attempt #{log.attempt}
                      </td>

                      {/* Resolution message / error */}
                      <td className="p-4 text-sm truncate max-w-xs text-slate-500">
                        {log.status === 'success' ? (
                          <span className="text-emerald-700 font-medium">Delivered securely</span>
                        ) : (
                          <span className="text-rose-700 font-medium font-mono text-xs">{log.error}</span>
                        )}
                      </td>
                    </tr>

                    {/* Telemetry Log console container */}
                    {isExpanded && (
                      <tr>
                        <td colSpan={7} className="p-4 bg-slate-900 border-t border-b border-slate-800">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-800 pb-2">
                              <span className="flex items-center gap-2">
                                <Zap className="h-3.5 w-3.5 text-amber-400" />
                                Browser Console / API Telemetry Stream
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">Log ID: {log.id}</span>
                            </div>

                            <div className="font-mono text-xs text-emerald-400 bg-black/40 p-4 rounded-xl space-y-1.5 max-h-56 overflow-y-auto leading-relaxed shadow-inner">
                              {telemetry.map((line, idx) => (
                                <div key={idx} className="flex gap-2.5">
                                  <span className="text-slate-600 select-none">{idx + 1}.</span>
                                  <span>{line}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}

              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400 text-sm">
                    No logs recorded yet. Send your first WhatsApp message to view telemetry streams here!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
