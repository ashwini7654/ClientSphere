'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Mail,
  Phone,
  Plus,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import Link from 'next/link';
import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { crmApi } from '@/lib/api-client';
import {
  DASHBOARD_METRICS,
  INITIAL_ACTIVITIES,
  PIPELINE_FUNNEL_DATA,
  REVENUE_FORECAST_DATA,
} from '@/lib/fixtures';
import type { Activity } from '@/types/crm';

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

export function DashboardView() {
  const { data: metrics = DASHBOARD_METRICS } = useQuery({
    queryKey: ['dashboard-metrics'],
    queryFn: crmApi.getDashboardMetrics,
  });

  const { data: initialActivities = INITIAL_ACTIVITIES } = useQuery({
    queryKey: ['activities'],
    queryFn: crmApi.getActivities,
  });

  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const kpiCards = [
    {
      label: 'Total Pipeline Value',
      value: formatCurrency(metrics.totalPipelineValue),
      delta: '+12.4% vs last mo',
      icon: DollarSign,
      accent: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Weighted Forecast',
      value: formatCurrency(metrics.weightedForecast),
      delta: '84% of Q4 target',
      icon: TrendingUp,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Win Rate',
      value: `${metrics.winRate}%`,
      delta: '+2.1 pts',
      icon: Briefcase,
      accent: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Active Leads',
      value: String(metrics.activeLeads),
      delta: '24 qualified this week',
      icon: UserPlus,
      accent: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Tasks Due Today',
      value: String(metrics.tasksDueToday),
      delta: '3 high priority',
      icon: CheckCircle2,
      accent: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'Avg. Sales Cycle',
      value: `${metrics.avgSalesCycleDays} days`,
      delta: '-3 days faster',
      icon: Clock,
      accent: 'text-slate-700 bg-slate-100',
    },
  ];

  const handleCompleteTask = (id: string) => {
    setActivities((prev) =>
      prev.map((a) => (a.id === id ? { ...a, completed: true } : a)),
    );
    setActionBanner('Task marked as completed.');
  };

  const handleQuickAction = (label: string) => {
    setActionBanner(`${label} logged in activity stream.`);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Executive Sales Overview</h1>
          <p className="text-sm text-slate-500">
            Real-time pipeline health, weighted revenue forecast, and priority follow-ups.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleQuickAction('Outbound call')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Phone className="h-3.5 w-3.5 text-indigo-600" />
            Log Call
          </button>
          <button
            type="button"
            onClick={() => handleQuickAction('Follow-up email')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Mail className="h-3.5 w-3.5 text-indigo-600" />
            Send Email
          </button>
          <Link
            href="/pipeline"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Deal
          </Link>
        </div>
      </div>

      {actionBanner && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{actionBanner}</span>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <span className={`p-1.5 rounded-lg ${kpi.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div>
                <p className="text-xl font-semibold text-slate-900">{kpi.value}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{kpi.delta}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Pipeline Funnel / Stage Breakdown */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Pipeline Stage Breakdown</h2>
              <p className="text-xs text-slate-500">Active deal volume by stage ($ USD)</p>
            </div>
            <Link href="/pipeline" className="text-xs font-medium text-indigo-600 hover:underline">
              View Kanban
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={PIPELINE_FUNNEL_DATA} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Stage Value']}
                />
                <Bar dataKey="value" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Revenue Forecast vs Target */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Revenue Forecast vs. Target</h2>
              <p className="text-xs text-slate-500">6-month rolling forecast &amp; closed revenue</p>
            </div>
            <Link href="/analytics" className="text-xs font-medium text-indigo-600 hover:underline">
              Full Analytics
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={REVENUE_FORECAST_DATA} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Weighted Forecast"
                  stroke="#4f46e5"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="target"
                  name="Quota Target"
                  stroke="#94a3b8"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="closed"
                  name="Closed Won"
                  stroke="#10b981"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Activity Timeline & High-Priority Follow-ups */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Recent Activity Timeline</h2>
            <Link href="/activities" className="text-xs font-medium text-indigo-600 hover:underline">
              All Activities
            </Link>
          </div>
          <ul className="space-y-4">
            {activities.map((item) => (
              <li key={item.id} className="flex items-start gap-3">
                <div className="mt-1 h-2.5 w-2.5 rounded-full bg-indigo-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.subject}</p>
                    <span className="text-[11px] text-slate-400 shrink-0">{item.timestamp}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{item.summary}</p>
                  <div className="mt-1 flex items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                      {item.type}
                    </span>
                    <Link href={item.relatedHref} className="text-indigo-600 hover:underline">
                      {item.relatedLabel}
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">High-Priority Follow-ups</h2>
            <span className="text-xs text-slate-500">
              {activities.filter((a) => !a.completed).length} pending
            </span>
          </div>
          <ul className="space-y-3">
            {activities
              .filter((a) => a.priority === 'High')
              .map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.subject}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {task.relatedLabel} • Due {task.dueDate ?? 'Today'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={task.completed}
                    onClick={() => handleCompleteTask(task.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 ${
                      task.completed
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-white border border-slate-300 text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                    }`}
                  >
                    {task.completed ? 'Completed' : 'Complete Task'}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
