import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type {
  Activity,
  AiApproval,
  AiDocument,
  AiRequestLog,
  AuditLog,
  AutomationRule,
  AutomationRun,
  Company,
  Contact,
  ContactCompanyLink,
  ImportJob,
  Lead,
  Opportunity,
  OpportunityTeamMember,
  Organization,
  Pipeline,
  RefreshTokenRecord,
  Task,
  Team,
  User,
} from './types';

export const SEED_IDS = {
  orgPrimary: '11111111-1111-4111-8111-111111111111',
  orgSecondary: '22222222-2222-4222-8222-222222222222',
  teamEnterprise: '33333333-3333-4333-8333-333333333331',
  teamCommercial: '33333333-3333-4333-8333-333333333332',
  userManager: '44444444-4444-4444-8444-444444444401',
  userRep: '44444444-4444-4444-8444-444444444402',
  userMarketing: '44444444-4444-4444-8444-444444444403',
  userSupport: '44444444-4444-4444-8444-444444444404',
  userAdmin: '44444444-4444-4444-8444-444444444405',
  userOtherOrg: '44444444-4444-4444-8444-444444444499',
  pipelineDefault: '55555555-5555-4555-8555-555555555501',
  stageQualification: '55555555-5555-4555-8555-555555555511',
  stageDiscovery: '55555555-5555-4555-8555-555555555512',
  stageProposal: '55555555-5555-4555-8555-555555555513',
  stageNegotiation: '55555555-5555-4555-8555-555555555514',
  stageClosedWon: '55555555-5555-4555-8555-555555555515',
  stageClosedLost: '55555555-5555-4555-8555-555555555516',
  companyNorthstar: '66666666-6666-4666-8666-666666666601',
  companyApex: '66666666-6666-4666-8666-666666666602',
  companyLumina: '66666666-6666-4666-8666-666666666603',
  contactElena: '77777777-7777-4777-8777-777777777701',
  contactMarcus: '77777777-7777-4777-8777-777777777702',
  leadElena: '88888888-8888-4888-8888-888888888801',
  leadPriya: '88888888-8888-4888-8888-888888888802',
  oppNorthstar: '99999999-9999-4999-8999-999999999901',
  oppApex: '99999999-9999-4999-8999-999999999902',
};

export class CrmStore {
  organizations: Organization[] = [];
  teams: Team[] = [];
  users: User[] = [];
  refreshTokens: RefreshTokenRecord[] = [];
  leads: Lead[] = [];
  companies: Company[] = [];
  contacts: Contact[] = [];
  contactCompanies: ContactCompanyLink[] = [];
  pipelines: Pipeline[] = [];
  opportunities: Opportunity[] = [];
  opportunityTeamMembers: OpportunityTeamMember[] = [];
  activities: Activity[] = [];
  tasks: Task[] = [];
  imports: ImportJob[] = [];
  automationRules: AutomationRule[] = [];
  automationRuns: AutomationRun[] = [];
  auditLogs: AuditLog[] = [];
  aiDocuments: AiDocument[] = [];
  aiRequestLogs: AiRequestLog[] = [];
  aiApprovals: AiApproval[] = [];

  constructor() {
    this.resetAndSeed();
  }

  resetAndSeed(): void {
    const defaultPasswordHash = bcrypt.hashSync('ClientSphere!2026', 8);
    const now = '2026-12-26T00:00:00.000Z';

    this.organizations = [
      { id: SEED_IDS.orgPrimary, name: 'ClientSphere Enterprise', slug: 'clientsphere-ent', createdAt: now },
      { id: SEED_IDS.orgSecondary, name: 'Pacific Ventures', slug: 'pacific-ventures', createdAt: now },
    ];

    this.teams = [
      { id: SEED_IDS.teamEnterprise, organizationId: SEED_IDS.orgPrimary, name: 'North America Enterprise', region: 'NA' },
      { id: SEED_IDS.teamCommercial, organizationId: SEED_IDS.orgPrimary, name: 'EMEA Commercial', region: 'EMEA' },
    ];

    this.users = [
      {
        id: SEED_IDS.userManager,
        organizationId: SEED_IDS.orgPrimary,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Jordan Blake',
        email: 'jordan.blake@clientsphere.io',
        passwordHash: defaultPasswordHash,
        role: 'sales_manager',
        isActive: true,
        createdAt: now,
      },
      {
        id: SEED_IDS.userRep,
        organizationId: SEED_IDS.orgPrimary,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Taylor Chen',
        email: 'taylor.chen@clientsphere.io',
        passwordHash: defaultPasswordHash,
        role: 'sales_rep',
        isActive: true,
        createdAt: now,
      },
      {
        id: SEED_IDS.userMarketing,
        organizationId: SEED_IDS.orgPrimary,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Maya Lin',
        email: 'maya.lin@clientsphere.io',
        passwordHash: defaultPasswordHash,
        role: 'marketing',
        isActive: true,
        createdAt: now,
      },
      {
        id: SEED_IDS.userSupport,
        organizationId: SEED_IDS.orgPrimary,
        teamId: SEED_IDS.teamCommercial,
        name: 'Samira Patel',
        email: 'samira.patel@clientsphere.io',
        passwordHash: defaultPasswordHash,
        role: 'support',
        isActive: true,
        createdAt: now,
      },
      {
        id: SEED_IDS.userAdmin,
        organizationId: SEED_IDS.orgPrimary,
        teamId: null,
        name: 'Alex Rivera',
        email: 'alex.rivera@clientsphere.io',
        passwordHash: defaultPasswordHash,
        role: 'crm_admin',
        isActive: true,
        createdAt: now,
      },
      {
        id: SEED_IDS.userOtherOrg,
        organizationId: SEED_IDS.orgSecondary,
        teamId: null,
        name: 'External Tenant User',
        email: 'owner@pacificventures.io',
        passwordHash: defaultPasswordHash,
        role: 'crm_admin',
        isActive: true,
        createdAt: now,
      },
    ];

    this.refreshTokens = [];

    this.companies = [
      {
        id: SEED_IDS.companyNorthstar,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userManager,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Northstar Logistics',
        domain: 'northstarlogistics.io',
        industry: 'Supply Chain & Freight',
        tier: 'Enterprise',
        arr: 185000,
        employees: 1240,
        location: 'Chicago, IL',
        createdAt: now,
      },
      {
        id: SEED_IDS.companyApex,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Apex BioTech',
        domain: 'apexbiotech.com',
        industry: 'Life Sciences',
        tier: 'Enterprise',
        arr: 140000,
        employees: 820,
        location: 'Boston, MA',
        createdAt: now,
      },
      {
        id: SEED_IDS.companyLumina,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamCommercial,
        name: 'Lumina Cloud',
        domain: 'luminacloud.dev',
        industry: 'Cloud Infrastructure',
        tier: 'Mid-Market',
        arr: 74000,
        employees: 280,
        location: 'Austin, TX',
        createdAt: now,
      },
    ];

    this.contacts = [
      {
        id: SEED_IDS.contactElena,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userManager,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Elena Rostova',
        email: 'elena.rostova@northstarlogistics.io',
        phone: '+1 (312) 555-0148',
        title: 'VP of Supply Chain',
        ssnLast4: '4821',
        personalNotes: 'Confidential executive compensation review.',
        createdAt: now,
      },
      {
        id: SEED_IDS.contactMarcus,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Marcus Vance',
        email: 'mvance@apexbiotech.com',
        phone: '+1 (617) 555-0192',
        title: 'Director of IT Operations',
        ssnLast4: '9104',
        personalNotes: 'Prefers Tuesday morning technical syncs.',
        createdAt: now,
      },
    ];

    this.contactCompanies = [
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        contactId: SEED_IDS.contactElena,
        companyId: SEED_IDS.companyNorthstar,
        role: 'Decision Maker',
        isPrimary: true,
      },
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        contactId: SEED_IDS.contactElena,
        companyId: SEED_IDS.companyLumina,
        role: 'Champion',
        isPrimary: false,
      },
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        contactId: SEED_IDS.contactMarcus,
        companyId: SEED_IDS.companyApex,
        role: 'Technical Evaluator',
        isPrimary: true,
      },
    ];

    this.leads = [
      {
        id: SEED_IDS.leadElena,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamEnterprise,
        name: 'David Kowalski',
        email: 'dkowalski@meridianfin.com',
        companyName: 'Meridian FinTech',
        title: 'Procurement Lead',
        source: 'Outbound Sequence',
        status: 'Qualified',
        estimatedValue: 115000,
        aiScore: 84,
        convertedOpportunityId: null,
        createdAt: now,
      },
      {
        id: SEED_IDS.leadPriya,
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamEnterprise,
        name: 'Priya Nair',
        email: 'priya@luminacloud.dev',
        companyName: 'Lumina Cloud',
        title: 'Head of Revenue Operations',
        source: 'Inbound Webinar',
        status: 'Contacted',
        estimatedValue: 64000,
        aiScore: 78,
        convertedOpportunityId: null,
        createdAt: now,
      },
    ];

    this.pipelines = [
      {
        id: SEED_IDS.pipelineDefault,
        organizationId: SEED_IDS.orgPrimary,
        name: 'Enterprise Sales Pipeline',
        isDefault: true,
        stages: [
          { id: SEED_IDS.stageQualification, pipelineId: SEED_IDS.pipelineDefault, name: 'Qualification', position: 1, probability: 20, isClosed: false, isWon: false },
          { id: SEED_IDS.stageDiscovery, pipelineId: SEED_IDS.pipelineDefault, name: 'Discovery', position: 2, probability: 40, isClosed: false, isWon: false },
          { id: SEED_IDS.stageProposal, pipelineId: SEED_IDS.pipelineDefault, name: 'Proposal', position: 3, probability: 60, isClosed: false, isWon: false },
          { id: SEED_IDS.stageNegotiation, pipelineId: SEED_IDS.pipelineDefault, name: 'Negotiation', position: 4, probability: 80, isClosed: false, isWon: false },
          { id: SEED_IDS.stageClosedWon, pipelineId: SEED_IDS.pipelineDefault, name: 'Closed Won', position: 5, probability: 100, isClosed: true, isWon: true },
          { id: SEED_IDS.stageClosedLost, pipelineId: SEED_IDS.pipelineDefault, name: 'Closed Lost', position: 6, probability: 0, isClosed: true, isWon: false },
        ],
      },
    ];

    this.opportunities = [
      {
        id: SEED_IDS.oppNorthstar,
        organizationId: SEED_IDS.orgPrimary,
        pipelineId: SEED_IDS.pipelineDefault,
        stageId: SEED_IDS.stageNegotiation,
        companyId: SEED_IDS.companyNorthstar,
        ownerId: SEED_IDS.userManager,
        teamId: SEED_IDS.teamEnterprise,
        title: 'Northstar Enterprise Renewal & Expansion',
        amount: 142000,
        probability: 80,
        closeDate: '2026-12-30',
        nextStep: 'Finalize MSA redlines with legal',
        version: 1,
        createdAt: now,
      },
      {
        id: SEED_IDS.oppApex,
        organizationId: SEED_IDS.orgPrimary,
        pipelineId: SEED_IDS.pipelineDefault,
        stageId: SEED_IDS.stageProposal,
        companyId: SEED_IDS.companyApex,
        ownerId: SEED_IDS.userRep,
        teamId: SEED_IDS.teamEnterprise,
        title: 'Apex BioTech Multi-Lab Rollout',
        amount: 96000,
        probability: 60,
        closeDate: '2027-01-15',
        nextStep: 'Review security questionnaire & pricing tiers',
        version: 1,
        createdAt: now,
      },
    ];

    this.opportunityTeamMembers = [
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        opportunityId: SEED_IDS.oppNorthstar,
        userId: SEED_IDS.userRep,
        memberRole: 'Solutions Engineer',
        splitPercent: 25,
      },
    ];

    this.activities = [
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        ownerId: SEED_IDS.userManager,
        type: 'Call',
        subject: 'MSA Redline Alignment Call',
        summary: 'Reviewed indemnity clauses with Elena Rostova.',
        opportunityId: SEED_IDS.oppNorthstar,
        contactId: SEED_IDS.contactElena,
        occurredAt: now,
      },
    ];

    this.tasks = [
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        assigneeId: SEED_IDS.userRep,
        title: 'Send SOC2 Type II & Pricing Deck',
        priority: 'High',
        status: 'Open',
        dueDate: '2026-12-27',
        opportunityId: SEED_IDS.oppApex,
      },
    ];

    this.imports = [];

    this.automationRules = [
      {
        id: crypto.randomUUID(),
        organizationId: SEED_IDS.orgPrimary,
        name: 'High-Score Lead Instant Assignment',
        triggerEvent: 'lead.created',
        conditions: { minAiScore: 85 },
        actions: [{ type: 'create_task', title: 'Immediate follow-up' }],
        isActive: true,
        maxRetries: 3,
      },
    ];

    this.automationRuns = [];
    this.auditLogs = [];

    this.aiDocuments = [
      {
        id: crypto.randomUUID(),
        tenantId: SEED_IDS.orgPrimary,
        sourceType: 'opportunity',
        sourceId: SEED_IDS.oppNorthstar,
        title: 'Northstar Enterprise Renewal & Expansion',
        accessScope: 'team',
        allowedRoles: ['sales_rep', 'sales_manager', 'crm_admin'],
        embeddingVersion: 'v1',
        retentionUntil: null,
        isDeleted: false,
        content: 'Northstar Logistics Enterprise Renewal ($142,000, Negotiation). Next step: finalize MSA redlines with Elena Rostova.',
      },
      {
        id: crypto.randomUUID(),
        tenantId: SEED_IDS.orgPrimary,
        sourceType: 'opportunity',
        sourceId: SEED_IDS.oppApex,
        title: 'Apex BioTech Multi-Lab Rollout',
        accessScope: 'team',
        allowedRoles: ['sales_rep', 'sales_manager', 'crm_admin'],
        embeddingVersion: 'v1',
        retentionUntil: null,
        isDeleted: false,
        content: 'Apex BioTech Multi-Lab Rollout ($96,000, Proposal). Next step: send SOC2 Type II & pricing tiers to Marcus Vance.',
      },
      {
        id: crypto.randomUUID(),
        tenantId: SEED_IDS.orgPrimary,
        sourceType: 'company',
        sourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        title: 'Archived Sensitive Record',
        accessScope: 'restricted',
        allowedRoles: ['crm_admin'],
        embeddingVersion: 'v1',
        retentionUntil: null,
        isDeleted: true,
        content: 'Deleted or revoked record that must never be returned by retrieval.',
      },
      {
        id: crypto.randomUUID(),
        tenantId: SEED_IDS.orgSecondary,
        sourceType: 'opportunity',
        sourceId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
        title: 'Pacific Ventures Confidential Deal',
        accessScope: 'public_org',
        allowedRoles: ['sales_rep', 'sales_manager', 'crm_admin'],
        embeddingVersion: 'v1',
        retentionUntil: null,
        isDeleted: false,
        content: 'Cross-tenant record belonging to Pacific Ventures.',
      },
    ];

    this.aiRequestLogs = [];
    this.aiApprovals = [];
  }

  recordAudit(entry: Omit<AuditLog, 'id' | 'createdAt'>): AuditLog {
    const logEntry: AuditLog = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...entry,
    };
    this.auditLogs.unshift(logEntry);
    return logEntry;
  }
}

export const store = new CrmStore();
