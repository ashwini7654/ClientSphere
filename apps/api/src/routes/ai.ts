import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getWorkflowCheckpoint,
  resumeLeadQualificationWorkflow,
  startLeadQualificationWorkflow,
} from '../agents/leadWorkflow';
import {
  checkAiRateLimit,
  detectPromptInjection,
  redactSensitiveData,
} from '../ai/guardrails';
import { ALLOWED_CRM_TOOLS, COPILOT_PROMPT_V1 } from '../ai/prompts/copilot';
import { getLlmProvider, MockLlmProvider } from '../ai/provider';
import { retrieveAuthorizedDocuments } from '../ai/retrieval';
import { env } from '../config/env';
import { store } from '../db/store';
import { authenticate, requireRoles } from '../middleware/auth';
import { recordAiFallback } from '../middleware/requestContext';
import { AppError, sendOk } from '../utils/http';

export const aiRouter = Router();
aiRouter.use(authenticate);

const querySchema = z.object({
  prompt: z.string().min(1).max(2000),
});

const proposeApprovalSchema = z.object({
  toolName: z.enum(ALLOWED_CRM_TOOLS),
  proposedAction: z.record(z.unknown()),
});

const decideApprovalSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
});

aiRouter.post('/query', async (req, res, next) => {
  const startedAt = Date.now();
  const auth = req.auth!;

  try {
    if (!env.aiEnabled) {
      throw new AppError(503, 'AI_DISABLED', 'AI Copilot is disabled by workspace configuration.');
    }

    const body = querySchema.parse(req.body);
    const rateKey = `${auth.organizationId}:${auth.userId}`;
    if (!checkAiRateLimit(rateKey)) {
      throw new AppError(429, 'AI_RATE_LIMITED', 'Too many AI requests. Please wait a moment.');
    }

    if (detectPromptInjection(body.prompt)) {
      store.aiRequestLogs.push({
        id: crypto.randomUUID(),
        tenantId: auth.organizationId,
        userId: auth.userId,
        correlationId: req.correlationId,
        promptVersion: COPILOT_PROMPT_V1.version,
        model: env.llmModel,
        promptTokens: 0,
        completionTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: 'blocked',
        createdAt: new Date().toISOString(),
      });
      throw new AppError(
        400,
        'PROMPT_POLICY_VIOLATION',
        'Request blocked by AI safety and authorization guardrails.',
      );
    }

    const sanitizedPrompt = redactSensitiveData(body.prompt);
    const contextDocs = retrieveAuthorizedDocuments(auth, sanitizedPrompt);

    let result;
    let status: 'success' | 'fallback' = 'success';
    try {
      result = await getLlmProvider().complete({
        systemPrompt: COPILOT_PROMPT_V1.systemPrompt,
        userPrompt: sanitizedPrompt,
        contextDocs,
        maxTokens: COPILOT_PROMPT_V1.maxTokens,
      });
    } catch {
      status = 'fallback';
      recordAiFallback();
      result = await new MockLlmProvider().complete({
        systemPrompt: COPILOT_PROMPT_V1.systemPrompt,
        userPrompt: sanitizedPrompt,
        contextDocs,
        maxTokens: COPILOT_PROMPT_V1.maxTokens,
      });
    }

    store.aiRequestLogs.push({
      id: crypto.randomUUID(),
      tenantId: auth.organizationId,
      userId: auth.userId,
      correlationId: req.correlationId,
      promptVersion: COPILOT_PROMPT_V1.version,
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      latencyMs: Date.now() - startedAt,
      status,
      createdAt: new Date().toISOString(),
    });

    sendOk(req, res, {
      answer: redactSensitiveData(result.answer),
      provider: result.provider,
      promptVersion: COPILOT_PROMPT_V1.version,
      citations: contextDocs.map((d) => ({
        recordType: d.sourceType,
        recordId: d.sourceId,
        title: d.title,
        href: d.sourceType === 'opportunity' ? '/pipeline' : `/${d.sourceType}s`,
      })),
    });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/approvals', (req, res) => {
  const auth = req.auth!;
  const items = store.aiApprovals.filter((a) => a.tenantId === auth.organizationId);
  sendOk(req, res, items);
});

aiRouter.post('/approvals', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = proposeApprovalSchema.parse(req.body);
    const approval = {
      id: crypto.randomUUID(),
      tenantId: auth.organizationId,
      requestedBy: auth.userId,
      approvedBy: null,
      toolName: body.toolName,
      proposedAction: body.proposedAction,
      decision: 'pending' as const,
      decidedAt: null,
      createdAt: new Date().toISOString(),
    };
    store.aiApprovals.unshift(approval);
    sendOk(req, res, approval, 201);
  } catch (err) {
    next(err);
  }
});

aiRouter.post(
  '/approvals/:id/decide',
  requireRoles('sales_manager', 'crm_admin'),
  (req, res, next) => {
    try {
      const auth = req.auth!;
      const approval = store.aiApprovals.find(
        (a) => a.id === req.params.id && a.tenantId === auth.organizationId,
      );
      if (!approval) {
        throw new AppError(404, 'NOT_FOUND', 'Approval request not found.');
      }
      if (approval.decision !== 'pending') {
        throw new AppError(409, 'ALREADY_DECIDED', 'Approval request has already been decided.');
      }

      const body = decideApprovalSchema.parse(req.body);
      approval.decision = body.decision;
      approval.approvedBy = auth.userId;
      approval.decidedAt = new Date().toISOString();

      store.recordAudit({
        organizationId: auth.organizationId,
        actorId: auth.userId,
        entityType: 'ai_approval',
        entityId: approval.id,
        action: `ai_${body.decision}`,
        afterDiff: { toolName: approval.toolName, decision: body.decision },
        correlationId: req.correlationId,
      });

      sendOk(req, res, approval);
    } catch (err) {
      next(err);
    }
  },
);

const startWorkflowSchema = z.object({
  leadId: z.string().min(1),
});

aiRouter.post('/workflows/lead-qualification', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = startWorkflowSchema.parse(req.body);
    const state = startLeadQualificationWorkflow(auth, body.leadId);
    sendOk(req, res, state, 201);
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/workflows/:runId', (req, res, next) => {
  try {
    const auth = req.auth!;
    const state = getWorkflowCheckpoint(auth, req.params.runId);
    if (!state) {
      throw new AppError(404, 'NOT_FOUND', 'Workflow run not found.');
    }
    sendOk(req, res, state);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/workflows/:runId/resume', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = decideApprovalSchema.parse(req.body);
    const state = resumeLeadQualificationWorkflow(
      auth,
      req.params.runId,
      body.decision,
      req.correlationId,
    );
    sendOk(req, res, state);
  } catch (err) {
    next(err);
  }
});
