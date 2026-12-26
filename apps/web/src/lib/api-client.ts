import {
  DASHBOARD_METRICS,
  INITIAL_ACTIVITIES,
  INITIAL_COMPANIES,
  INITIAL_CONTACTS,
  INITIAL_LEADS,
  INITIAL_OPPORTUNITIES,
} from '@/lib/fixtures';
import type {
  Activity,
  Company,
  Contact,
  CopilotCitation,
  DashboardMetrics,
  Lead,
  Opportunity,
  UserRole,
} from '@/types/crm';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const TOKEN_STORAGE_KEY = 'clientsphere_tokens';

export function isAiEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AI_ENABLED !== 'false';
}

function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    return (JSON.parse(raw) as { accessToken?: string }).accessToken ?? null;
  } catch {
    return null;
  }
}

export function mapUiRoleToApiRole(
  role: UserRole,
): 'sales_rep' | 'sales_manager' | 'marketing' | 'support' | 'crm_admin' {
  switch (role) {
    case 'Sales Representative':
      return 'sales_rep';
    case 'Sales Manager':
      return 'sales_manager';
    case 'Marketing User':
      return 'marketing';
    case 'Support User':
      return 'support';
    case 'CRM Administrator':
      return 'crm_admin';
  }
}

export function mapApiRoleToUiRole(
  role: 'sales_rep' | 'sales_manager' | 'marketing' | 'support' | 'crm_admin',
): UserRole {
  switch (role) {
    case 'sales_rep':
      return 'Sales Representative';
    case 'sales_manager':
      return 'Sales Manager';
    case 'marketing':
      return 'Marketing User';
    case 'support':
      return 'Support User';
    case 'crm_admin':
      return 'CRM Administrator';
  }
}

export interface AuthApiResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: 'sales_rep' | 'sales_manager' | 'marketing' | 'support' | 'crm_admin';
  };
  accessToken: string;
  refreshToken: string;
}

async function fetchWithFallback<T>(url: string, fallback: T): Promise<T> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const token = getAccessToken();
    const res = await fetch(url, {
      signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    clearTimeout(timeoutId);
    if (!res.ok) return fallback;
    const json = (await res.json()) as { data?: T } | T;
    if (json && typeof json === 'object' && 'data' in json && json.data !== undefined) {
      return json.data;
    }
    return json as T;
  } catch {
    return fallback;
  }
}

export const crmApi = {
  auth: {
    async login(email: string, password: string): Promise<AuthApiResponse> {
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
      } catch {
        throw new Error('Unable to reach authentication server.');
      }

      const json = (await res.json().catch(() => ({}))) as {
        data?: AuthApiResponse;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || 'Invalid email or password.');
      }

      return json.data;
    },

    async signup(payload: {
      name: string;
      email: string;
      password: string;
      role: UserRole;
    }): Promise<AuthApiResponse> {
      let res: Response;
      try {
        res = await fetch(`${API_BASE}/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: payload.name,
            email: payload.email,
            password: payload.password,
            role: mapUiRoleToApiRole(payload.role),
          }),
        });
      } catch {
        throw new Error('Unable to reach authentication server.');
      }

      const json = (await res.json().catch(() => ({}))) as {
        data?: AuthApiResponse;
        error?: { message?: string };
      };

      if (!res.ok || !json.data) {
        throw new Error(
          json.error?.message || 'Unable to create account. Please verify your details.',
        );
      }

      return json.data;
    },

    async logout(refreshToken: string): Promise<void> {
      try {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // offline logout fallback
      }
    },
  },

  getDashboardMetrics: (): Promise<DashboardMetrics> =>
    fetchWithFallback(`${API_BASE}/dashboard/metrics`, DASHBOARD_METRICS),

  getLeads: (): Promise<Lead[]> =>
    fetchWithFallback(`${API_BASE}/leads`, INITIAL_LEADS),

  getContacts: (): Promise<Contact[]> =>
    fetchWithFallback(`${API_BASE}/contacts`, INITIAL_CONTACTS),

  getCompanies: (): Promise<Company[]> =>
    fetchWithFallback(`${API_BASE}/companies`, INITIAL_COMPANIES),

  getOpportunities: (): Promise<Opportunity[]> =>
    fetchWithFallback(`${API_BASE}/opportunities`, INITIAL_OPPORTUNITIES),

  getPipelines: (): Promise<
    Array<{
      id: string;
      name: string;
      stages: Array<{ id: string; name: string; position: number; probability: number }>;
    }>
  > => fetchWithFallback(`${API_BASE}/pipelines`, []),

  async transitionOpportunityStage(
    opportunityId: string,
    payload: { stageId: string; expectedVersion?: number },
  ): Promise<{ id: string; stageId: string; probability: number; version: number } | null> {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/opportunities/${opportunityId}/stage`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        if (res.status === 409) {
          throw new Error(json.error?.message || 'Opportunity was modified concurrently.');
        }
        return null;
      }
      const json = (await res.json()) as {
        data?: { id: string; stageId: string; probability: number; version: number };
      };
      return json.data ?? null;
    } catch (err) {
      if (err instanceof Error && err.message.includes('concurrently')) {
        throw err;
      }
      return null;
    }
  },

  async convertLead(
    leadId: string,
    payload: { opportunityTitle: string; amount?: number; closeDate?: string },
  ): Promise<{ ok: boolean; offlineFallback?: boolean }> {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/leads/${leadId}/convert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        if (res.status === 409) {
          const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
          throw new Error(json.error?.message || 'Lead has already been converted.');
        }
        return { ok: true, offlineFallback: true };
      }
      return { ok: true, offlineFallback: false };
    } catch (err) {
      if (err instanceof Error && err.message.includes('converted')) {
        throw err;
      }
      return { ok: true, offlineFallback: true };
    }
  },

  async createImport(payload: {
    fileName: string;
    csvText?: string;
    totalRows?: number;
    validRows?: number;
    duplicateRows?: number;
    errorRows?: number;
    idempotencyKey: string;
  }): Promise<{
    totalRows: number;
    validRows: number;
    duplicateRows: number;
    errorRows: number;
    offlineFallback?: boolean;
  }> {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/imports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        return {
          totalRows: payload.totalRows ?? 3,
          validRows: payload.validRows ?? 1,
          duplicateRows: payload.duplicateRows ?? 1,
          errorRows: payload.errorRows ?? 1,
          offlineFallback: true,
        };
      }
      const json = (await res.json()) as {
        data?: {
          totalRows: number;
          validRows: number;
          duplicateRows: number;
          errorRows: number;
        };
      };
      return json.data
        ? { ...json.data, offlineFallback: false }
        : {
            totalRows: payload.totalRows ?? 3,
            validRows: payload.validRows ?? 1,
            duplicateRows: payload.duplicateRows ?? 1,
            errorRows: payload.errorRows ?? 1,
            offlineFallback: true,
          };
    } catch {
      return {
        totalRows: payload.totalRows ?? 3,
        validRows: payload.validRows ?? 1,
        duplicateRows: payload.duplicateRows ?? 1,
        errorRows: payload.errorRows ?? 1,
        offlineFallback: true,
      };
    }
  },

  getActivities: (): Promise<Activity[]> =>
    fetchWithFallback(`${API_BASE}/activities`, INITIAL_ACTIVITIES),

  async queryCopilot(
    prompt: string,
    _role: UserRole,
    signal?: AbortSignal,
  ): Promise<{ answer: string; citations: CopilotCitation[]; provider: string }> {
    if (!isAiEnabled()) {
      return buildDeterministicCopilotResponse(prompt);
    }

    try {
      const token = getAccessToken();
      const res = await fetch(`${API_BASE}/ai/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ prompt }),
        signal,
      });

      if (!res.ok) {
        return buildDeterministicCopilotResponse(prompt);
      }

      const json = (await res.json()) as {
        data?: {
          answer: string;
          citations: CopilotCitation[];
          provider: string;
        };
      };

      if (!json.data) {
        return buildDeterministicCopilotResponse(prompt);
      }

      return json.data;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      return buildDeterministicCopilotResponse(prompt);
    }
  },
};

export function buildDeterministicCopilotResponse(prompt: string): {
  answer: string;
  citations: CopilotCitation[];
  provider: string;
} {
  const lower = prompt.toLowerCase();

  if (lower.includes('stalled') || lower.includes('deal')) {
    return {
      answer:
        'You have 2 high-value opportunities requiring attention:\n\n' +
        '1. **Apex BioTech Multi-Lab Rollout** ($96,000, Proposal) has been in stage for 14 days. Next step: send SOC2 Type II & pricing tiers to Marcus Vance.\n' +
        '2. **Northstar Enterprise Renewal & Expansion** ($142,000, Negotiation) closes Dec 30. Next step: finalize MSA redlines with Elena Rostova.',
      citations: [
        {
          recordType: 'opportunity',
          recordId: 'opp-102',
          title: 'Apex BioTech Multi-Lab Rollout',
          href: '/pipeline',
        },
        {
          recordType: 'opportunity',
          recordId: 'opp-101',
          title: 'Northstar Enterprise Renewal',
          href: '/pipeline',
        },
      ],
      provider: 'local-fallback',
    };
  }

  if (lower.includes('email') || lower.includes('follow-up') || lower.includes('draft')) {
    return {
      answer:
        'Here is a concise follow-up draft for **Elena Rostova** (Northstar Logistics):\n\n' +
        'Subject: Finalizing MSA Redlines — Northstar Enterprise Renewal\n\n' +
        'Hi Elena,\nThank you for reviewing the updated terms today. I have attached the clean MSA copy reflecting our agreed SLAs. Let us know if legal is ready for signature ahead of December 30.\n\nBest regards,\nJordan Blake',
      citations: [
        {
          recordType: 'contact',
          recordId: 'cont-01',
          title: 'Elena Rostova — Northstar Logistics',
          href: '/contacts',
        },
      ],
      provider: 'local-fallback',
    };
  }

  if (lower.includes('lead') || lower.includes('score')) {
    return {
      answer:
        'Your highest-scoring active leads right now are:\n\n' +
        '• **Elena Rostova** (Northstar Logistics) — Score **92/100** ($142,000 est.)\n' +
        '• **Marcus Vance** (Apex BioTech) — Score **86/100** ($96,000 est.)\n' +
        '• **Priya Nair** (Lumina Cloud) — Score **78/100** ($64,000 est.)',
      citations: [
        {
          recordType: 'lead',
          recordId: 'lead-01',
          title: 'Elena Rostova (Score 92)',
          href: '/leads',
        },
        {
          recordType: 'lead',
          recordId: 'lead-02',
          title: 'Marcus Vance (Score 86)',
          href: '/leads',
        },
      ],
      provider: 'local-fallback',
    };
  }

  return {
    answer:
      'Based on your active CRM workspace, total pipeline value stands at **$1,845,000** ($1,124,000 weighted) with **7 tasks due today**. Ask me to summarize stalled deals, draft a follow-up email, or prioritize your top leads.',
    citations: [
      {
        recordType: 'company',
        recordId: 'comp-01',
        title: 'Northstar Logistics',
        href: '/companies',
      },
    ],
    provider: 'local-fallback',
  };
}
