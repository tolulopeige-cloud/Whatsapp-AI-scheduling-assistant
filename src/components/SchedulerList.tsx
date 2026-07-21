import React, { useState } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Edit,
  Calendar,
  Phone,
  MessageSquare,
  Clock,
  RefreshCcw,
  X,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { ScheduledMessage } from '../types.js';

interface SchedulerListProps {
  messages: ScheduledMessage[];
  authToken: string;
  onRefresh: () => void;
}

export default function SchedulerList({
  messages,
  authToken,
  onRefresh,
}: SchedulerListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'sent' | 'failed'>('all');
  
  // Create / Edit modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<ScheduledMessage | null>(null);
  const [formRecipient, setFormRecipient] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formSendTime, setFormSendTime] = useState('');
  const [formRecurrence, setFormRecurrence] = useState<'none' | 'daily' | 'weekly' | 'monthly'>('none');
  const [formError, setFormError] = useState<string | null>(null);

  const handleOpenCreateModal = () => {
    setEditingMessage(null);
    setFormRecipient('');
    setFormMessage('');
    // Set default send time to 1 hour from now
    const nextHour = new Date(Date.now() + 60 * 60 * 1000);
    // Format to YYYY-MM-DDTHH:MM local string
    const localISO = new Date(nextHour.getTime() - nextHour.getTimezoneOffset() * 60000).toISOString();
    setFormSendTime(localISO.substring(0, 16));
    setFormRecurrence('none');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (msg: ScheduledMessage) => {
    setEditingMessage(msg);
    setFormRecipient(msg.recipient);
    setFormMessage(msg.message);
    const date = new Date(msg.sendTime);
    const localISO = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString();
    setFormSendTime(localISO.substring(0, 16));
    setFormRecurrence(msg.recurrence);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formRecipient.trim() || !formMessage.trim() || !formSendTime) {
      setFormError('Recipient, Message body, and Send date are mandatory fields.');
      return;
    }

    try {
      const payload = {
        recipient: formRecipient.trim(),
        message: formMessage.trim(),
        sendTime: new Date(formSendTime).toISOString(),
        recurrence: formRecurrence,
        status: 'pending', // reset to pending if we edit or create
        retryCount: 0,
        lastError: null,
      };

      const url = editingMessage ? `/api/messages/${editingMessage.id}` : '/api/messages';
      const method = editingMessage ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save scheduled message.');
      }

      setIsModalOpen(false);
      onRefresh();
    } catch (err: any) {
      setFormError(err.message || 'Operation failed.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to cancel and delete this scheduled message?')) return;

    try {
      const res = await fetch(`/api/messages/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete message.');
      }

      onRefresh();
    } catch (err: any) {
      alert(`Delete Error: ${err.message}`);
    }
  };

  // Filter messages based on search & category
  const filteredMessages = messages.filter((msg) => {
    const matchesSearch =
      msg.recipient.toLowerCase().includes(searchQuery.toLowerCase()) ||
      msg.message.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' ? true : msg.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Search & Action Bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search scheduled numbers or messages..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800 text-sm shadow-sm transition-all"
          />
        </div>

        {/* Categories + Add Trigger */}
        <div className="flex gap-2 items-center overflow-x-auto">
          {(['all', 'pending', 'sent', 'failed'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              className={`px-4 py-2 rounded-2xl text-xs font-semibold capitalize transition-all cursor-pointer ${
                statusFilter === filter
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {filter}
            </button>
          ))}

          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md shadow-emerald-500/10 cursor-pointer inline-flex items-center gap-1.5 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> Manual Schedule
          </button>
        </div>
      </div>

      {/* Grid or Table list */}
      <div className="bg-white border border-slate-100 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Recipient</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400 w-2/5">Message Details</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Scheduled For</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Recurrence</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Status</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400">Retries</th>
                <th className="p-4 text-xs font-bold uppercase tracking-wider text-slate-400 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredMessages.map((msg) => (
                <tr key={msg.id} className="hover:bg-slate-50/50 transition-colors">
                  {/* Recipient */}
                  <td className="p-4 whitespace-nowrap">
                    <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
                      <div className="p-1.5 rounded-lg bg-slate-100 border border-slate-200">
                        <Phone className="h-3.5 w-3.5 text-slate-500" />
                      </div>
                      {msg.recipient}
                    </div>
                  </td>

                  {/* Message */}
                  <td className="p-4">
                    <div className="text-slate-600 text-sm break-words line-clamp-2 italic pr-4">
                      "{msg.message}"
                    </div>
                  </td>

                  {/* Date */}
                  <td className="p-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-slate-700 font-semibold text-sm">
                        {new Date(msg.sendTime).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <span className="text-slate-400 text-xs">
                        {new Date(msg.sendTime).toLocaleTimeString(undefined, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </td>

                  {/* Recurrence */}
                  <td className="p-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-wider text-[10px]">
                      <RefreshCcw className="h-3 w-3" />
                      {msg.recurrence}
                    </span>
                  </td>

                  {/* Status Pill */}
                  <td className="p-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border capitalize ${
                        msg.status === 'pending'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : msg.status === 'sent'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          msg.status === 'pending'
                            ? 'bg-amber-500 animate-pulse'
                            : msg.status === 'sent'
                            ? 'bg-emerald-500'
                            : 'bg-rose-500'
                        }`}
                      />
                      {msg.status}
                    </span>
                  </td>

                  {/* Retries */}
                  <td className="p-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-700 text-sm font-semibold">
                        {msg.retryCount} / 3
                      </span>
                      {msg.lastError && (
                        <div className="group relative">
                          <AlertCircle className="h-4 w-4 text-rose-500 cursor-help shrink-0" />
                          <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block w-48 p-2 bg-slate-900 text-white text-[10px] rounded-lg shadow-md leading-relaxed z-30">
                            {msg.lastError}
                          </div>
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Actions */}
                  <td className="p-4 whitespace-nowrap text-center">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => handleOpenEditModal(msg)}
                        className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-800 text-slate-500 transition-all cursor-pointer"
                        title="Edit schedule parameters"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(msg.id)}
                        className="p-1.5 border border-rose-100 rounded-lg hover:bg-rose-50 hover:text-rose-600 text-rose-400 transition-all cursor-pointer"
                        title="Cancel message schedule"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {filteredMessages.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400 text-sm">
                    No scheduled messages found. Create one manually or type in the Smart AI Chat panel!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal / Slider for Create or Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex justify-center items-center z-50 p-4">
          <div className="bg-white border border-slate-100 rounded-3xl shadow-xl max-w-lg w-full overflow-hidden animate-fade-in text-slate-800">
            {/* Modal Header */}
            <div className="border-b border-slate-100 p-5 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">
                  {editingMessage ? 'Modify Scheduled Message' : 'Schedule a New Message'}
                </h3>
                <p className="text-xs text-slate-400">Lock in custom parameters to dispatch at exact target intervals</p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-all cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <div className="bg-rose-50 border-l-4 border-rose-500 p-4 rounded-r-xl flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                  <span className="text-xs text-rose-800 font-medium">{formError}</span>
                </div>
              )}

              {/* Recipient */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Recipient WhatsApp Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={formRecipient}
                    onChange={(e) => setFormRecipient(e.target.value)}
                    placeholder="e.g. +15551234567"
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-sm"
                  />
                </div>
              </div>

              {/* Message Body */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Message Content
                </label>
                <div className="relative">
                  <div className="absolute top-3 left-3 pointer-events-none">
                    <MessageSquare className="h-4 w-4 text-slate-400" />
                  </div>
                  <textarea
                    rows={3}
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder="Type the message to send..."
                    required
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-sm"
                  />
                </div>
              </div>

              {/* Date & Recurrence Row */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Send Date & Time
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Calendar className="h-4 w-4 text-slate-400" />
                    </div>
                    <input
                      type="datetime-local"
                      value={formSendTime}
                      onChange={(e) => setFormSendTime(e.target.value)}
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Recurrence Pattern
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <RefreshCcw className="h-4 w-4 text-slate-400" />
                    </div>
                    <select
                      value={formRecurrence}
                      onChange={(e) => setFormRecurrence(e.target.value as any)}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-sm cursor-pointer appearance-none"
                    >
                      <option value="none">Once Only</option>
                      <option value="daily">Daily Cycle</option>
                      <option value="weekly">Weekly Cycle</option>
                      <option value="monthly">Monthly Cycle</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-all shadow-md shadow-emerald-500/10 cursor-pointer text-center"
                >
                  {editingMessage ? 'Confirm Updates' : 'Schedule Delivery'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold rounded-xl text-sm transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
