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
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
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
      const blockedEntry = {
        tenantId: auth.organizationId,
        userId: auth.userId,
        correlationId: req.correlationId,
        promptVersion: COPILOT_PROMPT_V1.version,
        model: env.llmModel,
        promptTokens: 0,
        completionTokens: 0,
        latencyMs: Date.now() - startedAt,
        status: 'blocked' as const,
      };
      if (isPgEnabled()) {
        await pgRepo.recordAiRequestLog(blockedEntry);
      } else {
        store.aiRequestLogs.push({
          id: crypto.randomUUID(),
          ...blockedEntry,
          createdAt: new Date().toISOString(),
        });
      }
      throw new AppError(
        400,
        'PROMPT_POLICY_VIOLATION',
        'Request blocked by AI safety and authorization guardrails.',
      );
    }

    const sanitizedPrompt = redactSensitiveData(body.prompt);
    const contextDocs = await retrieveAuthorizedDocuments(auth, sanitizedPrompt);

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

    const logEntry = {
      tenantId: auth.organizationId,
      userId: auth.userId,
      correlationId: req.correlationId,
      promptVersion: COPILOT_PROMPT_V1.version,
      model: result.model,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      latencyMs: Date.now() - startedAt,
      status,
    };
    if (isPgEnabled()) {
      await pgRepo.recordAiRequestLog(logEntry);
    } else {
      store.aiRequestLogs.push({
        id: crypto.randomUUID(),
        ...logEntry,
        createdAt: new Date().toISOString(),
      });
    }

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

aiRouter.get('/approvals', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const items = isPgEnabled()
      ? await pgRepo.listAiApprovals(auth.organizationId)
      : store.aiApprovals.filter((a) => a.tenantId === auth.organizationId);
    sendOk(req, res, items);
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/approvals', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = proposeApprovalSchema.parse(req.body);
    const approvalInput = {
      id: crypto.randomUUID(),
      tenantId: auth.organizationId,
      requestedBy: auth.userId,
      approvedBy: null,
      toolName: body.toolName,
      proposedAction: body.proposedAction,
      decision: 'pending' as const,
      decidedAt: null,
    };
    if (isPgEnabled()) {
      const created = await pgRepo.createAiApproval(approvalInput);
      sendOk(req, res, created, 201);
      return;
    }
    const approval = { ...approvalInput, createdAt: new Date().toISOString() };
    store.aiApprovals.unshift(approval);
    sendOk(req, res, approval, 201);
  } catch (err) {
    next(err);
  }
});

aiRouter.post(
  '/approvals/:id/decide',
  requireRoles('sales_manager', 'crm_admin'),
  async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = decideApprovalSchema.parse(req.body);

      if (isPgEnabled()) {
        const list = await pgRepo.listAiApprovals(auth.organizationId);
        const existing = list.find((a) => a.id === req.params.id);
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Approval request not found.');
        }
        if (existing.decision !== 'pending') {
          throw new AppError(409, 'ALREADY_DECIDED', 'Approval request has already been decided.');
        }
        const updated = await pgRepo.decideAiApproval(
          existing.id,
          auth.organizationId,
          auth.userId,
          body.decision,
        );
        sendOk(req, res, updated);
        return;
      }

      const approval = store.aiApprovals.find(
        (a) => a.id === req.params.id && a.tenantId === auth.organizationId,
      );
      if (!approval) {
        throw new AppError(404, 'NOT_FOUND', 'Approval request not found.');
      }
      if (approval.decision !== 'pending') {
        throw new AppError(409, 'ALREADY_DECIDED', 'Approval request has already been decided.');
      }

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

aiRouter.post('/workflows/lead-qualification', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = startWorkflowSchema.parse(req.body);
    const state = await startLeadQualificationWorkflow(auth, body.leadId);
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
