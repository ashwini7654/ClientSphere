export type UserRole =
  | 'sales_rep'
  | 'sales_manager'
  | 'marketing'
  | 'support'
  | 'crm_admin';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
}

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  region: string;
}

export interface User {
  id: string;
  organizationId: string;
  teamId: string | null;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  revokedAt: string | null;
}

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Unqualified' | 'Converted';

export interface Lead {
  id: string;
  organizationId: string;
  ownerId: string;
  teamId: string | null;
  name: string;
  email: string;
  companyName: string;
  title: string;
  source: string;
  status: LeadStatus;
  estimatedValue: number;
  aiScore: number;
  convertedOpportunityId: string | null;
  createdAt: string;
}

export interface Company {
  id: string;
  organizationId: string;
  ownerId: string;
  teamId: string | null;
  name: string;
  domain: string;
  industry: string;
  tier: 'Enterprise' | 'Mid-Market' | 'Growth';
  arr: number;
  employees: number;
  location: string;
  createdAt: string;
}

export type ContactCompanyRole =
  | 'Champion'
  | 'Decision Maker'
  | 'Billing'
  | 'Technical Evaluator'
  | 'Executive Sponsor';

export interface Contact {
  id: string;
  organizationId: string;
  ownerId: string;
  teamId: string | null;
  name: string;
  email: string;
  phone: string;
  title: string;
  ssnLast4?: string;
  personalNotes?: string;
  createdAt: string;
}

export interface ContactCompanyLink {
  id: string;
  organizationId: string;
  contactId: string;
  companyId: string;
  role: ContactCompanyRole;
  isPrimary: boolean;
}

export interface PipelineStage {
  id: string;
  pipelineId: string;
  name: string;
  position: number;
  probability: number;
  isClosed: boolean;
  isWon: boolean;
}

export interface Pipeline {
  id: string;
  organizationId: string;
  name: string;
  isDefault: boolean;
  stages: PipelineStage[];
}

export interface OpportunityTeamMember {
  id: string;
  organizationId: string;
  opportunityId: string;
  userId: string;
  memberRole: string;
  splitPercent: number;
}

export interface Opportunity {
  id: string;
  organizationId: string;
  pipelineId: string;
  stageId: string;
  companyId: string;
  ownerId: string;
  teamId: string | null;
  title: string;
  amount: number;
  probability: number;
  closeDate: string;
  nextStep: string;
  version: number;
  createdAt: string;
}

export interface Activity {
  id: string;
  organizationId: string;
  ownerId: string;
  type: 'Call' | 'Email' | 'Meeting' | 'Note';
  subject: string;
  summary: string;
  leadId?: string;
  contactId?: string;
  opportunityId?: string;
  occurredAt: string;
}

export interface Task {
  id: string;
  organizationId: string;
  assigneeId: string;
  title: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'In Progress' | 'Completed';
  dueDate: string;
  opportunityId?: string;
}

export interface ImportJob {
  id: string;
  organizationId: string;
  uploadedBy: string;
  fileName: string;
  status: 'Pending' | 'Validating' | 'Completed' | 'Failed';
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  errorRows: number;
  idempotencyKey: string;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  organizationId: string;
  name: string;
  triggerEvent: string;
  conditions: Record<string, unknown>;
  actions: Array<Record<string, unknown>>;
  isActive: boolean;
  maxRetries: number;
}

export interface AutomationRun {
  id: string;
  organizationId: string;
  ruleId: string;
  entityId: string;
  status: 'Success' | 'Failed' | 'Skipped_LoopGuard';
  retryCount: number;
  executedAt: string;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  actorId: string;
  entityType: string;
  entityId: string;
  action: string;
  beforeDiff?: Record<string, unknown> | null;
  afterDiff?: Record<string, unknown> | null;
  correlationId: string;
  createdAt: string;
}

export interface AiDocument {
  id: string;
  tenantId: string;
  sourceType: 'opportunity' | 'lead' | 'contact' | 'company';
  sourceId: string;
  title: string;
  accessScope: 'public_org' | 'team' | 'owner_only' | 'restricted';
  allowedRoles: UserRole[];
  embeddingVersion: string;
  retentionUntil: string | null;
  isDeleted: boolean;
  content: string;
}

export interface AiRequestLog {
  id: string;
  tenantId: string;
  userId: string;
  correlationId: string;
  promptVersion: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  status: 'success' | 'blocked' | 'fallback' | 'error';
  createdAt: string;
}

export interface AiApproval {
  id: string;
  tenantId: string;
  requestedBy: string;
  approvedBy: string | null;
  toolName: string;
  proposedAction: Record<string, unknown>;
  decision: 'pending' | 'approved' | 'rejected';
  decidedAt: string | null;
  createdAt: string;
}
