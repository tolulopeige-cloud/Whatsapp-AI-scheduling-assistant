import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  Calendar,
  Phone,
  MessageSquare,
  RefreshCcw,
  CheckCircle,
  Clock,
  User,
  Bot,
} from 'lucide-react';
import { ChatMessage, ParsedMessageRequest } from '../types.js';

interface ChatInterfaceProps {
  authToken: string;
  onScheduleCreated: () => void;
}

export default function ChatInterface({
  authToken,
  onScheduleCreated,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Hello! I am your AI Scheduling assistant. You can write requests in plain natural language. Try saying:\n\n"Schedule a birthday message to +15559876543 tomorrow morning at 9:00 AM saying Happy Birthday!"',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingIndex, setEditingIndex] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ParsedMessageRequest>>({});

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');
    setLoading(true);

    const userMessageId = `user-${Date.now()}`;
    const newMessages: ChatMessage[] = [
      ...messages,
      {
        id: userMessageId,
        sender: 'user',
        text: userText,
        timestamp: new Date().toISOString(),
      },
    ];
    setMessages(newMessages);

    try {
      // Query our backend Gemini parse route
      const response = await fetch('/api/parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          text: userText,
          clientTime: new Date().toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to parse natural language request');
      }

      const parsed: ParsedMessageRequest = data;

      // Add assistant response with structured parse card
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          sender: 'assistant',
          text: parsed.explanation,
          timestamp: new Date().toISOString(),
          parsedResult: parsed,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          sender: 'system',
          text: `Error processing request: ${err.message || err}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSchedule = async (parsed: ParsedMessageRequest, messageId: string) => {
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          recipient: parsed.recipient,
          message: parsed.message,
          sendTime: parsed.sendTime,
          recurrence: parsed.recurrence,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to schedule message');
      }

      // Replace or append success message
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === messageId) {
            return {
              ...msg,
              parsedResult: undefined, // remove card action triggers
              text: `✅ Scheduled Successfully!\n\nI have locked in this task to dispatch to *${parsed.recipient}* on *${new Date(
                parsed.sendTime
              ).toLocaleString()}* (Recurrence: ${parsed.recurrence}).`,
            };
          }
          return msg;
        })
      );

      // Invoke callback to refresh dashboard and table views
      onScheduleCreated();
    } catch (err: any) {
      alert(`Error scheduling: ${err.message}`);
    }
  };

  const handleStartEdit = (parsed: ParsedMessageRequest, messageId: string) => {
    setEditingIndex(messageId);
    setEditForm({ ...parsed });
  };

  const handleSaveEdit = (messageId: string) => {
    if (!editForm.recipient || !editForm.message || !editForm.sendTime) {
      alert('Please fill out all mandatory fields');
      return;
    }

    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id === messageId) {
          return {
            ...msg,
            text: `Updated values compiled. Review new schedule parameters below:`,
            parsedResult: {
              recipient: editForm.recipient!,
              message: editForm.message!,
              sendTime: editForm.sendTime!,
              recurrence: editForm.recurrence || 'none',
              explanation: 'Fields edited manually.',
            },
          };
        }
        return msg;
      })
    );

    setEditingIndex(null);
    setEditForm({});
  };

  return (
    <div className="bg-white border border-slate-100 rounded-3xl p-4 sm:p-6 shadow-sm h-[calc(100vh-220px)] flex flex-col justify-between">
      {/* Header */}
      <div className="border-b border-slate-100 pb-4 mb-4 flex justify-between items-center">
        <div>
          <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-600 animate-pulse" />
            AI Smart Scheduler Chat
          </h3>
          <p className="text-xs text-slate-400">Describe what you want to send and when using conversational language</p>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
        {messages.map((msg) => {
          const isAssistant = msg.sender === 'assistant';
          const isSystem = msg.sender === 'system';

          if (isSystem) {
            return (
              <div key={msg.id} className="flex justify-center p-2 text-xs bg-rose-50 text-rose-800 border border-rose-100 rounded-xl max-w-lg mx-auto">
                {msg.text}
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex items-start gap-3 max-w-[85%] ${!isAssistant ? 'ml-auto flex-row-reverse' : ''}`}>
              {/* Avatar Icon */}
              <div className={`p-2 rounded-xl border ${!isAssistant ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                {!isAssistant ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              {/* Text Bubble */}
              <div className="space-y-3">
                <div className={`p-4 rounded-3xl ${!isAssistant ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-slate-50 border border-slate-100 text-slate-800 rounded-tl-none'}`}>
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                </div>

                {/* Structured AI Parse Result Card */}
                {msg.parsedResult && (
                  <div className="p-5 bg-gradient-to-br from-slate-50 to-emerald-50 border border-emerald-100 rounded-2xl shadow-sm space-y-4 max-w-md animate-fade-in text-slate-800">
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 flex items-center gap-1.5 border-b border-emerald-100/50 pb-2">
                      <Sparkles className="h-3.5 w-3.5" />
                      Pending Approval
                    </h4>

                    {editingIndex === msg.id ? (
                      /* Inline Editor Panel */
                      <div className="space-y-3 text-xs">
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Recipient Number</label>
                          <input
                            type="text"
                            value={editForm.recipient}
                            onChange={(e) => setEditForm({ ...editForm, recipient: e.target.value })}
                            className="w-full p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-slate-600 mb-1">Message Body</label>
                          <textarea
                            rows={2}
                            value={editForm.message}
                            onChange={(e) => setEditForm({ ...editForm, message: e.target.value })}
                            className="w-full p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Send Time</label>
                            <input
                              type="datetime-local"
                              value={editForm.sendTime ? editForm.sendTime.substring(0, 16) : ''}
                              onChange={(e) => setEditForm({ ...editForm, sendTime: new Date(e.target.value).toISOString() })}
                              className="w-full p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-600 mb-1">Recurrence</label>
                            <select
                              value={editForm.recurrence}
                              onChange={(e) => setEditForm({ ...editForm, recurrence: e.target.value as any })}
                              className="w-full p-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            >
                              <option value="none">None</option>
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                              <option value="monthly">Monthly</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex gap-2 pt-2 border-t border-slate-100">
                          <button
                            onClick={() => handleSaveEdit(msg.id)}
                            className="flex-1 py-1.5 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 cursor-pointer text-center"
                          >
                            Save Details
                          </button>
                          <button
                            onClick={() => setEditingIndex(null)}
                            className="px-3 py-1.5 border border-slate-200 rounded-lg font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* Display Summary Fields */
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center gap-2 text-slate-700">
                          <Phone className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-slate-500">To:</span>
                          <span className="font-bold">{msg.parsedResult.recipient || 'None specified'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-700">
                          <Clock className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span className="font-semibold text-slate-500">When:</span>
                          <span className="font-bold">{new Date(msg.parsedResult.sendTime).toLocaleString()}</span>
                        </div>
                        {msg.parsedResult.recurrence !== 'none' && (
                          <div className="flex items-center gap-2 text-slate-700">
                            <RefreshCcw className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span className="font-semibold text-slate-500">Repeat:</span>
                            <span className="font-bold capitalize">{msg.parsedResult.recurrence}</span>
                          </div>
                        )}
                        <div className="flex items-start gap-2 text-slate-700 border-t border-slate-100 pt-2">
                          <MessageSquare className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <span className="font-semibold text-slate-500 block mb-0.5">Message Content:</span>
                            <span className="font-medium italic text-slate-600">"{msg.parsedResult.message}"</span>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2 pt-3 border-t border-slate-200/50">
                          <button
                            onClick={() => handleConfirmSchedule(msg.parsedResult!, msg.id)}
                            className="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle className="h-4 w-4" /> Approve & Schedule
                          </button>
                          <button
                            onClick={() => handleStartEdit(msg.parsedResult!, msg.id)}
                            className="px-3.5 py-2 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-100 hover:text-slate-800 transition-all cursor-pointer text-center"
                          >
                            Modify
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {loading && (
          <div className="flex items-start gap-3 max-w-[85%]">
            <div className="p-2 rounded-xl border bg-slate-100 text-slate-800 border-slate-200">
              <Bot className="h-4 w-4" />
            </div>
            <div className="bg-slate-50 border border-slate-100 px-4 py-3 rounded-3xl rounded-tl-none flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce" />
              <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]" />
              <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input Message Composer */}
      <form onSubmit={handleSend} className="mt-4 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="E.g., Send a message to +15551234567 on Friday at 4pm saying Hi!"
          disabled={loading}
          className="flex-1 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 text-sm transition-all"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-3.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-2xl transition-all shadow-md shadow-emerald-500/10 cursor-pointer active:scale-95 shrink-0"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
