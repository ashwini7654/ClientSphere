import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { store } from '../db/store';
import { authenticate, canAccessRecord } from '../middleware/auth';
import { AppError, parsePagination, sendOk, sendPaginated } from '../utils/http';

export const leadsRouter = Router();
leadsRouter.use(authenticate);

const createLeadSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  companyName: z.string().min(2).max(255),
  title: z.string().max(150).default(''),
  source: z.string().max(100).default('Inbound'),
  status: z.enum(['New', 'Contacted', 'Qualified', 'Unqualified']).default('New'),
  estimatedValue: z.number().min(0).default(0),
  aiScore: z.number().int().min(0).max(100).default(50),
});

const updateLeadSchema = createLeadSchema.partial();

const convertLeadSchema = z.object({
  opportunityTitle: z.string().min(2).max(255),
  amount: z.number().min(0).optional(),
  closeDate: z.string().min(4).default('2027-02-15'),
});

leadsRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { page, limit, offset } = parsePagination(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase() : undefined;

    const source = isPgEnabled()
      ? await pgRepo.listLeads(auth.organizationId, { status, search })
      : store.leads.filter((lead) => {
          if (status && lead.status !== status) return false;
          if (
            search &&
            !lead.name.toLowerCase().includes(search) &&
            !lead.companyName.toLowerCase().includes(search) &&
            !lead.email.toLowerCase().includes(search)
          ) {
            return false;
          }
          return true;
        });

    const visible = source.filter((lead) => canAccessRecord(auth, lead));
    sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
  } catch (err) {
    next(err);
  }
});

leadsRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createLeadSchema.parse(req.body);
    const leadInput = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      teamId: auth.teamId,
      ...body,
      convertedOpportunityId: null,
    };

    if (isPgEnabled()) {
      const lead = await pgRepo.createLead(leadInput, auth.userId, req.correlationId);
      sendOk(req, res, lead, 201);
      return;
    }

    const lead = { ...leadInput, createdAt: new Date().toISOString() };
    store.leads.unshift(lead);
    store.recordAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'lead',
      entityId: lead.id,
      action: 'create',
      afterDiff: { name: lead.name, status: lead.status },
      correlationId: req.correlationId,
    });
    sendOk(req, res, lead, 201);
  } catch (err) {
    next(err);
  }
});

leadsRouter.patch('/:id', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = updateLeadSchema.parse(req.body);

    if (isPgEnabled()) {
      const existing = await pgRepo.findLeadById(req.params.id);
      if (!existing || !canAccessRecord(auth, existing)) {
        throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
      }
      const updated = await pgRepo.updateLead(existing.id, body, auth.userId, req.correlationId);
      sendOk(req, res, updated);
      return;
    }

    const lead = store.leads.find((l) => l.id === req.params.id);
    if (!lead || !canAccessRecord(auth, lead)) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }
    Object.assign(lead, body);
    sendOk(req, res, lead);
  } catch (err) {
    next(err);
  }
});

leadsRouter.post('/:id/convert', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = convertLeadSchema.parse(req.body);

    if (isPgEnabled()) {
      const existing = await pgRepo.findLeadById(req.params.id);
      if (!existing || !canAccessRecord(auth, existing)) {
        throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
      }
      const result = await pgRepo.convertLeadTransactional({
        leadId: existing.id,
        organizationId: auth.organizationId,
        actorId: auth.userId,
        teamId: auth.teamId,
        opportunityTitle: body.opportunityTitle,
        amount: body.amount,
        closeDate: body.closeDate,
        correlationId: req.correlationId,
      });
      sendOk(req, res, result, 201);
      return;
    }

    const lead = store.leads.find((l) => l.id === req.params.id);
    if (!lead || !canAccessRecord(auth, lead)) {
      throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
    }
    if (lead.status === 'Converted' || lead.convertedOpportunityId) {
      throw new AppError(409, 'ALREADY_CONVERTED', 'Lead has already been converted.');
    }
    const pipeline = store.pipelines.find((p) => p.organizationId === auth.organizationId);
    if (!pipeline || pipeline.stages.length === 0) {
      throw new AppError(422, 'NO_PIPELINE', 'No active pipeline configured for organization.');
    }
    const initialStage = pipeline.stages[0];

    // Transactional unit: find/create Company, find/create Contact, link M2M, create Opportunity
    const domain = lead.email.split('@')[1]?.toLowerCase() || `${lead.companyName.toLowerCase().replace(/\s+/g, '')}.com`;
    let company = store.companies.find(
      (c) => c.organizationId === auth.organizationId && c.domain.toLowerCase() === domain,
    );
    const createdCompany = !company;
    if (!company) {
      company = {
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        ownerId: auth.userId,
        teamId: auth.teamId,
        name: lead.companyName,
        domain,
        industry: 'Technology',
        tier: 'Mid-Market',
        arr: 0,
        employees: 100,
        location: 'Remote',
        createdAt: new Date().toISOString(),
      };
      store.companies.push(company);
    }

    let contact = store.contacts.find(
      (c) => c.organizationId === auth.organizationId && c.email.toLowerCase() === lead.email.toLowerCase(),
    );
    const createdContact = !contact;
    if (!contact) {
      contact = {
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        ownerId: auth.userId,
        teamId: auth.teamId,
        name: lead.name,
        email: lead.email.toLowerCase(),
        phone: '',
        title: lead.title,
        createdAt: new Date().toISOString(),
      };
      store.contacts.push(contact);
    }

    const existingLink = store.contactCompanies.find(
      (cc) => cc.contactId === contact.id && cc.companyId === company.id,
    );
    if (!existingLink) {
      store.contactCompanies.push({
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        contactId: contact.id,
        companyId: company.id,
        role: 'Champion',
        isPrimary: true,
      });
    }

    const opportunity = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      pipelineId: pipeline.id,
      stageId: initialStage.id,
      companyId: company.id,
      ownerId: auth.userId,
      teamId: auth.teamId,
      title: body.opportunityTitle,
      amount: body.amount ?? lead.estimatedValue,
      probability: initialStage.probability,
      closeDate: body.closeDate,
      nextStep: 'Schedule discovery call',
      version: 1,
      createdAt: new Date().toISOString(),
    };
    store.opportunities.unshift(opportunity);

    lead.status = 'Converted';
    lead.convertedOpportunityId = opportunity.id;

    store.recordAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'lead',
      entityId: lead.id,
      action: 'convert',
      afterDiff: {
        companyId: company.id,
        contactId: contact.id,
        opportunityId: opportunity.id,
      },
      correlationId: req.correlationId,
    });

    sendOk(
      req,
      res,
      {
        lead,
        company,
        contact,
        opportunity,
        createdCompany,
        createdContact,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});
