'use client';

import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Mail, Phone, Plus, Users, X } from 'lucide-react';
import React, { useState } from 'react';
import { crmApi } from '@/lib/api-client';
import { INITIAL_ACTIVITIES } from '@/lib/fixtures';
import type { Activity, ActivityType } from '@/types/crm';

const TYPE_ICONS: Record<ActivityType, React.ComponentType<{ className?: string }>> = {
  Call: Phone,
  Email: Mail,
  Meeting: Users,
  'Follow-up': Calendar,
};

export default function ActivitiesPage() {
  const { data: initialActivities = INITIAL_ACTIVITIES } = useQuery({
    queryKey: ['activities'],
    queryFn: crmApi.getActivities,
  });

  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [filter, setFilter] = useState<'All' | ActivityType>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [newType, setNewType] = useState<ActivityType>('Call');
  const [newSubject, setNewSubject] = useState('');
  const [newSummary, setNewSummary] = useState('');

  const filtered = activities.filter((a) => filter === 'All' || a.type === filter);

  const handleLogActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.trim()) return;
    const item: Activity = {
      id: `act-${Date.now()}`,
      type: newType,
      subject: newSubject.trim(),
      summary: newSummary.trim() || 'Logged via ClientSphere activity tracker.',
      relatedLabel: 'Northstar Logistics',
      relatedHref: '/companies',
      owner: 'Jordan Blake',
      timestamp: 'Just now',
      dueDate: 'Today',
      completed: false,
      priority: 'Medium',
    };
    setActivities((prev) => [item, ...prev]);
    setNewSubject('');
    setNewSummary('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Activities &amp; Tasks</h1>
          <p className="text-sm text-slate-500">
            Track calls, emails, meetings, and scheduled follow-ups across your accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
        >
          <Plus className="h-4 w-4" />
          Log Activity
        </button>
      </div>

      {/* Type Filters */}
      <div className="flex flex-wrap gap-2">
        {(['All', 'Call', 'Email', 'Meeting', 'Follow-up'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              filter === tab
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab === 'All' ? 'All Activities' : `${tab}s`}
          </button>
        ))}
      </div>

      {/* Timeline List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100">
        {filtered.map((act) => {
          const Icon = TYPE_ICONS[act.type];
          return (
            <div key={act.id} className="p-4 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 mt-0.5">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p
                    className={`text-sm font-semibold ${
                      act.completed ? 'line-through text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {act.subject}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{act.summary}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {act.type} • {act.relatedLabel} • {act.timestamp}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setActivities((prev) =>
                    prev.map((item) =>
                      item.id === act.id ? { ...item, completed: !item.completed } : item,
                    ),
                  )
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border shrink-0 ${
                  act.completed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {act.completed ? 'Completed' : 'Mark Done'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Quick Log Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Log New Activity"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Log Activity</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleLogActivity} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as ActivityType)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="Call">Call</option>
                  <option value="Email">Email</option>
                  <option value="Meeting">Meeting</option>
                  <option value="Follow-up">Follow-up</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="e.g., Executive sponsor check-in"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
                <textarea
                  rows={3}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Key takeaways and next steps..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium"
                >
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
