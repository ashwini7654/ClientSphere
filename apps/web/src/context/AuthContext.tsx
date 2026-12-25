'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { TOKEN_STORAGE_KEY, crmApi } from '@/lib/api-client';
import type { UserRole, UserSession } from '@/types/crm';

export const USER_ROLES: UserRole[] = [
  'Sales Representative',
  'Sales Manager',
  'Marketing User',
  'Support User',
  'CRM Administrator',
];

export const WORKSPACES = [
  'North America Enterprise',
  'EMEA Commercial',
  'Global RevOps',
];

const DEFAULT_SESSION: UserSession = {
  id: 'usr-01',
  name: 'Jordan Blake',
  email: 'jordan.blake@clientsphere.io',
  role: 'Sales Manager',
  workspace: 'North America Enterprise',
  avatarInitials: 'JB',
};

const STORAGE_KEY = 'clientsphere_session';

interface AuthContextValue {
  user: UserSession | null;
  isHydrated: boolean;
  login: (email: string, password?: string) => Promise<void>;
  signup: (data: {
    name: string;
    email: string;
    role: UserRole;
    password?: string;
  }) => Promise<void>;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  switchWorkspace: (workspace: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(DEFAULT_SESSION);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        setUser(JSON.parse(raw) as UserSession);
      }
    } catch {
      // ignore storage errors
    } finally {
      setIsHydrated(true);
    }
  }, []);

  const persist = (next: UserSession | null) => {
    setUser(next);
    try {
      if (next) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const login = async (email: string, password = '') => {
    const tokens = await crmApi.auth.login(email, password);
    if (tokens) {
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
      } catch {
        // ignore storage errors
      }
    }

    const displayName = email
      .split('@')[0]
      .replace(/[._-]/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    persist({
      id: 'usr-01',
      name: displayName || 'Jordan Blake',
      email,
      role: 'Sales Manager',
      workspace: 'North America Enterprise',
      avatarInitials: getInitials(displayName || 'Jordan Blake'),
    });
  };

  const signup = async (data: {
    name: string;
    email: string;
    role: UserRole;
    password?: string;
  }) => {
    const tokens = await crmApi.auth.signup({
      name: data.name,
      email: data.email,
      password: data.password ?? '',
      role: data.role,
    });
    if (tokens) {
      try {
        localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
      } catch {
        // ignore storage errors
      }
    }

    persist({
      id: `usr-${Date.now()}`,
      name: data.name,
      email: data.email,
      role: data.role,
      workspace: 'North America Enterprise',
      avatarInitials: getInitials(data.name),
    });
  };

  const logout = () => {
    try {
      const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { refreshToken?: string };
        if (parsed.refreshToken) {
          void crmApi.auth.logout(parsed.refreshToken);
        }
      }
    } catch {
      // ignore
    }
    persist(null);
  };

  const switchRole = (role: UserRole) => {
    if (!user) return;
    persist({ ...user, role });
  };

  const switchWorkspace = (workspace: string) => {
    if (!user) return;
    persist({ ...user, workspace });
  };

  return (
    <AuthContext.Provider
      value={{ user, isHydrated, login, signup, logout, switchRole, switchWorkspace }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
