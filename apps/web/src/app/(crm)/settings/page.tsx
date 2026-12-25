'use client';

import React from 'react';
import { USER_ROLES, WORKSPACES, useAuth } from '@/context/AuthContext';
import { isAiEnabled } from '@/lib/api-client';

export default function SettingsPage() {
  const { user, switchRole, switchWorkspace } = useAuth();

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Workspace Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your profile, active workspace, role permissions, and AI configuration.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed in as <strong>{user?.name}</strong> ({user?.email})
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="settings-role" className="block text-xs font-medium text-slate-700 mb-1">
              Active Role
            </label>
            <select
              id="settings-role"
              value={user?.role ?? 'Sales Manager'}
              onChange={(e) => switchRole(e.target.value as (typeof USER_ROLES)[number])}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {USER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-workspace"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Tenant Workspace
            </label>
            <select
              id="settings-workspace"
              value={user?.workspace ?? WORKSPACES[0]}
              onChange={(e) => switchWorkspace(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              {WORKSPACES.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
          <div>
            <p className="font-semibold text-slate-900">AI Sales Copilot Status</p>
            <p className="text-slate-500">
              Controlled via NEXT_PUBLIC_AI_ENABLED environment configuration.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full font-medium ${
              isAiEnabled()
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {isAiEnabled() ? 'Enabled' : 'Disabled (Fallback)'}
          </span>
        </div>
      </div>
    </div>
  );
}
