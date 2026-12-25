export type UserRole =
  | 'Sales Representative'
  | 'Sales Manager'
  | 'Marketing User'
  | 'Support User'
  | 'CRM Administrator';

export interface UserSession {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  workspace: string;
  avatarInitials: string;
}

export interface LeadScoreFactor {
  label: string;
  impact: number;
  reason: string;
}

export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Unqualified';

export interface Lead {
  id: string;
  name: string;
  email: string;
  company: string;
  title: string;
  source: string;
  status: LeadStatus;
  estimatedValue: number;
  aiScore: number;
  scoreFactors: LeadScoreFactor[];
  owner: string;
  createdAt: string;
}

export type ContactCompanyRole =
  | 'Champion'
  | 'Decision Maker'
  | 'Billing'
  | 'Technical Evaluator'
  | 'Executive Sponsor';

export interface ContactAffiliation {
  companyId: string;
  companyName: string;
  role: ContactCompanyRole;
  isPrimary: boolean;
}

export interface Contact {
  id: string;
  name: string;
  email: string;
  phone: string;
  title: string;
  owner: string;
  lastContacted: string;
  affiliations: ContactAffiliation[];
}

export interface Company {
  id: string;
  name: string;
  domain: string;
  industry: string;
  tier: 'Enterprise' | 'Mid-Market' | 'Growth';
  arr: number;
  employees: number;
  location: string;
  owner: string;
}

export type OpportunityStage =
  | 'Qualification'
  | 'Discovery'
  | 'Proposal'
  | 'Negotiation'
  | 'Closed Won'
  | 'Closed Lost';

export interface OpportunityTeamMember {
  id: string;
  name: string;
  initials: string;
  role: string;
}

export interface Opportunity {
  id: string;
  title: string;
  companyId: string;
  companyName: string;
  stage: OpportunityStage;
  amount: number;
  probability: number;
  closeDate: string;
  owner: string;
  ownerInitials: string;
  team: OpportunityTeamMember[];
  daysInStage: number;
  nextStep: string;
}

export type ActivityType = 'Call' | 'Email' | 'Meeting' | 'Follow-up';

export interface Activity {
  id: string;
  type: ActivityType;
  subject: string;
  summary: string;
  relatedLabel: string;
  relatedHref: string;
  owner: string;
  timestamp: string;
  dueDate?: string;
  completed: boolean;
  priority: 'High' | 'Medium' | 'Low';
}

export interface DashboardMetrics {
  totalPipelineValue: number;
  weightedForecast: number;
  winRate: number;
  activeLeads: number;
  tasksDueToday: number;
  avgSalesCycleDays: number;
}

export interface CopilotCitation {
  recordType: 'opportunity' | 'lead' | 'contact' | 'company';
  recordId: string;
  title: string;
  href: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: CopilotCitation[];
  feedback?: 'up' | 'down' | null;
  isError?: boolean;
}
