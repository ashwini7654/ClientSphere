'use client';

import { Calendar, Mail, Phone, Webhook } from 'lucide-react';
import React, { useState } from 'react';

const INITIAL_INTEGRATIONS = [
  {
    id: 'int-email',
    name: 'Email & Calendar Sync',
    description: 'Bi-directional SMTP/IMAP & calendar invite logging.',
    icon: Mail,
    connected: true,
  },
  {
    id: 'int-telephony',
    name: 'Cloud Telephony Webhook',
    description: 'Inbound/outbound call recording metadata and click-to-dial.',
    icon: Phone,
    connected: true,
  },
  {
    id: 'int-lead-capture',
    name: 'External Lead Capture API',
    description: 'Signed webhook endpoint for web forms and partner portals.',
    icon: Webhook,
    connected: true,
  },
  {
    id: 'int-scheduling',
    name: 'Meeting Scheduler',
    description: 'Round-robin booking links synced to account owners.',
    icon: Calendar,
    connected: false,
  },
];

export default function IntegrationsPage() {
  const [items, setItems] = useState(INITIAL_INTEGRATIONS);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Integrations</h1>
        <p className="text-sm text-slate-500">
          Manage external communication channels, webhook verification, and consent status.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{item.name}</h2>
                  <p className="text-xs text-slate-500 mt-1">{item.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) =>
                    prev.map((x) =>
                      x.id === item.id ? { ...x, connected: !x.connected } : x,
                    ),
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border shrink-0 ${
                  item.connected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {item.connected ? 'Connected' : 'Connect'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
