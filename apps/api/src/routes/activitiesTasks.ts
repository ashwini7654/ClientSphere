import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { store } from '../db/store';
import { authenticate } from '../middleware/auth';
import { parsePagination, sendOk, sendPaginated } from '../utils/http';

export const activitiesRouter = Router();
export const tasksRouter = Router();

activitiesRouter.use(authenticate);
tasksRouter.use(authenticate);

const createActivitySchema = z.object({
  type: z.enum(['Call', 'Email', 'Meeting', 'Note']),
  subject: z.string().min(2).max(255),
  summary: z.string().max(2000).default(''),
  leadId: z.string().uuid().optional(),
  contactId: z.string().uuid().optional(),
  opportunityId: z.string().uuid().optional(),
});

const createTaskSchema = z.object({
  title: z.string().min(2).max(255),
  priority: z.enum(['High', 'Medium', 'Low']).default('Medium'),
  dueDate: z.string().min(4),
  opportunityId: z.string().uuid().optional(),
});

activitiesRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const { page, limit, offset } = parsePagination(req);
  const items = store.activities.filter((a) => a.organizationId === auth.organizationId);
  sendPaginated(req, res, items.slice(offset, offset + limit), items.length, page, limit);
});

activitiesRouter.post('/', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createActivitySchema.parse(req.body);
    const activity = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      ownerId: auth.userId,
      ...body,
      occurredAt: new Date().toISOString(),
    };
    store.activities.unshift(activity);
    sendOk(req, res, activity, 201);
  } catch (err) {
    next(err);
  }
});

tasksRouter.get('/', (req, res) => {
  const auth = req.auth!;
  const { page, limit, offset } = parsePagination(req);
  const items = store.tasks.filter((t) => t.organizationId === auth.organizationId);
  sendPaginated(req, res, items.slice(offset, offset + limit), items.length, page, limit);
});

tasksRouter.post('/', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createTaskSchema.parse(req.body);
    const task = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      assigneeId: auth.userId,
      status: 'Open' as const,
      ...body,
    };
    store.tasks.unshift(task);
    sendOk(req, res, task, 201);
  } catch (err) {
    next(err);
  }
});
