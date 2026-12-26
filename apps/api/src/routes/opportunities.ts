import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { store } from '../db/store';
import { authenticate, canAccessRecord } from '../middleware/auth';
import { AppError, parsePagination, sendOk, sendPaginated } from '../utils/http';

export const pipelinesRouter = Router();
export const opportunitiesRouter = Router();

pipelinesRouter.use(authenticate);
opportunitiesRouter.use(authenticate);

const createOppSchema = z.object({
  title: z.string().min(2).max(255),
  companyId: z.string().uuid(),
  pipelineId: z.string().uuid().optional(),
  stageId: z.string().uuid().optional(),
  amount: z.number().min(0),
  closeDate: z.string().min(4),
  nextStep: z.string().max(500).default(''),
});

const stageTransitionSchema = z.object({
  stageId: z.string().uuid(),
  expectedVersion: z.number().int().positive().optional(),
});

const assignTeamMemberSchema = z.object({
  userId: z.string().uuid(),
  memberRole: z.string().min(2).max(100).default('Collaborator'),
  splitPercent: z.number().int().min(0).max(100).default(0),
});

pipelinesRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const items = isPgEnabled()
      ? await pgRepo.listPipelines(auth.organizationId)
      : store.pipelines.filter((p) => p.organizationId === auth.organizationId);
    sendOk(req, res, items);
  } catch (err) {
    next(err);
  }
});

opportunitiesRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { page, limit, offset } = parsePagination(req);

    if (isPgEnabled()) {
      const { opportunities, teamMembers } = await pgRepo.listOpportunities(auth.organizationId);
      const visible = opportunities
        .filter((opp) => {
          const collaborators = teamMembers
            .filter((m) => m.opportunityId === opp.id)
            .map((m) => m.userId);
          return canAccessRecord(auth, opp, collaborators);
        })
        .map((opp) => ({
          ...opp,
          teamMembers: teamMembers.filter((m) => m.opportunityId === opp.id),
        }));
      sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
      return;
    }

    const visible = store.opportunities
      .filter((opp) => {
        const collaborators = store.opportunityTeamMembers
          .filter((m) => m.opportunityId === opp.id)
          .map((m) => m.userId);
        return canAccessRecord(auth, opp, collaborators);
      })
      .map((opp) => ({
        ...opp,
        teamMembers: store.opportunityTeamMembers.filter((m) => m.opportunityId === opp.id),
      }));

    sendPaginated(req, res, visible.slice(offset, offset + limit), visible.length, page, limit);
  } catch (err) {
    next(err);
  }
});

opportunitiesRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createOppSchema.parse(req.body);

    if (isPgEnabled()) {
      const company = await pgRepo.findCompanyById(body.companyId);
      if (!company || company.organizationId !== auth.organizationId) {
        throw new AppError(404, 'NOT_FOUND', 'Company not found.');
      }
      const pipelines = await pgRepo.listPipelines(auth.organizationId);
      const pipeline =
        pipelines.find((p) => !body.pipelineId || p.id === body.pipelineId) ?? pipelines[0];
      if (!pipeline || pipeline.stages.length === 0) {
        throw new AppError(422, 'NO_PIPELINE', 'Pipeline not configured.');
      }
      const stage =
        (body.stageId ? pipeline.stages.find((s) => s.id === body.stageId) : pipeline.stages[0]) ??
        pipeline.stages[0];

      const opp = await pgRepo.createOpportunity({
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        pipelineId: pipeline.id,
        stageId: stage.id,
        companyId: company.id,
        ownerId: auth.userId,
        teamId: auth.teamId,
        title: body.title,
        amount: body.amount,
        probability: stage.probability,
        closeDate: body.closeDate,
        nextStep: body.nextStep,
        version: 1,
      });
      sendOk(req, res, opp, 201);
      return;
    }

    const company = store.companies.find((c) => c.id === body.companyId);
    if (!company || company.organizationId !== auth.organizationId) {
      throw new AppError(404, 'NOT_FOUND', 'Company not found.');
    }

    const pipeline =
      store.pipelines.find(
        (p) =>
          p.organizationId === auth.organizationId &&
          (!body.pipelineId || p.id === body.pipelineId),
      ) ?? store.pipelines.find((p) => p.organizationId === auth.organizationId);

    if (!pipeline || pipeline.stages.length === 0) {
      throw new AppError(422, 'NO_PIPELINE', 'Pipeline not configured.');
    }

    const stage =
      (body.stageId ? pipeline.stages.find((s) => s.id === body.stageId) : pipeline.stages[0]) ??
      pipeline.stages[0];

    const opp = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      pipelineId: pipeline.id,
      stageId: stage.id,
      companyId: company.id,
      ownerId: auth.userId,
      teamId: auth.teamId,
      title: body.title,
      amount: body.amount,
      probability: stage.probability,
      closeDate: body.closeDate,
      nextStep: body.nextStep,
      version: 1,
      createdAt: new Date().toISOString(),
    };
    store.opportunities.unshift(opp);
    sendOk(req, res, opp, 201);
  } catch (err) {
    next(err);
  }
});

opportunitiesRouter.patch('/:id/stage', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = stageTransitionSchema.parse(req.body);

    if (isPgEnabled()) {
      const found = await pgRepo.findOpportunityById(req.params.id);
      if (!found || !canAccessRecord(auth, found.opportunity, found.collaborators)) {
        throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
      }
      const updated = await pgRepo.transitionOpportunityStage({
        opportunityId: found.opportunity.id,
        organizationId: auth.organizationId,
        actorId: auth.userId,
        stageId: body.stageId,
        expectedVersion: body.expectedVersion,
        correlationId: req.correlationId,
      });
      sendOk(req, res, updated);
      return;
    }

    const opp = store.opportunities.find((o) => o.id === req.params.id);
    const collaborators = opp
      ? store.opportunityTeamMembers.filter((m) => m.opportunityId === opp.id).map((m) => m.userId)
      : [];

    if (!opp || !canAccessRecord(auth, opp, collaborators)) {
      throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
    }

    if (body.expectedVersion !== undefined && body.expectedVersion !== opp.version) {
      throw new AppError(409, 'VERSION_CONFLICT', 'Opportunity was modified concurrently.');
    }

    const pipeline = store.pipelines.find((p) => p.id === opp.pipelineId);
    const targetStage = pipeline?.stages.find((s) => s.id === body.stageId);
    if (!targetStage) {
      throw new AppError(400, 'INVALID_STAGE', 'Target stage does not belong to opportunity pipeline.');
    }

    const prevStageId = opp.stageId;
    opp.stageId = targetStage.id;
    opp.probability = targetStage.probability;
    opp.version += 1;

    store.recordAudit({
      organizationId: auth.organizationId,
      actorId: auth.userId,
      entityType: 'opportunity',
      entityId: opp.id,
      action: 'stage_transition',
      beforeDiff: { stageId: prevStageId },
      afterDiff: { stageId: targetStage.id },
      correlationId: req.correlationId,
    });

    sendOk(req, res, opp);
  } catch (err) {
    next(err);
  }
});

opportunitiesRouter.post('/:id/team', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = assignTeamMemberSchema.parse(req.body);

    if (isPgEnabled()) {
      const found = await pgRepo.findOpportunityById(req.params.id);
      if (!found || !canAccessRecord(auth, found.opportunity, found.collaborators)) {
        throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
      }
      const targetUser = await pgRepo.findUserInOrg(body.userId, auth.organizationId);
      if (!targetUser) {
        throw new AppError(404, 'USER_NOT_FOUND', 'Collaborating user not found in organization.');
      }
      const result = await pgRepo.assignOpportunityTeamMember({
        id: crypto.randomUUID(),
        organizationId: auth.organizationId,
        opportunityId: found.opportunity.id,
        userId: body.userId,
        memberRole: body.memberRole,
        splitPercent: body.splitPercent,
      });
      sendOk(req, res, result.member, result.created ? 201 : 200);
      return;
    }

    const opp = store.opportunities.find((o) => o.id === req.params.id);
    if (!opp || !canAccessRecord(auth, opp)) {
      throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
    }

    const targetUser = store.users.find(
      (u) => u.id === body.userId && u.organizationId === auth.organizationId,
    );
    if (!targetUser) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Collaborating user not found in organization.');
    }

    const existing = store.opportunityTeamMembers.find(
      (m) => m.opportunityId === opp.id && m.userId === body.userId,
    );
    if (existing) {
      existing.memberRole = body.memberRole;
      existing.splitPercent = body.splitPercent;
      sendOk(req, res, existing);
      return;
    }

    const member = {
      id: crypto.randomUUID(),
      organizationId: auth.organizationId,
      opportunityId: opp.id,
      userId: body.userId,
      memberRole: body.memberRole,
      splitPercent: body.splitPercent,
    };
    store.opportunityTeamMembers.push(member);
    sendOk(req, res, member, 201);
  } catch (err) {
    next(err);
  }
});
