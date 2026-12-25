'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PIPELINE_FUNNEL_DATA } from '@/lib/fixtures';

export default function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Forecasting &amp; Analytics</h1>
        <p className="text-sm text-slate-500">
          Stage conversion velocity, weighted commit projections, and rep attainment.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500">Q4 Commit Forecast</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">$1,124,000</p>
          <p className="text-xs text-emerald-600 mt-1">+8.4% above quarterly target</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500">Lead-to-Deal Conversion</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">28.4%</p>
          <p className="text-xs text-slate-500 mt-1">Based on last 90 days</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs text-slate-500">Average Deal Size</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">$86,667</p>
          <p className="text-xs text-indigo-600 mt-1">Enterprise segment leading</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900 mb-4">Deal Count by Stage</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={PIPELINE_FUNNEL_DATA}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="stage" tick={{ fontSize: 12, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
              <Tooltip />
              <Bar dataKey="count" name="Opportunities" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
