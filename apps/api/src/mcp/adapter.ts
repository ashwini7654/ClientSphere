import crypto from 'node:crypto';
import { store } from '../db/store';
import type { UserRole } from '../db/types';
import type { AuthContext } from '../middleware/auth';
import { AppError } from '../utils/http';

export interface McpToolDefinition {
  name: string;
  mode: 'read' | 'write';
  description: string;
  allowedRoles: UserRole[];
  timeoutMs: number;
  inputSchema: Record<string, unknown>;
}

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'crm.search_records',
    mode: 'read',
    description: 'Search authorized CRM leads and opportunities within the caller tenant.',
    allowedRoles: ['sales_rep', 'sales_manager', 'marketing', 'support', 'crm_admin'],
    timeoutMs: 3000,
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', minLength: 1, maxLength: 200 },
      },
    },
  },
  {
    name: 'crm.get_opportunity_summary',
    mode: 'read',
    description: 'Retrieve structured summary of a specific opportunity.',
    allowedRoles: ['sales_rep', 'sales_manager', 'crm_admin'],
    timeoutMs: 3000,
    inputSchema: {
      type: 'object',
      required: ['opportunityId'],
      properties: {
        opportunityId: { type: 'string' },
      },
    },
  },
  {
    name: 'crm.create_followup_task',
    mode: 'write',
    description: 'Create a follow-up task (requires explicit approval and idempotencyKey).',
    allowedRoles: ['sales_rep', 'sales_manager', 'crm_admin'],
    timeoutMs: 5000,
    inputSchema: {
      type: 'object',
      required: ['title', 'dueDate'],
      properties: {
        title: { type: 'string', minLength: 2, maxLength: 255 },
        dueDate: { type: 'string' },
      },
    },
  },
  {
    name: 'crm.draft_email',
    mode: 'write',
    description: 'Create a grounded email draft activity (requires explicit approval and idempotencyKey).',
    allowedRoles: ['sales_rep', 'sales_manager', 'marketing', 'crm_admin'],
    timeoutMs: 5000,
    inputSchema: {
      type: 'object',
      required: ['subject', 'body'],
      properties: {
        subject: { type: 'string', minLength: 2 },
        body: { type: 'string', minLength: 2 },
      },
    },
  },
];

const mcpWriteIdempotency = new Map<string, unknown>();

export function invokeMcpTool(
  auth: AuthContext,
  params: {
    toolName: string;
    arguments: Record<string, unknown>;
    approved?: boolean;
    idempotencyKey?: string;
    correlationId: string;
  },
): unknown {
  const tool = MCP_TOOLS.find((t) => t.name === params.toolName);
  if (!tool) {
    throw new AppError(403, 'TOOL_NOT_ALLOWED', `Tool '${params.toolName}' is not in the MCP allowlist.`);
  }

  if (!tool.allowedRoles.includes(auth.role)) {
    throw new AppError(403, 'FORBIDDEN', `Role '${auth.role}' is not authorized for tool '${tool.name}'.`);
  }

  if (tool.mode === 'write') {
    if (!params.approved) {
      throw new AppError(403, 'APPROVAL_REQUIRED', 'Write tools require explicit human approval.');
    }
    if (!params.idempotencyKey) {
      throw new AppError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Write tools require an idempotencyKey.');
    }
    const dedup = `${auth.organizationId}:${tool.name}:${params.idempotencyKey}`;
    if (mcpWriteIdempotency.has(dedup)) {
      return mcpWriteIdempotency.get(dedup);
    }

    let result: unknown;
    if (tool.name === 'crm.create_followup_task') {
      const title = String(params.arguments.title ?? '').trim();
      const dueDate = String(params.arguments.dueDate ?? '2026-12-30');
      if (title.length < 2) {
        throw new AppError(400, 'INVALID_TOOL_ARGS', 'Task title must be at least 2 characters.');
      }
      const task = {
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        assigneeId: auth.userId,
        title,
        priority: 'High' as const,
        status: 'Open' as const,
        dueDate,
      };
      store.tasks.unshift(task);
      result = { created: true, task };
    } else {
      const subject = String(params.arguments.subject ?? '').trim();
      const body = String(params.arguments.body ?? '').trim();
      if (!subject || !body) {
        throw new AppError(400, 'INVALID_TOOL_ARGS', 'Subject and body are required.');
      }
      const activity = {
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        ownerId: auth.userId,
        type: 'Email' as const,
        subject: `Draft: ${subject}`,
        summary: body.slice(0, 240),
        occurredAt: new Date().toISOString(),
      };
      store.activities.unshift(activity);
      result = { drafted: true, activity };
    }

    mcpWriteIdempotency.set(dedup, result);
    store.recordAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'mcp_tool',
      entityId: tool.name,
      action: 'write_tool_executed',
      afterDiff: { idempotencyKey: params.idempotencyKey },
      correlationId: params.correlationId,
    });
    return result;
  }

  // Read-only tools
  if (tool.name === 'crm.search_records') {
    const q = String(params.arguments.query ?? '').toLowerCase();
    const opps = store.opportunities
      .filter((o) => o.organizationId === auth.organizationId && o.title.toLowerCase().includes(q))
      .map((o) => ({ id: o.id, title: o.title, amount: o.amount }));
    const leads = store.leads
      .filter(
        (l) =>
          l.organizationId === auth.organizationId &&
          (l.name.toLowerCase().includes(q) || l.companyName.toLowerCase().includes(q)),
      )
      .map((l) => ({ id: l.id, name: l.name, companyName: l.companyName }));
    return { opportunities: opps, leads };
  }

  const oppId = String(params.arguments.opportunityId ?? '');
  const opp = store.opportunities.find(
    (o) => o.id === oppId && o.organizationId === auth.organizationId,
  );
  if (!opp) {
    throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
  }
  return {
    id: opp.id,
    title: opp.title,
    amount: opp.amount,
    probability: opp.probability,
    nextStep: opp.nextStep,
  };
}
