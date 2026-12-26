import {
  ArrowRight,
  BarChart3,
  Building2,
  GitBranch,
  Kanban,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React from 'react';

const MODULES = [
  {
    title: 'Lead Scoring & Deduplication',
    description:
      'Normalize CSV imports, detect duplicate records automatically, and prioritize inbound leads with explainable scoring.',
    icon: Users,
  },
  {
    title: 'Many-to-Many Account Graph',
    description:
      'Model contacts across multiple companies with explicit buying roles, field-level redaction, and collaborative deal teams.',
    icon: Building2,
  },
  {
    title: 'Pipeline & Revenue Forecasting',
    description:
      'Track opportunities across customizable stages with optimistic concurrency, sales velocity, and weighted forecast tiers.',
    icon: Kanban,
  },
  {
    title: 'Workflow Automation Engine',
    description:
      'Execute idempotent, retry-safe triggers and delayed follow-ups with loop guards and persistent audit trails.',
    icon: GitBranch,
  },
  {
    title: 'Grounded AI Sales Copilot',
    description:
      'Ask natural-language questions over tenant-authorized CRM records with source citations and human-in-the-loop approvals.',
    icon: Sparkles,
  },
  {
    title: 'Enterprise RBAC & Auditability',
    description:
      'Enforce organization, team, and owner-level permissions server-side across every API endpoint and retrieval query.',
    icon: ShieldCheck,
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/clientsphere-logo.png"
              alt="ClientSphere logo"
              className="h-9 w-9 rounded-lg object-cover border border-slate-200"
            />
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              ClientSphere
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#modules" className="hover:text-slate-900 transition-colors">
              Platform
            </a>
            <a href="#security" className="hover:text-slate-900 transition-colors">
              Security &amp; AI
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-colors"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-white py-20 sm:py-28">
          <div className="max-w-5xl mx-auto px-6 text-center space-y-8">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
              <BarChart3 className="h-3.5 w-3.5" />
              Enterprise CRM, Pipeline &amp; Workflow Automation
            </div>

            <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-slate-900 leading-tight">
              Run your entire revenue pipeline with{' '}
              <span className="text-indigo-600">verified intelligence</span>.
            </h1>

            <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-600 leading-relaxed">
              ClientSphere unifies lead processing, multi-company relationship mapping, collaborative
              opportunity pipelines, and grounded AI workflows in one secure, auditable workspace.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
              >
                Sign in to Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>
        </section>

        {/* Core Modules */}
        <section id="modules" className="py-16 sm:py-20 border-t border-slate-100 bg-white">
          <div className="max-w-7xl mx-auto px-6 space-y-12">
            <div className="max-w-2xl space-y-3">
              <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900">
                Built for modern revenue operations
              </h2>
              <p className="text-slate-600 text-sm sm:text-base">
                Every workflow is backed by PostgreSQL transactions, strict RBAC, and bounded AI
                guardrails.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.title}
                    className="p-6 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:shadow-md transition-all space-y-3"
                  >
                    <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{mod.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{mod.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security & Governance Banner */}
        <section id="security" className="py-16 bg-slate-900 text-white">
          <div className="max-w-5xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-3 max-w-xl">
              <h2 className="text-2xl font-semibold">
                Enterprise-grade access control &amp; auditability
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Workspace access requires authenticated JWT sessions with refresh rotation. AI
                retrieval enforces tenant and role boundaries at the database layer, with human
                approval checkpoints for consequential actions.
              </p>
            </div>
            <Link
              href="/login"
              className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors"
            >
              Access Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8 bg-white">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>ClientSphere Enterprise CRM Platform</span>
          <span>Multi-Tenant PostgreSQL • pgvector • FastAPI Intelligence</span>
        </div>
      </footer>
    </div>
  );
}
