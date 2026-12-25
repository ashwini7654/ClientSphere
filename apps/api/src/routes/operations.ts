import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { dispatchAutomationEvent } from '../automation/engine';
import { store } from '../db/store';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError, parsePagination, sendOk, sendPaginated } from '../utils/http';

export const importsRouter = Router();
export const automationsRouter = Router();
export const auditLogsRouter = Router();

importsRouter.use(authenticate);
automationsRouter.use(authenticate);
auditLogsRouter.use(authenticate);

const createImportSchema = z.object({
  fileName: z.string().min(3).max(255),
  totalRows: z.number().int().min(1),
  validRows: z.number().int().min(0),
  duplicateRows: z.number().int().min(0).default(0),
  errorRows: z.number().int().min(0).default(0),
  idempotencyKey: z.string().min(4).max(120),
});

const createAutomationSchema = z.object({
  name: z.string().min(2).max(200),
  triggerEvent: z.string().min(2).max(120),
  conditions: z.record(z.unknown()).default({}),
  actions: z.array(z.record(z.unknown())).min(1),
});

importsRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const items = store.imports.filter((i) => i.organizationId === auth.organizationId);
  sendOk(req, res, items);
});

importsRouter.post('/', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createImportSchema.parse(req.body);
    const existing = store.imports.find(
      (i) => i.organizationId === auth.organizationId && i.idempotencyKey === body.idempotencyKey,
    );
    if (existing) {
      sendOk(req, res, existing, 200);
      return;
    }

    const job = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      uploadedBy: auth.userId,
      status: 'Completed' as const,
      ...body,
      createdAt: new Date().toISOString(),
    };
    store.imports.unshift(job);
    sendOk(req, res, job, 201);
  } catch (err) {
    next(err);
  }
});

automationsRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const rules = store.automationRules.filter((r) => r.organizationId === auth.organizationId);
  const runs = store.automationRuns.filter((r) => r.organizationId === auth.organizationId);
  sendOk(req, res, { rules, runs });
});

automationsRouter.post('/', requireRoles('sales_manager', 'crm_admin'), (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createAutomationSchema.parse(req.body);
    const rule = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ...body,
      isActive: true,
      maxRetries: 3,
    };
    store.automationRules.unshift(rule);
    sendOk(req, res, rule, 201);
  } catch (err) {
    next(err);
  }
});

automationsRouter.patch('/:id/toggle', requireRoles('sales_manager', 'crm_admin'), (req, res, next) => {
  try {
    const auth = req.auth!;
    const rule = store.automationRules.find(
      (r) => r.id === req.params.id && r.organizationId === auth.organizationId,
    );
    if (!rule) {
      throw new AppError(404, 'NOT_FOUND', 'Automation rule not found.');
    }
    rule.isActive = !rule.isActive;
    sendOk(req, res, rule);
  } catch (err) {
    next(err);
  }
});

const triggerSchema = z.object({
  trigger: z.enum(['lead.created', 'opportunity.stage_changed', 'task.overdue', 'import.completed']),
  entityId: z.string().min(1),
  payload: z.record(z.unknown()).default({}),
  idempotencyKey: z.string().min(2),
  depth: z.number().int().min(0).default(0),
});

automationsRouter.post('/trigger', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = triggerSchema.parse(req.body);
    const runs = await dispatchAutomationEvent({
      organizationId: auth.organizationId,
      trigger: body.trigger,
      entityId: body.entityId,
      payload: body.payload,
      idempotencyKey: body.idempotencyKey,
      depth: body.depth,
    });
    sendOk(req, res, { runs });
  } catch (err) {
    next(err);
  }
});

auditLogsRouter.get('/', requireRoles('sales_manager', 'crm_admin'), (req, res) => {
  const auth = req.auth!;
  const { page, limit, offset } = parsePagination(req);
  const items = store.auditLogs.filter((l) => l.organizationId === auth.organizationId);
  sendPaginated(req, res, items.slice(offset, offset + limit), items.length, page, limit);
});
