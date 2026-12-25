'use client';

import { useQuery } from '@tanstack/react-query';
import { Briefcase, Building2, Globe, MapPin, Users, X } from 'lucide-react';
import React, { useState } from 'react';
import { crmApi } from '@/lib/api-client';
import {
  INITIAL_COMPANIES,
  INITIAL_CONTACTS,
  INITIAL_OPPORTUNITIES,
} from '@/lib/fixtures';
import type { Company } from '@/types/crm';

export default function CompaniesPage() {
  const { data: companies = INITIAL_COMPANIES } = useQuery({
    queryKey: ['companies'],
    queryFn: crmApi.getCompanies,
  });

  const { data: contacts = INITIAL_CONTACTS } = useQuery({
    queryKey: ['contacts'],
    queryFn: crmApi.getContacts,
  });

  const { data: opportunities = INITIAL_OPPORTUNITIES } = useQuery({
    queryKey: ['opportunities'],
    queryFn: crmApi.getOpportunities,
  });

  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Companies</h1>
        <p className="text-sm text-slate-500">
          Enterprise accounts with linked stakeholders and active pipeline opportunities.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {companies.map((company) => {
          const linkedContacts = contacts.filter((c) =>
            c.affiliations.some((a) => a.companyId === company.id),
          );
          const linkedDeals = opportunities.filter((o) => o.companyId === company.id);

          return (
            <button
              key={company.id}
              type="button"
              onClick={() => setSelectedCompany(company)}
              className="text-left bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-indigo-300 transition-colors space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{company.name}</h2>
                    <p className="text-xs text-slate-500">{company.industry}</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {company.tier}
                </span>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  {company.domain}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {company.location}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-500">Current ARR</span>
                  <p className="font-semibold text-slate-900">${company.arr.toLocaleString()}</p>
                </div>
                <div>
                  <span className="text-slate-500">Contacts</span>
                  <p className="font-semibold text-slate-900">{linkedContacts.length}</p>
                </div>
                <div>
                  <span className="text-slate-500">Opportunities</span>
                  <p className="font-semibold text-slate-900">{linkedDeals.length}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Company Detail Drawer */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 p-6 overflow-y-auto space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{selectedCompany.name}</h2>
                <p className="text-sm text-slate-500">
                  {selectedCompany.industry} • {selectedCompany.location}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close company detail"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-600" />
                Affiliated Contacts
              </h3>
              <ul className="space-y-2">
                {contacts
                  .filter((c) =>
                    c.affiliations.some((a) => a.companyId === selectedCompany.id),
                  )
                  .map((c) => {
                    const aff = c.affiliations.find(
                      (a) => a.companyId === selectedCompany.id,
                    );
                    return (
                      <li
                        key={c.id}
                        className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{c.name}</p>
                          <p className="text-xs text-slate-500">{c.title}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md text-xs bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {aff?.role}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2 flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-indigo-600" />
                Associated Opportunities
              </h3>
              <ul className="space-y-2">
                {opportunities
                  .filter((o) => o.companyId === selectedCompany.id)
                  .map((o) => (
                    <li
                      key={o.id}
                      className="p-3 rounded-lg border border-slate-200 flex items-center justify-between text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{o.title}</p>
                        <p className="text-xs text-slate-500">
                          Stage: {o.stage} • Close {o.closeDate}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900">
                        ${o.amount.toLocaleString()}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
