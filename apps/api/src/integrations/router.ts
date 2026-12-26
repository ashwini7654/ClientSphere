import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { SEED_IDS, store } from '../db/store';
import { authenticate } from '../middleware/auth';
import { AppError, sendOk } from '../utils/http';

export const integrationsRouter = Router();

const WEBHOOK_SECRET = process.env.WEBHOOK_SIGNING_SECRET || 'clientsphere_webhook_dev_secret';
const processedWebhookIds = new Set<string>();

const emailSandboxSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1).max(255),
  body: z.string().min(1).max(5000),
  consentGranted: z.boolean(),
  idempotencyKey: z.string().min(4).max(120),
});

const calendarSandboxSchema = z.object({
  title: z.string().min(2).max(255),
  attendees: z.array(z.string().email()).min(1).max(20),
  startTime: z.string().min(10),
  endTime: z.string().min(10),
  consentGranted: z.boolean(),
  idempotencyKey: z.string().min(4).max(120),
  opportunityId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
});

const telephonyWebhookSchema = z.object({
  callId: z.string().min(3),
  from: z.string().min(3),
  to: z.string().min(3),
  durationSeconds: z.number().int().min(0),
  outcome: z.enum(['connected', 'voicemail', 'missed']),
});

const leadCaptureSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  companyName: z.string().min(2).max(255),
  source: z.string().default('External Web Form'),
  consentOptIn: z.boolean().default(true),
  idempotencyKey: z.string().min(4).max(120),
});

export function signWebhookPayload(payload: string): string {
  return crypto.createHmac('sha256', WEBHOOK_SECRET).update(payload).digest('hex');
}

integrationsRouter.get('/status', authenticate, (_req, res) => {
  sendOk(_req, res, {
    adapters: [
      { id: 'email_sandbox', status: 'connected', mode: 'sandbox' },
      { id: 'calendar_sandbox', status: 'connected', mode: 'sandbox' },
      { id: 'telephony_webhook', status: 'connected', signatureRequired: true },
      { id: 'external_lead_capture', status: 'connected', idempotencyEnabled: true },
    ],
  });
});

integrationsRouter.post('/email/send', authenticate, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = emailSandboxSchema.parse(req.body);
    if (!body.consentGranted) {
      throw new AppError(403, 'CONSENT_REQUIRED', 'Recipient communication consent is required.');
    }

    const dedupKey = `email:${auth.organizationId}:${body.idempotencyKey}`;
    if (processedWebhookIds.has(dedupKey)) {
      sendOk(req, res, { status: 'deduplicated', idempotencyKey: body.idempotencyKey });
      return;
    }

    processedWebhookIds.add(dedupKey);
    const activity = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      type: 'Email' as const,
      subject: body.subject,
      summary: `Sandbox email queued to ${body.to}`,
      occurredAt: new Date().toISOString(),
    };
    if (isPgEnabled()) {
      await pgRepo.createActivity(activity);
    } else {
      store.activities.unshift(activity);
    }

    sendOk(req, res, {
      status: 'queued_sandbox',
      to: body.to,
      idempotencyKey: body.idempotencyKey,
    }, 201);
  } catch (err) {
    next(err);
  }
});

integrationsRouter.post('/calendar/events', authenticate, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = calendarSandboxSchema.parse(req.body);
    if (!body.consentGranted) {
      throw new AppError(403, 'CONSENT_REQUIRED', 'Attendee calendar invite consent is required.');
    }

    const dedupKey = `calendar:${auth.organizationId}:${body.idempotencyKey}`;
    if (processedWebhookIds.has(dedupKey)) {
      sendOk(req, res, { status: 'deduplicated', idempotencyKey: body.idempotencyKey });
      return;
    }

    processedWebhookIds.add(dedupKey);
    const eventId = crypto.randomUUID();
    const activity = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      type: 'Meeting' as const,
      subject: body.title,
      summary: `Sandbox calendar invite (${body.startTime} - ${body.endTime}) for ${body.attendees.join(', ')}`,
      contactId: body.contactId,
      opportunityId: body.opportunityId,
      occurredAt: new Date().toISOString(),
    };
    if (isPgEnabled()) {
      await pgRepo.createActivity(activity);
    } else {
      store.activities.unshift(activity);
    }

    sendOk(
      req,
      res,
      {
        status: 'scheduled_sandbox',
        eventId,
        title: body.title,
        attendees: body.attendees,
        idempotencyKey: body.idempotencyKey,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

integrationsRouter.post('/telephony/webhook', async (req, res, next) => {
  try {
    const signature = req.header('x-webhook-signature') || '';
    const raw = JSON.stringify(req.body);
    const expected = signWebhookPayload(raw);

    if (!signature || signature !== expected) {
      throw new AppError(401, 'INVALID_SIGNATURE', 'Webhook signature verification failed.');
    }

    const body = telephonyWebhookSchema.parse(req.body);
    const dedupKey = `call:${body.callId}`;
    if (processedWebhookIds.has(dedupKey)) {
      sendOk(req, res, { status: 'duplicate_ignored', callId: body.callId });
      return;
    }

    processedWebhookIds.add(dedupKey);
    const activity = {
      id: crypto.randomUUID(),
      organizationId: SEED_IDS.orgPrimary,
      ownerId: SEED_IDS.userManager,
      type: 'Call' as const,
      subject: `Telephony Call (${body.outcome})`,
      summary: `Call ${body.callId} from ${body.from} to ${body.to} (${body.durationSeconds}s)`,
      occurredAt: new Date().toISOString(),
    };
    if (isPgEnabled()) {
      await pgRepo.createActivity(activity);
    } else {
      store.activities.unshift(activity);
    }

    sendOk(req, res, { recorded: true, callId: body.callId }, 201);
  } catch (err) {
    next(err);
  }
});

integrationsRouter.post('/lead-capture', async (req, res, next) => {
  try {
    const body = leadCaptureSchema.parse(req.body);
    if (!body.consentOptIn) {
      throw new AppError(400, 'CONSENT_REQUIRED', 'Lead capture requires opt-in consent.');
    }

    const dedupKey = `leadcap:${body.idempotencyKey}`;
    if (processedWebhookIds.has(dedupKey)) {
      sendOk(req, res, { status: 'duplicate_ignored', idempotencyKey: body.idempotencyKey });
      return;
    }

    processedWebhookIds.add(dedupKey);
    const leadInput = {
      id: crypto.randomUUID(),
      organizationId: SEED_IDS.orgPrimary,
      ownerId: SEED_IDS.userRep,
      teamId: SEED_IDS.teamEnterprise,
      name: body.name,
      email: body.email.toLowerCase(),
      companyName: body.companyName,
      title: 'Inbound Lead',
      source: body.source,
      status: 'New' as const,
      estimatedValue: 25000,
      aiScore: 65,
      convertedOpportunityId: null,
    };

    if (isPgEnabled()) {
      await pgRepo.createLead(leadInput, SEED_IDS.userRep, req.correlationId);
    } else {
      store.leads.unshift({ ...leadInput, createdAt: new Date().toISOString() });
    }

    sendOk(req, res, { captured: true, leadId: leadInput.id }, 201);
  } catch (err) {
    next(err);
  }
});

export function resetIntegrationDedup(): void {
  processedWebhookIds.clear();
}
