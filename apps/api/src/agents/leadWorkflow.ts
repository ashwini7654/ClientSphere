import crypto from 'node:crypto';
import { retrieveAuthorizedDocuments } from '../ai/retrieval';
import { store } from '../db/store';
import type { AuthContext } from '../middleware/auth';
import { AppError } from '../utils/http';

export type WorkflowNode =
  | 'classify'
  | 'retrieve_context'
  | 'draft_plan'
  | 'await_approval'
  | 'executed'
  | 'escalated';

export interface AgentWorkflowState {
  runId: string;
  tenantId: string;
  leadId: string;
  requestedBy: string;
  currentNode: WorkflowNode;
  iterations: number;
  maxIterations: number;
  classification: 'high_priority' | 'standard' | 'low_fit';
  contextTitles: string[];
  proposedPlan: string;
  approvalId: string | null;
  history: Array<{ node: WorkflowNode; timestamp: string; detail: string }>;
}

const workflowCheckpoints = new Map<string, AgentWorkflowState>();

function assertWorkflowPermission(auth: AuthContext): void {
  if (!['sales_rep', 'sales_manager', 'crm_admin'].includes(auth.role)) {
    throw new AppError(403, 'FORBIDDEN', 'Role is not permitted to run lead qualification agent.');
  }
}

export async function startLeadQualificationWorkflow(
  auth: AuthContext,
  leadId: string,
): Promise<AgentWorkflowState> {
  assertWorkflowPermission(auth);

  const lead = store.leads.find(
    (l) => l.id === leadId && l.organizationId === auth.organizationId,
  );
  if (!lead) {
    throw new AppError(404, 'NOT_FOUND', 'Lead not found in workspace.');
  }

  const runId = crypto.randomUUID();
  const state: AgentWorkflowState = {
    runId,
    tenantId: auth.organizationId,
    leadId: lead.id,
    requestedBy: auth.userId,
    currentNode: 'classify',
    iterations: 0,
    maxIterations: 5,
    classification: 'standard',
    contextTitles: [],
    proposedPlan: '',
    approvalId: null,
    history: [],
  };

  // Node 1: classify
  state.iterations += 1;
  state.classification =
    lead.aiScore >= 80 ? 'high_priority' : lead.aiScore >= 60 ? 'standard' : 'low_fit';
  state.history.push({
    node: 'classify',
    timestamp: new Date().toISOString(),
    detail: `Classified as ${state.classification} (score ${lead.aiScore})`,
  });

  // Node 2: retrieve_context
  state.currentNode = 'retrieve_context';
  state.iterations += 1;
  const docs = await retrieveAuthorizedDocuments(auth, `${lead.companyName} ${lead.name}`, 3);
  state.contextTitles = docs.map((d) => d.title);
  state.history.push({
    node: 'retrieve_context',
    timestamp: new Date().toISOString(),
    detail: `Retrieved ${docs.length} authorized records`,
  });

  // Node 3: draft_plan
  state.currentNode = 'draft_plan';
  state.iterations += 1;
  state.proposedPlan =
    `Schedule discovery call with ${lead.name} (${lead.companyName}) and create follow-up task.`;
  state.history.push({
    node: 'draft_plan',
    timestamp: new Date().toISOString(),
    detail: 'Drafted grounded outreach plan',
  });

  // Node 4: await_approval (human-in-the-loop checkpoint)
  state.currentNode = 'await_approval';
  state.iterations += 1;
  const approvalId = crypto.randomUUID();
  state.approvalId = approvalId;
  store.aiApprovals.unshift({
    id: approvalId,
    tenantId: auth.organizationId,
    requestedBy: auth.userId,
    approvedBy: null,
    toolName: 'propose_stage_update',
    proposedAction: {
      workflowRunId: runId,
      leadId: lead.id,
      plan: state.proposedPlan,
    },
    decision: 'pending',
    decidedAt: null,
    createdAt: new Date().toISOString(),
  });
  state.history.push({
    node: 'await_approval',
    timestamp: new Date().toISOString(),
    detail: `Paused for human approval (${approvalId})`,
  });

  workflowCheckpoints.set(runId, state);
  return state;
}

export function resumeLeadQualificationWorkflow(
  auth: AuthContext,
  runId: string,
  decision: 'approved' | 'rejected',
  correlationId: string,
): AgentWorkflowState {
  const state = workflowCheckpoints.get(runId);
  if (!state || state.tenantId !== auth.organizationId) {
    throw new AppError(404, 'NOT_FOUND', 'Workflow run not found.');
  }
  if (state.currentNode !== 'await_approval') {
    throw new AppError(409, 'INVALID_STATE', 'Workflow is not awaiting approval.');
  }
  if (state.iterations >= state.maxIterations) {
    throw new AppError(422, 'MAX_ITERATIONS_EXCEEDED', 'Workflow exceeded bounded iterations.');
  }

  if (!['sales_manager', 'crm_admin'].includes(auth.role)) {
    throw new AppError(403, 'FORBIDDEN', 'Manager or Admin role required to approve workflow.');
  }

  const approval = store.aiApprovals.find((a) => a.id === state.approvalId);
  if (approval) {
    approval.decision = decision;
    approval.approvedBy = auth.userId;
    approval.decidedAt = new Date().toISOString();
  }

  state.iterations += 1;
  if (decision === 'approved') {
    state.currentNode = 'executed';
    store.tasks.unshift({
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      assigneeId: state.requestedBy,
      title: `Agent Plan: ${state.proposedPlan}`,
      priority: 'High',
      status: 'Open',
      dueDate: '2026-12-28',
    });
    state.history.push({
      node: 'executed',
      timestamp: new Date().toISOString(),
      detail: 'Approved and follow-up task created',
    });
  } else {
    state.currentNode = 'escalated';
    state.history.push({
      node: 'escalated',
      timestamp: new Date().toISOString(),
      detail: 'Rejected by reviewer and escalated',
    });
  }

  store.recordAudit({
    organizationId: auth.organizationId,
    actorId: auth.userId,
    entityType: 'agent_workflow',
    entityId: state.runId,
    action: `workflow_${state.currentNode}`,
    afterDiff: { decision, leadId: state.leadId },
    correlationId,
  });

  return state;
}

export function getWorkflowCheckpoint(
  auth: AuthContext,
  runId: string,
): AgentWorkflowState | undefined {
  const state = workflowCheckpoints.get(runId);
  if (!state || state.tenantId !== auth.organizationId) return undefined;
  return state;
}
