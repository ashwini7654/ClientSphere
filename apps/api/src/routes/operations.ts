import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { dispatchAutomationEvent } from '../automation/engine';
import { enqueueAutomationEvent } from '../automation/queue';
import { env } from '../config/env';
import { pgRepo } from '../db/pgRepository';
import { getPgPool, isPgEnabled } from '../db/pool';
import { store } from '../db/store';
import { authenticate, requireRoles } from '../middleware/auth';
import { AppError, parsePagination, sendOk, sendPaginated } from '../utils/http';

export const importsRouter = Router();
export const automationsRouter = Router();
export const auditLogsRouter = Router();

importsRouter.use(authenticate);
automationsRouter.use(authenticate);
auditLogsRouter.use(authenticate);

const createImportSchema = z
  .object({
    fileName: z.string().min(3).max(255),
    csvText: z.string().min(1).optional(),
    totalRows: z.number().int().min(1).optional(),
    validRows: z.number().int().min(0).optional(),
    duplicateRows: z.number().int().min(0).default(0),
    errorRows: z.number().int().min(0).default(0),
    idempotencyKey: z.string().min(4).max(120),
  })
  .refine((d) => d.csvText !== undefined || (d.totalRows !== undefined && d.validRows !== undefined), {
    message: 'Provide either csvText or totalRows and validRows.',
  });

const createAutomationSchema = z.object({
  name: z.string().min(2).max(200),
  triggerEvent: z.string().min(2).max(120),
  conditions: z.record(z.unknown()).default({}),
  actions: z.array(z.record(z.unknown())).min(1),
});

importsRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (isPgEnabled()) {
      const pool = getPgPool()!;
      const { rows } = await pool.query(
        'SELECT * FROM imports WHERE organization_id = $1 ORDER BY created_at DESC',
        [auth.organizationId],
      );
      sendOk(
        req,
        res,
        rows.map((r) => ({
          id: String(r.id),
          organizationId: String(r.organization_id),
          uploadedBy: r.uploaded_by ? String(r.uploaded_by) : '',
          fileName: String(r.file_name),
          status: String(r.status),
          totalRows: Number(r.total_rows),
          validRows: Number(r.valid_rows),
          duplicateRows: Number(r.duplicate_rows),
          errorRows: Number(r.error_rows),
          idempotencyKey: String(r.idempotency_key),
          createdAt: new Date(String(r.created_at)).toISOString(),
        })),
      );
      return;
    }
    const items = store.imports.filter((i) => i.organizationId === auth.organizationId);
    sendOk(req, res, items);
  } catch (err) {
    next(err);
  }
});

importsRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createImportSchema.parse(req.body);

    if (isPgEnabled()) {
      const pool = getPgPool()!;
      const existingRes = await pool.query(
        'SELECT * FROM imports WHERE organization_id = $1 AND idempotency_key = $2 LIMIT 1',
        [auth.organizationId, body.idempotencyKey],
      );
      if (existingRes.rows[0]) {
        const r = existingRes.rows[0];
        sendOk(
          req,
          res,
          {
            id: String(r.id),
            organizationId: String(r.organization_id),
            uploadedBy: r.uploaded_by ? String(r.uploaded_by) : '',
            fileName: String(r.file_name),
            status: String(r.status),
            totalRows: Number(r.total_rows),
            validRows: Number(r.valid_rows),
            duplicateRows: Number(r.duplicate_rows),
            errorRows: Number(r.error_rows),
            idempotencyKey: String(r.idempotency_key),
            createdAt: new Date(String(r.created_at)).toISOString(),
          },
          200,
        );
        return;
      }
    } else {
      const existing = store.imports.find(
        (i) => i.organizationId === auth.organizationId && i.idempotencyKey === body.idempotencyKey,
      );
      if (existing) {
        sendOk(req, res, existing, 200);
        return;
      }
    }

    let totalRows = body.totalRows ?? 0;
    let validRows = body.validRows ?? 0;
    let duplicateRows = body.duplicateRows;
    let errorRows = body.errorRows;
    let analysis: unknown = undefined;

    if (body.csvText) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      try {
        const intelRes = await fetch(`${env.intelligenceUrl}/api/v1/leads/import-analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ csv_text: body.csvText }),
          signal: controller.signal,
        });
        if (!intelRes.ok) {
          throw new AppError(502, 'INTELLIGENCE_ERROR', 'Lead intelligence service returned an error.');
        }
        const report = (await intelRes.json()) as {
          total_rows: number;
          valid_count: number;
          duplicate_count: number;
          error_count: number;
        };
        totalRows = report.total_rows;
        validRows = report.valid_count;
        duplicateRows = report.duplicate_count;
        errorRows = report.error_count;
        analysis = report;
      } finally {
        clearTimeout(timeoutId);
      }
    }

    const job = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      uploadedBy: auth.userId,
      fileName: body.fileName,
      status: 'Completed' as const,
      totalRows,
      validRows,
      duplicateRows,
      errorRows,
      idempotencyKey: body.idempotencyKey,
      createdAt: new Date().toISOString(),
    };

    if (isPgEnabled()) {
      const pool = getPgPool()!;
      await pool.query(
        `INSERT INTO imports
           (id, organization_id, uploaded_by, file_name, status, total_rows, valid_rows, duplicate_rows, error_rows, idempotency_key)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          job.id,
          job.organizationId,
          job.uploadedBy,
          job.fileName,
          job.status,
          job.totalRows,
          job.validRows,
          job.duplicateRows,
          job.errorRows,
          job.idempotencyKey,
        ],
      );
    } else {
      store.imports.unshift(job);
    }

    sendOk(req, res, analysis ? { ...job, analysis } : job, 201);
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
  delayMs: z.number().int().min(0).max(86_400_000).default(0),
});

automationsRouter.post('/trigger', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = triggerSchema.parse(req.body);
    const event = {
      organizationId: auth.organizationId,
      trigger: body.trigger,
      entityId: body.entityId,
      payload: body.payload,
      idempotencyKey: body.idempotencyKey,
      depth: body.depth,
    };

    const queued = await enqueueAutomationEvent(event, body.delayMs);
    if (queued.queued) {
      sendOk(req, res, { queued: true, jobId: queued.jobId, runs: [] }, 202);
      return;
    }

    const runs = await dispatchAutomationEvent(event);
    sendOk(req, res, { queued: false, runs });
  } catch (err) {
    next(err);
  }
});

auditLogsRouter.get('/', requireRoles('sales_manager', 'crm_admin'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { page, limit, offset } = parsePagination(req);
    if (isPgEnabled()) {
      const { items, total } = await pgRepo.listAuditLogs(auth.organizationId, limit, offset);
      sendPaginated(req, res, items, total, page, limit);
      return;
    }
    const items = store.auditLogs.filter((l) => l.organizationId === auth.organizationId);
    sendPaginated(req, res, items.slice(offset, offset + limit), items.length, page, limit);
  } catch (err) {
    next(err);
  }
});
