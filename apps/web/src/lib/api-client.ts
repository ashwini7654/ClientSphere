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
const INTELLIGENCE_BASE =
  process.env.NEXT_PUBLIC_INTELLIGENCE_URL || 'http://localhost:8000/api/v1';

export function isAiEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AI_ENABLED !== 'false';
}

async function fetchWithFallback<T>(url: string, fallback: T): Promise<T> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export const crmApi = {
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

  getActivities: (): Promise<Activity[]> =>
    fetchWithFallback(`${API_BASE}/activities`, INITIAL_ACTIVITIES),

  async queryCopilot(
    prompt: string,
    role: UserRole,
    signal?: AbortSignal,
  ): Promise<{ answer: string; citations: CopilotCitation[]; provider: string }> {
    if (!isAiEnabled()) {
      return buildDeterministicCopilotResponse(prompt);
    }

    try {
      const res = await fetch(`${INTELLIGENCE_BASE}/copilot/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, role }),
        signal,
      });

      if (!res.ok) {
        return buildDeterministicCopilotResponse(prompt);
      }

      const data = (await res.json()) as {
        answer: string;
        citations: Array<{
          record_type: 'opportunity' | 'lead' | 'contact' | 'company';
          record_id: string;
          title: string;
          href: string;
        }>;
        provider: string;
      };

      return {
        answer: data.answer,
        provider: data.provider,
        citations: data.citations.map((c) => ({
          recordType: c.record_type,
          recordId: c.record_id,
          title: c.title,
          href: c.href,
        })),
      };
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
