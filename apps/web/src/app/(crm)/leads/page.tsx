'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightCircle,
  Check,
  Info,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { crmApi } from '@/lib/api-client';
import { INITIAL_LEADS } from '@/lib/fixtures';
import type { Lead, LeadStatus } from '@/types/crm';

const STATUS_STYLES: Record<LeadStatus, string> = {
  New: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Contacted: 'bg-amber-50 text-amber-700 border-amber-200',
  Qualified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Unqualified: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function LeadsPage() {
  const queryClient = useQueryClient();
  const { data: initialLeads = INITIAL_LEADS } = useQuery({
    queryKey: ['leads'],
    queryFn: crmApi.getLeads,
  });

  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hoveredScoreId, setHoveredScoreId] = useState<string | null>(null);
  const [convertLead, setConvertLead] = useState<Lead | null>(null);
  const [dealTitle, setDealTitle] = useState('');
  const [convertedBanner, setConvertedBanner] = useState<string | null>(null);

  useEffect(() => {
    setLeads(initialLeads);
  }, [initialLeads]);

  const convertMutation = useMutation({
    mutationFn: async (vars: { lead: Lead; title: string }) =>
      crmApi.convertLead(vars.lead.id, {
        opportunityTitle: vars.title,
        amount: vars.lead.estimatedValue,
      }),
    onSuccess: (_res, vars) => {
      setLeads((prev) =>
        prev.map((l) => (l.id === vars.lead.id ? { ...l, status: 'Qualified' } : l)),
      );
      setConvertedBanner(`Converted ${vars.lead.name} into deal "${vars.title}".`);
      setConvertLead(null);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
    onError: (err) => {
      setConvertedBanner(err instanceof Error ? err.message : 'Unable to convert lead.');
      setConvertLead(null);
    },
  });

  const filtered = useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        lead.name.toLowerCase().includes(search.toLowerCase()) ||
        lead.company.toLowerCase().includes(search.toLowerCase()) ||
        lead.email.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'All' || lead.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [leads, search, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAll = () => {
    if (selectedIds.length === filtered.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((l) => l.id));
    }
  };

  const openConvertModal = (lead: Lead) => {
    setConvertLead(lead);
    setDealTitle(`${lead.company} — Enterprise Opportunity`);
  };

  const handleConfirmConvert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertLead || convertMutation.isPending) return;
    convertMutation.mutate({ lead: convertLead, title: dealTitle });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Leads</h1>
          <p className="text-sm text-slate-500">
            Prioritize inbound and outbound leads with explainable AI scoring.
          </p>
        </div>
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg text-xs text-indigo-800">
            <span>{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => {
                setLeads((prev) =>
                  prev.map((l) =>
                    selectedIds.includes(l.id) ? { ...l, status: 'Contacted' } : l,
                  ),
                );
                setSelectedIds([]);
              }}
              className="font-semibold hover:underline"
            >
              Mark Contacted
            </button>
          </div>
        )}
      </div>

      {convertedBanner && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4" />
            {convertedBanner}
          </span>
          <button
            type="button"
            onClick={() => setConvertedBanner(null)}
            className="hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by lead name, company, or email..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          aria-label="Filter by lead status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="All">All Statuses</option>
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="Qualified">Qualified</option>
          <option value="Unqualified">Unqualified</option>
        </select>
      </div>

      {/* Leads Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="p-3.5 w-10">
                <input
                  type="checkbox"
                  aria-label="Select all leads"
                  checked={filtered.length > 0 && selectedIds.length === filtered.length}
                  onChange={toggleAll}
                  className="rounded border-slate-300"
                />
              </th>
              <th className="p-3.5">Lead &amp; Title</th>
              <th className="p-3.5">Company</th>
              <th className="p-3.5">AI Score</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5">Est. Value</th>
              <th className="p-3.5">Owner</th>
              <th className="p-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.map((lead) => (
              <tr key={lead.id} className="hover:bg-slate-50/70">
                <td className="p-3.5">
                  <input
                    type="checkbox"
                    aria-label={`Select ${lead.name}`}
                    checked={selectedIds.includes(lead.id)}
                    onChange={() => toggleSelect(lead.id)}
                    className="rounded border-slate-300"
                  />
                </td>
                <td className="p-3.5">
                  <p className="font-medium text-slate-900">{lead.name}</p>
                  <p className="text-xs text-slate-500">
                    {lead.title} • {lead.email}
                  </p>
                </td>
                <td className="p-3.5 text-slate-700">{lead.company}</td>
                <td className="p-3.5 relative">
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredScoreId(lead.id)}
                    onMouseLeave={() => setHoveredScoreId(null)}
                    onClick={() =>
                      setHoveredScoreId((prev) => (prev === lead.id ? null : lead.id))
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                      lead.aiScore >= 80
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : lead.aiScore >= 60
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {lead.aiScore}
                    <Info className="h-3 w-3 opacity-70" />
                  </button>

                  {hoveredScoreId === lead.id && (
                    <div className="absolute left-0 top-12 z-30 w-72 rounded-xl bg-slate-900 text-white p-3 shadow-xl text-xs space-y-2">
                      <p className="font-semibold text-indigo-300">
                        Explainable Score Breakdown ({lead.aiScore}/100)
                      </p>
                      <ul className="space-y-1.5">
                        {lead.scoreFactors.map((f) => (
                          <li key={f.label} className="flex justify-between gap-2">
                            <span className="text-slate-200">
                              <strong className="text-white">{f.label}:</strong> {f.reason}
                            </span>
                            <span className="font-mono text-emerald-400 shrink-0">
                              {f.impact >= 0 ? `+${f.impact}` : f.impact}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </td>
                <td className="p-3.5">
                  <span
                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[lead.status]}`}
                  >
                    {lead.status}
                  </span>
                </td>
                <td className="p-3.5 font-medium text-slate-900">
                  ${lead.estimatedValue.toLocaleString()}
                </td>
                <td className="p-3.5 text-slate-600">{lead.owner}</td>
                <td className="p-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => openConvertModal(lead)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    <ArrowRightCircle className="h-3.5 w-3.5" />
                    Convert to Deal
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Convert to Deal Modal */}
      {convertLead && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Convert Lead to Deal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Convert Lead to Deal</h2>
              <button
                type="button"
                onClick={() => setConvertLead(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Create an active pipeline opportunity for <strong>{convertLead.name}</strong> at{' '}
              <strong>{convertLead.company}</strong>.
            </p>
            <form onSubmit={handleConfirmConvert} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Opportunity Name
                </label>
                <input
                  type="text"
                  required
                  value={dealTitle}
                  onChange={(e) => setDealTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500">Estimated Amount</span>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    ${convertLead.estimatedValue.toLocaleString()}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-500">Initial Stage</span>
                  <p className="font-semibold text-slate-900 mt-0.5">Qualification</p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConvertLead(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                >
                  Create Opportunity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
