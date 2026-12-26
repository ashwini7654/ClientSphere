import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { resetAutomationIdempotency } from '../automation/engine';
import { SEED_IDS, store } from '../db/store';

const app = createApp();

async function loginAs(email: string): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: 'ClientSphere!2026' });
  expect(res.status).toBe(200);
  return res.body.data.accessToken as string;
}

describe('CRM Edge Cases & Integrity Boundaries', () => {
  beforeEach(() => {
    store.resetAndSeed();
    resetAutomationIdempotency();
  });

  it('rejects duplicate contact creation with 409', async () => {
    const token = await loginAs('jordan.blake@clientsphere.io');
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Elena Duplicate',
        email: 'elena.rostova@northstarlogistics.io',
        phone: '+13125550148',
        title: 'VP',
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_CONTACT');
  });

  it('maintains multi-company relationship integrity and supports unlinking', async () => {
    const token = await loginAs('jordan.blake@clientsphere.io');

    const unlinkRes = await request(app)
      .delete(`/api/v1/contacts/${SEED_IDS.contactElena}/companies/${SEED_IDS.companyLumina}`)
      .set('Authorization', `Bearer ${token}`);
    expect(unlinkRes.status).toBe(200);
    expect(unlinkRes.body.data.unlinked).toBe(true);

    const contactsRes = await request(app)
      .get('/api/v1/contacts')
      .set('Authorization', `Bearer ${token}`);
    const elena = contactsRes.body.data.find((c: { id: string }) => c.id === SEED_IDS.contactElena);
    expect(elena.affiliations).toHaveLength(1);
  });

  it('enforces team visibility boundaries between commercial and enterprise teams', async () => {
    const supportToken = await loginAs('samira.patel@clientsphere.io');
    const managerToken = await loginAs('jordan.blake@clientsphere.io');

    // Support user is in teamCommercial; cannot see teamEnterprise-owned Apex opportunity
    const supportOpps = await request(app)
      .get('/api/v1/opportunities')
      .set('Authorization', `Bearer ${supportToken}`);
    expect(supportOpps.status).toBe(200);
    expect(supportOpps.body.data).toHaveLength(0);

    // Manager in same org sees all org opportunities
    const managerOpps = await request(app)
      .get('/api/v1/opportunities')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(managerOpps.status).toBe(200);
    expect(managerOpps.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('detects optimistic-concurrency stage conflicts with 409', async () => {
    const token = await loginAs('jordan.blake@clientsphere.io');

    const first = await request(app)
      .patch(`/api/v1/opportunities/${SEED_IDS.oppNorthstar}/stage`)
      .set('Authorization', `Bearer ${token}`)
      .send({ stageId: SEED_IDS.stageClosedWon, expectedVersion: 1 });
    expect(first.status).toBe(200);

    const stale = await request(app)
      .patch(`/api/v1/opportunities/${SEED_IDS.oppNorthstar}/stage`)
      .set('Authorization', `Bearer ${token}`)
      .send({ stageId: SEED_IDS.stageNegotiation, expectedVersion: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');
  });

  it('rejects malformed import payloads with 400 and enforces idempotency', async () => {
    const token = await loginAs('taylor.chen@clientsphere.io');

    const malformed = await request(app)
      .post('/api/v1/imports')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: 'a', totalRows: 0, validRows: -1 });
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    const valid1 = await request(app)
      .post('/api/v1/imports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fileName: 'leads_q1.csv',
        totalRows: 10,
        validRows: 9,
        duplicateRows: 1,
        errorRows: 0,
        idempotencyKey: 'imp-q1-001',
      });
    expect(valid1.status).toBe(201);

    const valid2 = await request(app)
      .post('/api/v1/imports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fileName: 'leads_q1.csv',
        totalRows: 10,
        validRows: 9,
        duplicateRows: 1,
        errorRows: 0,
        idempotencyKey: 'imp-q1-001',
      });
    expect(valid2.status).toBe(200);
    expect(valid2.body.data.id).toBe(valid1.body.data.id);
  });
});
