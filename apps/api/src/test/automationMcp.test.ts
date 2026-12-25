import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { resetAutomationIdempotency } from '../automation/engine';
import { SEED_IDS, store } from '../db/store';
import { resetIntegrationDedup, signWebhookPayload } from '../integrations/router';

const app = createApp();

async function loginAs(email: string): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'ClientSphere!2026' });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

describe('Automation Engine, Stateful Agent, Integrations & MCP', () => {
  beforeEach(() => {
    store.resetAndSeed();
    resetAutomationIdempotency();
    resetIntegrationDedup();
  });

  it('enforces automation idempotency and infinite-loop depth guards', async () => {
    const token = await loginAs('jordan.blake@clientsphere.io');

    const first = await request(app)
      .post('/api/v1/automations/trigger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        trigger: 'lead.created',
        entityId: SEED_IDS.leadElena,
        payload: { aiScore: 90, ownerId: SEED_IDS.userRep },
        idempotencyKey: 'evt-001',
        depth: 0,
      });
    expect(first.status).toBe(200);
    expect(first.body.data.runs[0].status).toBe('Success');

    // Duplicate idempotencyKey triggers loop guard
    const dup = await request(app)
      .post('/api/v1/automations/trigger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        trigger: 'lead.created',
        entityId: SEED_IDS.leadElena,
        payload: { aiScore: 90, ownerId: SEED_IDS.userRep },
        idempotencyKey: 'evt-001',
        depth: 0,
      });
    expect(dup.status).toBe(200);
    expect(dup.body.data.runs[0].status).toBe('Skipped_LoopGuard');

    // Max depth >= 3 triggers loop guard
    const deep = await request(app)
      .post('/api/v1/automations/trigger')
      .set('Authorization', `Bearer ${token}`)
      .send({
        trigger: 'lead.created',
        entityId: SEED_IDS.leadElena,
        payload: { aiScore: 90, ownerId: SEED_IDS.userRep },
        idempotencyKey: 'evt-002',
        depth: 3,
      });
    expect(deep.status).toBe(200);
    expect(deep.body.data.runs[0].status).toBe('Skipped_LoopGuard');
  });

  it('runs stateful agent workflow with checkpoint and human-in-the-loop approval', async () => {
    const repToken = await loginAs('taylor.chen@clientsphere.io');
    const managerToken = await loginAs('jordan.blake@clientsphere.io');

    const startRes = await request(app)
      .post('/api/v1/ai/workflows/lead-qualification')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ leadId: SEED_IDS.leadElena });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.currentNode).toBe('await_approval');
    expect(startRes.body.data.approvalId).toBeTruthy();

    // Rep cannot approve their own workflow
    const forbiddenResume = await request(app)
      .post(`/api/v1/ai/workflows/${startRes.body.data.runId}/resume`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({ decision: 'approved' });
    expect(forbiddenResume.status).toBe(403);

    // Manager approves and workflow transitions to executed
    const resumeRes = await request(app)
      .post(`/api/v1/ai/workflows/${startRes.body.data.runId}/resume`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ decision: 'approved' });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.currentNode).toBe('executed');
  });

  it('verifies telephony webhook signatures, email consent, and lead capture idempotency', async () => {
    const token = await loginAs('taylor.chen@clientsphere.io');

    const badSig = await request(app)
      .post('/api/v1/integrations/telephony/webhook')
      .set('x-webhook-signature', 'bad-signature')
      .send({ callId: 'c-1', from: '+13125550100', to: '+13125550148', durationSeconds: 45, outcome: 'connected' });
    expect(badSig.status).toBe(401);

    const payload = { callId: 'c-1', from: '+13125550100', to: '+13125550148', durationSeconds: 45, outcome: 'connected' };
    const sig = signWebhookPayload(JSON.stringify(payload));
    const goodSig = await request(app)
      .post('/api/v1/integrations/telephony/webhook')
      .set('x-webhook-signature', sig)
      .send(payload);
    expect(goodSig.status).toBe(201);

    const noConsent = await request(app)
      .post('/api/v1/integrations/email/send')
      .set('Authorization', `Bearer ${token}`)
      .send({ to: 'elena@northstar.io', subject: 'Hi', body: 'Hello', consentGranted: false, idempotencyKey: 'em-1' });
    expect(noConsent.status).toBe(403);

    const leadCap1 = await request(app)
      .post('/api/v1/integrations/lead-capture')
      .send({ name: 'Nina Patel', email: 'nina@acme.io', companyName: 'Acme Corp', idempotencyKey: 'lc-101' });
    expect(leadCap1.status).toBe(201);

    const leadCap2 = await request(app)
      .post('/api/v1/integrations/lead-capture')
      .send({ name: 'Nina Patel', email: 'nina@acme.io', companyName: 'Acme Corp', idempotencyKey: 'lc-101' });
    expect(leadCap2.status).toBe(200);
    expect(leadCap2.body.data.status).toBe('duplicate_ignored');
  });

  it('enforces MCP tool allowlist, read tools, and write approval contracts', async () => {
    const repToken = await loginAs('taylor.chen@clientsphere.io');

    const disallowed = await request(app)
      .post('/api/v1/mcp/invoke')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ toolName: 'system.exec_shell', arguments: { cmd: 'ls' } });
    expect(disallowed.status).toBe(403);
    expect(disallowed.body.error.code).toBe('TOOL_NOT_ALLOWED');

    const readRes = await request(app)
      .post('/api/v1/mcp/invoke')
      .set('Authorization', `Bearer ${repToken}`)
      .send({ toolName: 'crm.search_records', arguments: { query: 'Northstar' } });
    expect(readRes.status).toBe(200);
    expect(readRes.body.data.result.opportunities.length).toBeGreaterThan(0);

    const unapprovedWrite = await request(app)
      .post('/api/v1/mcp/invoke')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        toolName: 'crm.create_followup_task',
        arguments: { title: 'Follow up', dueDate: '2026-12-30' },
        approved: false,
        idempotencyKey: 'mcp-1',
      });
    expect(unapprovedWrite.status).toBe(403);

    const approvedWrite = await request(app)
      .post('/api/v1/mcp/invoke')
      .set('Authorization', `Bearer ${repToken}`)
      .send({
        toolName: 'crm.create_followup_task',
        arguments: { title: 'Follow up with Northstar', dueDate: '2026-12-30' },
        approved: true,
        idempotencyKey: 'mcp-1',
      });
    expect(approvedWrite.status).toBe(200);
    expect(approvedWrite.body.data.result.created).toBe(true);
  });
});
