'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Clock, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { crmApi } from '@/lib/api-client';
import { INITIAL_OPPORTUNITIES, PIPELINE_STAGES } from '@/lib/fixtures';
import type { Opportunity, OpportunityStage } from '@/types/crm';

const STAGE_BADGE: Record<OpportunityStage, string> = {
  Qualification: 'bg-slate-100 text-slate-700',
  Discovery: 'bg-indigo-50 text-indigo-700',
  Proposal: 'bg-amber-50 text-amber-700',
  Negotiation: 'bg-indigo-100 text-indigo-800',
  'Closed Won': 'bg-emerald-50 text-emerald-700',
  'Closed Lost': 'bg-rose-50 text-rose-700',
};

export default function PipelinePage() {
  const queryClient = useQueryClient();
  const { data: initialOpps = INITIAL_OPPORTUNITIES } = useQuery({
    queryKey: ['opportunities'],
    queryFn: crmApi.getOpportunities,
  });
  const { data: pipelines = [] } = useQuery({
    queryKey: ['pipelines'],
    queryFn: crmApi.getPipelines,
  });

  const [opportunities, setOpportunities] = useState<Opportunity[]>(initialOpps);
  const [selectedOpp, setSelectedOpp] = useState<Opportunity | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);

  useEffect(() => {
    setOpportunities(initialOpps);
  }, [initialOpps]);

  const stageMutation = useMutation({
    mutationFn: async (vars: { id: string; stageId: string; expectedVersion?: number }) =>
      crmApi.transitionOpportunityStage(vars.id, {
        stageId: vars.stageId,
        expectedVersion: vars.expectedVersion,
      }),
    onSuccess: () => {
      setStageError(null);
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
    onError: (err) => {
      setStageError(err instanceof Error ? err.message : 'Unable to update pipeline stage.');
      void queryClient.invalidateQueries({ queryKey: ['opportunities'] });
    },
  });

  const moveStage = (id: string, nextStage: OpportunityStage) => {
    const current = opportunities.find((o) => o.id === id);
    setOpportunities((prev) =>
      prev.map((opp) => (opp.id === id ? { ...opp, stage: nextStage, daysInStage: 0 } : opp)),
    );
    if (selectedOpp?.id === id) {
      setSelectedOpp((prev) => (prev ? { ...prev, stage: nextStage, daysInStage: 0 } : null));
    }

    const matchedStage = pipelines[0]?.stages.find((s) => s.name === nextStage);
    if (matchedStage) {
      stageMutation.mutate({
        id,
        stageId: matchedStage.id,
        expectedVersion: (current as (Opportunity & { version?: number }) | undefined)?.version,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Opportunities &amp; Pipeline</h1>
        <p className="text-sm text-slate-500">
          Drag deals across stages or use stage controls to update your active forecast.
        </p>
      </div>

      {stageError && (
        <div
          role="alert"
          className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800"
        >
          {stageError}
        </div>
      )}

      {/* Kanban Board */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const stageOpps = opportunities.filter((o) => o.stage === stage);
          const stageTotal = stageOpps.reduce((sum, o) => sum + o.amount, 0);

          return (
            <div
              key={stage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggedId) {
                  moveStage(draggedId, stage);
                  setDraggedId(null);
                }
              }}
              className="w-72 shrink-0 bg-slate-100/80 rounded-xl border border-slate-200 p-3 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between px-1">
                <div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${STAGE_BADGE[stage]}`}
                  >
                    {stage}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {stageOpps.length} deals • ${stageTotal.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 min-h-[120px]">
                {stageOpps.map((opp) => (
                  <div
                    key={opp.id}
                    draggable
                    onDragStart={() => setDraggedId(opp.id)}
                    onClick={() => setSelectedOpp(opp)}
                    className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-sm hover:border-indigo-300 cursor-pointer space-y-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {opp.title}
                      </p>
                      <p className="text-xs text-slate-500">{opp.companyName}</p>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">
                        ${opp.amount.toLocaleString()}
                      </span>
                      <span className="text-slate-500">{opp.probability}% prob</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex -space-x-1.5">
                        {opp.team.map((member) => (
                          <span
                            key={member.id}
                            title={`${member.name} (${member.role})`}
                            className="h-6 w-6 rounded-full bg-indigo-600 text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white"
                          >
                            {member.initials}
                          </span>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {opp.daysInStage}d
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Opportunity Detail Drawer */}
      {selectedOpp && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 overflow-y-auto space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{selectedOpp.title}</h2>
                <p className="text-sm text-slate-500">{selectedOpp.companyName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOpp(null)}
                aria-label="Close deal detail"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500">Deal Value</span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  ${selectedOpp.amount.toLocaleString()}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500">Target Close</span>
                <p className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {selectedOpp.closeDate}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="opp-stage-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Pipeline Stage
              </label>
              <select
                id="opp-stage-select"
                value={selectedOpp.stage}
                onChange={(e) =>
                  moveStage(selectedOpp.id, e.target.value as OpportunityStage)
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                Collaborating Opportunity Team
              </h3>
              <ul className="space-y-2">
                {selectedOpp.team.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-indigo-600 text-white font-semibold flex items-center justify-center">
                        {m.initials}
                      </span>
                      <span className="font-medium text-slate-900">{m.name}</span>
                    </div>
                    <span className="text-slate-500">{m.role}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
              <p className="text-xs font-semibold text-indigo-900">Next Step</p>
              <p className="text-sm text-indigo-800 mt-1">{selectedOpp.nextStep}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
