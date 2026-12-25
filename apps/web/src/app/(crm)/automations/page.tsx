'use client';

import { GitBranch, Play, Pause } from 'lucide-react';
import React, { useState } from 'react';

const INITIAL_RULES = [
  {
    id: 'wf-1',
    name: 'High-Score Lead Instant Assignment',
    trigger: 'Lead AI Score >= 85',
    action: 'Assign to Senior AE & create Follow-up Task',
    runs: 42,
    active: true,
  },
  {
    id: 'wf-2',
    name: 'Stalled Proposal Escalation',
    trigger: 'Opportunity in Proposal > 14 days',
    action: 'Notify Sales Manager & schedule review',
    runs: 11,
    active: true,
  },
  {
    id: 'wf-3',
    name: 'Closed Won Onboarding Handoff',
    trigger: 'Stage changed to Closed Won',
    action: 'Create Customer Success kickoff checklist',
    runs: 19,
    active: false,
  },
];

export default function AutomationsPage() {
  const [rules, setRules] = useState(INITIAL_RULES);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Automation &amp; Workflows</h1>
        <p className="text-sm text-slate-500">
          Configure event-driven triggers, conditions, delayed follow-ups, and loop safeguards.
        </p>
      </div>

      <div className="grid gap-4">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <GitBranch className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{rule.name}</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  <strong>Trigger:</strong> {rule.trigger} → <strong>Action:</strong> {rule.action}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">{rule.runs} executions this month</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setRules((prev) =>
                  prev.map((r) => (r.id === rule.id ? { ...r, active: !r.active } : r)),
                )
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                rule.active
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {rule.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {rule.active ? 'Active' : 'Paused'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
