'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, Mail, Phone, Search, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { crmApi } from '@/lib/api-client';
import { INITIAL_CONTACTS } from '@/lib/fixtures';
import type { Contact } from '@/types/crm';

export default function ContactsPage() {
  const { data: contacts = INITIAL_CONTACTS } = useQuery({
    queryKey: ['contacts'],
    queryFn: crmApi.getContacts,
  });

  const [search, setSearch] = useState('');
  const [activeContact, setActiveContact] = useState<Contact | null>(null);

  const filtered = useMemo(() => {
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase()) ||
        c.affiliations.some((a) =>
          a.companyName.toLowerCase().includes(search.toLowerCase()),
        ),
    );
  }, [contacts, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Contacts</h1>
        <p className="text-sm text-slate-500">
          Directory with many-to-many company affiliations and stakeholder roles.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search contacts or affiliated companies..."
          className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {filtered.map((contact) => (
          <button
            key={contact.id}
            type="button"
            onClick={() => setActiveContact(contact)}
            className="text-left bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:border-indigo-300 transition-colors space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{contact.name}</h2>
                <p className="text-xs text-slate-500">{contact.title}</p>
              </div>
              <span className="text-[11px] text-slate-400">
                Last touch: {contact.lastContacted}
              </span>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {contact.email}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {contact.phone}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                Company Affiliations ({contact.affiliations.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {contact.affiliations.map((aff) => (
                  <span
                    key={`${contact.id}-${aff.companyId}`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs bg-indigo-50 text-indigo-700 border border-indigo-200"
                  >
                    <Building2 className="h-3 w-3" />
                    <span>{aff.companyName}</span>
                    <span className="text-indigo-500">• {aff.role}</span>
                  </span>
                ))}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Contact Detail Drawer */}
      {activeContact && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 p-6 overflow-y-auto space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{activeContact.name}</h2>
                <p className="text-sm text-slate-500">{activeContact.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveContact(null)}
                aria-label="Close contact detail"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
              <p>
                <span className="text-slate-500">Email:</span> {activeContact.email}
              </p>
              <p>
                <span className="text-slate-500">Phone:</span> {activeContact.phone}
              </p>
              <p>
                <span className="text-slate-500">Account Owner:</span> {activeContact.owner}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Many-to-Many Company Roles
              </h3>
              <ul className="space-y-2.5">
                {activeContact.affiliations.map((aff) => (
                  <li
                    key={aff.companyId}
                    className="p-3 rounded-lg border border-slate-200 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{aff.companyName}</p>
                      <p className="text-xs text-slate-500">Role: {aff.role}</p>
                    </div>
                    {aff.isPrimary && (
                      <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Primary
                      </span>
                    )}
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
