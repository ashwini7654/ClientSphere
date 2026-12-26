import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { store } from '../db/store';
import { authenticate, canAccessRecord, redactContactFields } from '../middleware/auth';
import { AppError, parsePagination, sendOk, sendPaginated } from '../utils/http';

export const contactsRouter = Router();
export const companiesRouter = Router();

contactsRouter.use(authenticate);
companiesRouter.use(authenticate);

const createContactSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  phone: z.string().max(60).default(''),
  title: z.string().max(150).default(''),
});

const linkCompanySchema = z.object({
  companyId: z.string().uuid(),
  role: z.enum([
    'Champion',
    'Decision Maker',
    'Billing',
    'Technical Evaluator',
    'Executive Sponsor',
  ]),
  isPrimary: z.boolean().default(false),
});

const createCompanySchema = z.object({
  name: z.string().min(2).max(255),
  domain: z.string().min(3).max(255),
  industry: z.string().max(150).default('Technology'),
  tier: z.enum(['Enterprise', 'Mid-Market', 'Growth']).default('Mid-Market'),
  arr: z.number().min(0).default(0),
  employees: z.number().int().min(0).default(50),
  location: z.string().max(200).default(''),
});

contactsRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { page, limit, offset } = parsePagination(req);

    if (isPgEnabled()) {
      const { contacts, affiliations } = await pgRepo.listContacts(auth.organizationId);
      const visible = contacts
        .filter((c) => canAccessRecord(auth, c))
        .map((c) => ({
          ...redactContactFields(c, auth.role),
          affiliations: affiliations.filter((cc) => cc.contactId === c.id),
        }));
      sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
      return;
    }

    const visible = store.contacts
      .filter((c) => canAccessRecord(auth, c))
      .map((c) => ({
        ...redactContactFields(c, auth.role),
        affiliations: store.contactCompanies
          .filter((cc) => cc.contactId === c.id)
          .map((cc) => {
            const comp = store.companies.find((co) => co.id === cc.companyId);
            return {
              ...cc,
              companyName: comp?.name ?? 'Unknown',
            };
          }),
      }));

    sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
  } catch (err) {
    next(err);
  }
});

contactsRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createContactSchema.parse(req.body);
    const contactInput = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      teamId: auth.teamId,
      ...body,
      email: body.email.toLowerCase(),
    };

    if (isPgEnabled()) {
      const created = await pgRepo.createContact(contactInput);
      sendOk(req, res, redactContactFields(created, auth.role), 201);
      return;
    }

    if (
      store.contacts.some(
        (c) =>
          c.organizationId === auth.organizationId &&
          c.email.toLowerCase() === body.email.toLowerCase(),
      )
    ) {
      throw new AppError(409, 'DUPLICATE_CONTACT', 'Contact with this email already exists.');
    }
    const contact = { ...contactInput, createdAt: new Date().toISOString() };
    store.contacts.unshift(contact);
    sendOk(req, res, redactContactFields(contact, auth.role), 201);
  } catch (err) {
    next(err);
  }
});

contactsRouter.post('/:id/companies', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = linkCompanySchema.parse(req.body);

    if (isPgEnabled()) {
      const contact = await pgRepo.findContactById(req.params.id);
      if (!contact || !canAccessRecord(auth, contact)) {
        throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
      }
      const company = await pgRepo.findCompanyById(body.companyId);
      if (!company || company.organizationId !== auth.organizationId) {
        throw new AppError(404, 'NOT_FOUND', 'Company not found.');
      }
      const result = await pgRepo.linkContactCompany({
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        contactId: contact.id,
        companyId: company.id,
        role: body.role,
        isPrimary: body.isPrimary,
      });
      sendOk(req, res, result.link, result.created ? 201 : 200);
      return;
    }

    const contact = store.contacts.find((c) => c.id === req.params.id);
    if (!contact || !canAccessRecord(auth, contact)) {
      throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
    }
    const company = store.companies.find((c) => c.id === body.companyId);
    if (!company || company.organizationId !== auth.organizationId) {
      throw new AppError(404, 'NOT_FOUND', 'Company not found.');
    }

    const existing = store.contactCompanies.find(
      (cc) => cc.contactId === contact.id && cc.companyId === company.id,
    );
    if (existing) {
      existing.role = body.role;
      existing.isPrimary = body.isPrimary;
      sendOk(req, res, existing);
      return;
    }

    const link = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      contactId: contact.id,
      companyId: company.id,
      role: body.role,
      isPrimary: body.isPrimary,
    };
    store.contactCompanies.push(link);
    sendOk(req, res, link, 201);
  } catch (err) {
    next(err);
  }
});

contactsRouter.delete('/:id/companies/:companyId', async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (isPgEnabled()) {
      const contact = await pgRepo.findContactById(req.params.id);
      if (!contact || !canAccessRecord(auth, contact)) {
        throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
      }
      const removed = await pgRepo.unlinkContactCompany(contact.id, req.params.companyId);
      if (!removed) {
        throw new AppError(404, 'NOT_FOUND', 'Affiliation not found.');
      }
      sendOk(req, res, { unlinked: true });
      return;
    }

    const contact = store.contacts.find((c) => c.id === req.params.id);
    if (!contact || !canAccessRecord(auth, contact)) {
      throw new AppError(404, 'NOT_FOUND', 'Contact not found.');
    }
    const idx = store.contactCompanies.findIndex(
      (cc) => cc.contactId === contact.id && cc.companyId === req.params.companyId,
    );
    if (idx === -1) {
      throw new AppError(404, 'NOT_FOUND', 'Affiliation not found.');
    }
    store.contactCompanies.splice(idx, 1);
    sendOk(req, res, { unlinked: true });
  } catch (err) {
    next(err);
  }
});

companiesRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { page, limit, offset } = parsePagination(req);
    const list = isPgEnabled()
      ? await pgRepo.listCompanies(auth.organizationId)
      : store.companies;
    const visible = list.filter((c) => canAccessRecord(auth, c));
    sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
  } catch (err) {
    next(err);
  }
});

companiesRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createCompanySchema.parse(req.body);
    const companyInput = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      teamId: auth.teamId,
      ...body,
    };

    if (isPgEnabled()) {
      const created = await pgRepo.createCompany(companyInput);
      sendOk(req, res, created, 201);
      return;
    }

    const company = { ...companyInput, createdAt: new Date().toISOString() };
    store.companies.unshift(company);
    sendOk(req, res, company, 201);
  } catch (err) {
    next(err);
  }
});
