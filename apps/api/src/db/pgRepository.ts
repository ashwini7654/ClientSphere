import crypto from 'node:crypto';
import type { PoolClient } from 'pg';
import { getPgPool, withPgTransaction } from './pool';
import type {
  Activity,
  AiApproval,
  AiRequestLog,
  AuditLog,
  Company,
  Contact,
  ContactCompanyLink,
  ContactCompanyRole,
  Lead,
  Opportunity,
  OpportunityTeamMember,
  Pipeline,
  PipelineStage,
  RefreshTokenRecord,
  Task,
  User,
  UserRole,
} from './types';
import { AppError } from '../utils/http';

function requirePool() {
  const pool = getPgPool();
  if (!pool) {
    throw new Error('PostgreSQL pool is not configured.');
  }
  return pool;
}

function toIso(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function toDateStr(val: unknown): string {
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'string') return val.slice(0, 10);
  return '';
}

function mapUser(row: Record<string, unknown>): User {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    teamId: row.team_id ? String(row.team_id) : null,
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.password_hash),
    role: row.role as UserRole,
    isActive: Boolean(row.is_active),
    createdAt: toIso(row.created_at),
  };
}

function mapLead(row: Record<string, unknown>): Lead {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    ownerId: row.owner_id ? String(row.owner_id) : '',
    teamId: row.team_id ? String(row.team_id) : null,
    name: String(row.name),
    email: String(row.email),
    companyName: String(row.company_name),
    title: String(row.title ?? ''),
    source: String(row.source),
    status: row.status as Lead['status'],
    estimatedValue: Number(row.estimated_value ?? 0),
    aiScore: Number(row.ai_score ?? 50),
    convertedOpportunityId: row.converted_opportunity_id
      ? String(row.converted_opportunity_id)
      : null,
    createdAt: toIso(row.created_at),
  };
}

function mapCompany(row: Record<string, unknown>): Company {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    ownerId: row.owner_id ? String(row.owner_id) : '',
    teamId: row.team_id ? String(row.team_id) : null,
    name: String(row.name),
    domain: String(row.domain),
    industry: String(row.industry ?? ''),
    tier: row.tier as Company['tier'],
    arr: Number(row.arr ?? 0),
    employees: Number(row.employees ?? 0),
    location: String(row.location ?? ''),
    createdAt: toIso(row.created_at),
  };
}

function mapContact(row: Record<string, unknown>): Contact {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    ownerId: row.owner_id ? String(row.owner_id) : '',
    teamId: row.team_id ? String(row.team_id) : null,
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone ?? ''),
    title: String(row.title ?? ''),
    ssnLast4: row.ssn_last4 ? String(row.ssn_last4) : undefined,
    personalNotes: row.personal_notes ? String(row.personal_notes) : undefined,
    createdAt: toIso(row.created_at),
  };
}

function mapOpportunity(row: Record<string, unknown>): Opportunity {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    pipelineId: String(row.pipeline_id),
    stageId: String(row.stage_id),
    companyId: String(row.company_id),
    ownerId: row.owner_id ? String(row.owner_id) : '',
    teamId: row.team_id ? String(row.team_id) : null,
    title: String(row.title),
    amount: Number(row.amount ?? 0),
    probability: Number(row.probability ?? 0),
    closeDate: toDateStr(row.close_date),
    nextStep: String(row.next_step ?? ''),
    version: Number(row.version ?? 1),
    createdAt: toIso(row.created_at),
  };
}

export async function insertAuditLog(
  client: PoolClient | ReturnType<typeof requirePool>,
  entry: Omit<AuditLog, 'id' | 'createdAt'>,
): Promise<void> {
  await client.query(
    `INSERT INTO audit_logs
       (id, organization_id, actor_id, entity_type, entity_id, action, before_diff, after_diff, correlation_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      crypto.randomUUID(),
      entry.organizationId,
      entry.actorId,
      entry.entityType,
      entry.entityId,
      entry.action,
      entry.beforeDiff ? JSON.stringify(entry.beforeDiff) : null,
      entry.afterDiff ? JSON.stringify(entry.afterDiff) : null,
      entry.correlationId,
    ],
  );
}

export const pgRepo = {
  // --- Auth & Users ---
  async findActiveUserById(userId: string): Promise<User | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE id = $1 AND is_active = TRUE LIMIT 1',
      [userId],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findActiveUserByEmail(email: string): Promise<User | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) AND is_active = TRUE LIMIT 1',
      [email],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findUserByEmailAny(email: string): Promise<User | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async findUserInOrg(userId: string, organizationId: string): Promise<User | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM users WHERE id = $1 AND organization_id = $2 LIMIT 1',
      [userId, organizationId],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  },

  async createUser(input: Omit<User, 'createdAt'>): Promise<User> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO users (id, organization_id, team_id, name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7::user_role, $8)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.teamId,
        input.name,
        input.email.toLowerCase(),
        input.passwordHash,
        input.role,
        input.isActive,
      ],
    );
    return mapUser(rows[0]);
  },

  async createRefreshToken(record: RefreshTokenRecord): Promise<void> {
    const pool = requirePool();
    await pool.query(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, revoked_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [record.id, record.userId, record.tokenHash, record.expiresAt, record.revokedAt],
    );
  },

  async findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM refresh_tokens WHERE token_hash = $1 LIMIT 1',
      [tokenHash],
    );
    if (!rows[0]) return null;
    return {
      id: String(rows[0].id),
      userId: String(rows[0].user_id),
      tokenHash: String(rows[0].token_hash),
      expiresAt: toIso(rows[0].expires_at),
      revokedAt: rows[0].revoked_at ? toIso(rows[0].revoked_at) : null,
    };
  },

  async revokeRefreshTokenByHash(tokenHash: string): Promise<void> {
    const pool = requirePool();
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1 AND revoked_at IS NULL',
      [tokenHash],
    );
  },

  // --- Leads ---
  async listLeads(organizationId: string, filters: { status?: string; search?: string }): Promise<Lead[]> {
    const pool = requirePool();
    const params: unknown[] = [organizationId];
    let sql = 'SELECT * FROM leads WHERE organization_id = $1';
    if (filters.status) {
      params.push(filters.status);
      sql += ` AND status = $${params.length}`;
    }
    if (filters.search) {
      params.push(`%${filters.search.toLowerCase()}%`);
      sql += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(company_name) LIKE $${params.length} OR LOWER(email) LIKE $${params.length})`;
    }
    sql += ' ORDER BY created_at DESC';
    const { rows } = await pool.query(sql, params);
    return rows.map(mapLead);
  },

  async findLeadById(id: string): Promise<Lead | null> {
    const pool = requirePool();
    const { rows } = await pool.query('SELECT * FROM leads WHERE id = $1 LIMIT 1', [id]);
    return rows[0] ? mapLead(rows[0]) : null;
  },

  async createLead(
    input: Omit<Lead, 'createdAt'>,
    actorId: string,
    correlationId: string,
  ): Promise<Lead> {
    return withPgTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO leads
           (id, organization_id, owner_id, team_id, name, email, company_name, title, source, status, estimated_value, ai_score, converted_opportunity_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING *`,
        [
          input.id,
          input.organizationId,
          input.ownerId,
          input.teamId,
          input.name,
          input.email,
          input.companyName,
          input.title,
          input.source,
          input.status,
          input.estimatedValue,
          input.aiScore,
          input.convertedOpportunityId,
        ],
      );
      const lead = mapLead(rows[0]);
      await insertAuditLog(client, {
        organizationId: lead.organizationId,
        actorId,
        entityType: 'lead',
        entityId: lead.id,
        action: 'create',
        afterDiff: { name: lead.name, status: lead.status },
        correlationId,
      });
      return lead;
    });
  },

  async updateLead(
    id: string,
    patch: Partial<Pick<Lead, 'name' | 'email' | 'companyName' | 'title' | 'source' | 'status' | 'estimatedValue' | 'aiScore'>>,
    actorId: string,
    correlationId: string,
  ): Promise<Lead | null> {
    return withPgTransaction(async (client) => {
      const currentRes = await client.query('SELECT * FROM leads WHERE id = $1 FOR UPDATE', [id]);
      if (!currentRes.rows[0]) return null;
      const before = mapLead(currentRes.rows[0]);

      const { rows } = await client.query(
        `UPDATE leads SET
           name = COALESCE($2, name),
           email = COALESCE($3, email),
           company_name = COALESCE($4, company_name),
           title = COALESCE($5, title),
           source = COALESCE($6, source),
           status = COALESCE($7, status),
           estimated_value = COALESCE($8, estimated_value),
           ai_score = COALESCE($9, ai_score),
           updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.name ?? null,
          patch.email ?? null,
          patch.companyName ?? null,
          patch.title ?? null,
          patch.source ?? null,
          patch.status ?? null,
          patch.estimatedValue ?? null,
          patch.aiScore ?? null,
        ],
      );
      const updated = mapLead(rows[0]);
      await insertAuditLog(client, {
        organizationId: updated.organizationId,
        actorId,
        entityType: 'lead',
        entityId: updated.id,
        action: 'update',
        beforeDiff: { status: before.status, estimatedValue: before.estimatedValue },
        afterDiff: { status: updated.status, estimatedValue: updated.estimatedValue },
        correlationId,
      });
      return updated;
    });
  },

  async convertLeadTransactional(params: {
    leadId: string;
    organizationId: string;
    actorId: string;
    teamId: string | null;
    opportunityTitle: string;
    amount?: number;
    closeDate: string;
    correlationId: string;
  }): Promise<{
    lead: Lead;
    company: Company;
    contact: Contact;
    opportunity: Opportunity;
    createdCompany: boolean;
    createdContact: boolean;
  }> {
    return withPgTransaction(async (client) => {
      const leadRes = await client.query(
        'SELECT * FROM leads WHERE id = $1 AND organization_id = $2 FOR UPDATE',
        [params.leadId, params.organizationId],
      );
      if (!leadRes.rows[0]) {
        throw new AppError(404, 'NOT_FOUND', 'Lead not found.');
      }
      const lead = mapLead(leadRes.rows[0]);
      if (lead.status === 'Converted' || lead.convertedOpportunityId) {
        throw new AppError(409, 'ALREADY_CONVERTED', 'Lead has already been converted.');
      }

      const pipeRes = await client.query(
        `SELECT p.id AS pipeline_id, s.id AS stage_id, s.probability
         FROM pipelines p
         JOIN pipeline_stages s ON s.pipeline_id = p.id
         WHERE p.organization_id = $1
         ORDER BY p.is_default DESC, s.position ASC
         LIMIT 1`,
        [params.organizationId],
      );
      if (!pipeRes.rows[0]) {
        throw new AppError(422, 'NO_PIPELINE', 'No active pipeline configured for organization.');
      }
      const pipelineId = String(pipeRes.rows[0].pipeline_id);
      const initialStageId = String(pipeRes.rows[0].stage_id);
      const initialProb = Number(pipeRes.rows[0].probability);

      const domain =
        lead.email.split('@')[1]?.toLowerCase() ||
        `${lead.companyName.toLowerCase().replace(/\s+/g, '')}.com`;

      const compRes = await client.query(
        'SELECT * FROM companies WHERE organization_id = $1 AND LOWER(domain) = LOWER($2) LIMIT 1',
        [params.organizationId, domain],
      );
      let company: Company;
      let createdCompany = false;
      if (compRes.rows[0]) {
        company = mapCompany(compRes.rows[0]);
      } else {
        createdCompany = true;
        const insComp = await client.query(
          `INSERT INTO companies (id, organization_id, owner_id, team_id, name, domain, industry, tier, arr, employees, location)
           VALUES ($1, $2, $3, $4, $5, $6, 'Technology', 'Mid-Market', 0, 100, 'Remote')
           RETURNING *`,
          [crypto.randomUUID(), params.organizationId, params.actorId, params.teamId, lead.companyName, domain],
        );
        company = mapCompany(insComp.rows[0]);
      }

      const contactRes = await client.query(
        'SELECT * FROM contacts WHERE organization_id = $1 AND LOWER(email) = LOWER($2) LIMIT 1',
        [params.organizationId, lead.email],
      );
      let contact: Contact;
      let createdContact = false;
      if (contactRes.rows[0]) {
        contact = mapContact(contactRes.rows[0]);
      } else {
        createdContact = true;
        const insCont = await client.query(
          `INSERT INTO contacts (id, organization_id, owner_id, team_id, name, email, phone, title)
           VALUES ($1, $2, $3, $4, $5, $6, '', $7)
           RETURNING *`,
          [crypto.randomUUID(), params.organizationId, params.actorId, params.teamId, lead.name, lead.email.toLowerCase(), lead.title],
        );
        contact = mapContact(insCont.rows[0]);
      }

      await client.query(
        `INSERT INTO contact_companies (id, organization_id, contact_id, company_id, role, is_primary)
         VALUES ($1, $2, $3, $4, 'Champion', TRUE)
         ON CONFLICT (contact_id, company_id) DO NOTHING`,
        [crypto.randomUUID(), params.organizationId, contact.id, company.id],
      );

      const oppRes = await client.query(
        `INSERT INTO opportunities
           (id, organization_id, pipeline_id, stage_id, company_id, owner_id, team_id, title, amount, probability, close_date, next_step, version)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Schedule discovery call', 1)
         RETURNING *`,
        [
          crypto.randomUUID(),
          params.organizationId,
          pipelineId,
          initialStageId,
          company.id,
          params.actorId,
          params.teamId,
          params.opportunityTitle,
          params.amount ?? lead.estimatedValue,
          initialProb,
          params.closeDate,
        ],
      );
      const opportunity = mapOpportunity(oppRes.rows[0]);

      const updLead = await client.query(
        `UPDATE leads SET status = 'Converted', converted_opportunity_id = $2, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [lead.id, opportunity.id],
      );
      const convertedLead = mapLead(updLead.rows[0]);

      await insertAuditLog(client, {
        organizationId: params.organizationId,
        actorId: params.actorId,
        entityType: 'lead',
        entityId: lead.id,
        action: 'convert',
        afterDiff: {
          companyId: company.id,
          contactId: contact.id,
          opportunityId: opportunity.id,
        },
        correlationId: params.correlationId,
      });

      return {
        lead: convertedLead,
        company,
        contact,
        opportunity,
        createdCompany,
        createdContact,
      };
    });
  },

  // --- Contacts & Companies ---
  async listContacts(organizationId: string): Promise<{
    contacts: Contact[];
    affiliations: Array<ContactCompanyLink & { companyName: string }>;
  }> {
    const pool = requirePool();
    const [cRes, ccRes] = await Promise.all([
      pool.query('SELECT * FROM contacts WHERE organization_id = $1 ORDER BY created_at DESC', [organizationId]),
      pool.query(
        `SELECT cc.*, co.name AS company_name
         FROM contact_companies cc
         JOIN companies co ON co.id = cc.company_id
         WHERE cc.organization_id = $1`,
        [organizationId],
      ),
    ]);
    return {
      contacts: cRes.rows.map(mapContact),
      affiliations: ccRes.rows.map((r) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        contactId: String(r.contact_id),
        companyId: String(r.company_id),
        role: r.role as ContactCompanyRole,
        isPrimary: Boolean(r.is_primary),
        companyName: String(r.company_name ?? 'Unknown'),
      })),
    };
  },

  async findContactById(id: string): Promise<Contact | null> {
    const pool = requirePool();
    const { rows } = await pool.query('SELECT * FROM contacts WHERE id = $1 LIMIT 1', [id]);
    return rows[0] ? mapContact(rows[0]) : null;
  },

  async createContact(input: Omit<Contact, 'createdAt'>): Promise<Contact> {
    const pool = requirePool();
    try {
      const { rows } = await pool.query(
        `INSERT INTO contacts (id, organization_id, owner_id, team_id, name, email, phone, title)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          input.id,
          input.organizationId,
          input.ownerId,
          input.teamId,
          input.name,
          input.email.toLowerCase(),
          input.phone,
          input.title,
        ],
      );
      return mapContact(rows[0]);
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === '23505') {
        throw new AppError(409, 'DUPLICATE_CONTACT', 'Contact with this email already exists.');
      }
      throw err;
    }
  },

  async linkContactCompany(input: ContactCompanyLink): Promise<{ link: ContactCompanyLink; created: boolean }> {
    const pool = requirePool();
    const existing = await pool.query(
      'SELECT * FROM contact_companies WHERE contact_id = $1 AND company_id = $2 LIMIT 1',
      [input.contactId, input.companyId],
    );
    if (existing.rows[0]) {
      const { rows } = await pool.query(
        `UPDATE contact_companies SET role = $3, is_primary = $4
         WHERE contact_id = $1 AND company_id = $2
         RETURNING *`,
        [input.contactId, input.companyId, input.role, input.isPrimary],
      );
      return {
        created: false,
        link: {
          id: String(rows[0].id),
          organizationId: String(rows[0].organization_id),
          contactId: String(rows[0].contact_id),
          companyId: String(rows[0].company_id),
          role: rows[0].role as ContactCompanyRole,
          isPrimary: Boolean(rows[0].is_primary),
        },
      };
    }
    const { rows } = await pool.query(
      `INSERT INTO contact_companies (id, organization_id, contact_id, company_id, role, is_primary)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [input.id, input.organizationId, input.contactId, input.companyId, input.role, input.isPrimary],
    );
    return {
      created: true,
      link: {
        id: String(rows[0].id),
        organizationId: String(rows[0].organization_id),
        contactId: String(rows[0].contact_id),
        companyId: String(rows[0].company_id),
        role: rows[0].role as ContactCompanyRole,
        isPrimary: Boolean(rows[0].is_primary),
      },
    };
  },

  async unlinkContactCompany(contactId: string, companyId: string): Promise<boolean> {
    const pool = requirePool();
    const res = await pool.query(
      'DELETE FROM contact_companies WHERE contact_id = $1 AND company_id = $2',
      [contactId, companyId],
    );
    return (res.rowCount ?? 0) > 0;
  },

  async listCompanies(organizationId: string): Promise<Company[]> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM companies WHERE organization_id = $1 ORDER BY created_at DESC',
      [organizationId],
    );
    return rows.map(mapCompany);
  },

  async findCompanyById(id: string): Promise<Company | null> {
    const pool = requirePool();
    const { rows } = await pool.query('SELECT * FROM companies WHERE id = $1 LIMIT 1', [id]);
    return rows[0] ? mapCompany(rows[0]) : null;
  },

  async createCompany(input: Omit<Company, 'createdAt'>): Promise<Company> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO companies (id, organization_id, owner_id, team_id, name, domain, industry, tier, arr, employees, location)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.ownerId,
        input.teamId,
        input.name,
        input.domain,
        input.industry,
        input.tier,
        input.arr,
        input.employees,
        input.location,
      ],
    );
    return mapCompany(rows[0]);
  },

  // --- Pipelines & Opportunities ---
  async listPipelines(organizationId: string): Promise<Pipeline[]> {
    const pool = requirePool();
    const pRes = await pool.query(
      'SELECT * FROM pipelines WHERE organization_id = $1 ORDER BY is_default DESC, created_at ASC',
      [organizationId],
    );
    if (pRes.rows.length === 0) return [];
    const pipelineIds = pRes.rows.map((r) => String(r.id));
    const sRes = await pool.query(
      'SELECT * FROM pipeline_stages WHERE pipeline_id = ANY($1::uuid[]) ORDER BY position ASC',
      [pipelineIds],
    );
    const stagesByPipe = new Map<string, PipelineStage[]>();
    for (const r of sRes.rows) {
      const pid = String(r.pipeline_id);
      const list = stagesByPipe.get(pid) ?? [];
      list.push({
        id: String(r.id),
        pipelineId: pid,
        name: String(r.name),
        position: Number(r.position),
        probability: Number(r.probability),
        isClosed: Boolean(r.is_closed),
        isWon: Boolean(r.is_won),
      });
      stagesByPipe.set(pid, list);
    }
    return pRes.rows.map((r) => ({
      id: String(r.id),
      organizationId: String(r.organization_id),
      name: String(r.name),
      isDefault: Boolean(r.is_default),
      stages: stagesByPipe.get(String(r.id)) ?? [],
    }));
  },

  async listOpportunities(organizationId: string): Promise<{
    opportunities: Opportunity[];
    teamMembers: OpportunityTeamMember[];
  }> {
    const pool = requirePool();
    const [oRes, tmRes] = await Promise.all([
      pool.query('SELECT * FROM opportunities WHERE organization_id = $1 ORDER BY created_at DESC', [
        organizationId,
      ]),
      pool.query('SELECT * FROM opportunity_team_members WHERE organization_id = $1', [
        organizationId,
      ]),
    ]);
    return {
      opportunities: oRes.rows.map(mapOpportunity),
      teamMembers: tmRes.rows.map((r) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        opportunityId: String(r.opportunity_id),
        userId: String(r.user_id),
        memberRole: String(r.member_role),
        splitPercent: Number(r.split_percent ?? 0),
      })),
    };
  },

  async findOpportunityById(id: string): Promise<{
    opportunity: Opportunity;
    collaborators: string[];
  } | null> {
    const pool = requirePool();
    const oRes = await pool.query('SELECT * FROM opportunities WHERE id = $1 LIMIT 1', [id]);
    if (!oRes.rows[0]) return null;
    const tmRes = await pool.query(
      'SELECT user_id FROM opportunity_team_members WHERE opportunity_id = $1',
      [id],
    );
    return {
      opportunity: mapOpportunity(oRes.rows[0]),
      collaborators: tmRes.rows.map((r) => String(r.user_id)),
    };
  },

  async createOpportunity(input: Omit<Opportunity, 'createdAt'>): Promise<Opportunity> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO opportunities
         (id, organization_id, pipeline_id, stage_id, company_id, owner_id, team_id, title, amount, probability, close_date, next_step, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.pipelineId,
        input.stageId,
        input.companyId,
        input.ownerId,
        input.teamId,
        input.title,
        input.amount,
        input.probability,
        input.closeDate,
        input.nextStep,
        input.version,
      ],
    );
    return mapOpportunity(rows[0]);
  },

  async transitionOpportunityStage(params: {
    opportunityId: string;
    organizationId: string;
    actorId: string;
    stageId: string;
    expectedVersion?: number;
    correlationId: string;
  }): Promise<Opportunity> {
    return withPgTransaction(async (client) => {
      const oppRes = await client.query(
        'SELECT * FROM opportunities WHERE id = $1 AND organization_id = $2 FOR UPDATE',
        [params.opportunityId, params.organizationId],
      );
      if (!oppRes.rows[0]) {
        throw new AppError(404, 'NOT_FOUND', 'Opportunity not found.');
      }
      const opp = mapOpportunity(oppRes.rows[0]);
      if (params.expectedVersion !== undefined && params.expectedVersion !== opp.version) {
        throw new AppError(409, 'VERSION_CONFLICT', 'Opportunity was modified concurrently.');
      }

      const stageRes = await client.query(
        'SELECT * FROM pipeline_stages WHERE id = $1 AND pipeline_id = $2 LIMIT 1',
        [params.stageId, opp.pipelineId],
      );
      if (!stageRes.rows[0]) {
        throw new AppError(400, 'INVALID_STAGE', 'Target stage does not belong to opportunity pipeline.');
      }
      const targetProbability = Number(stageRes.rows[0].probability);
      const prevStageId = opp.stageId;

      const updRes = await client.query(
        `UPDATE opportunities
         SET stage_id = $2, probability = $3, version = version + 1, updated_at = NOW()
         WHERE id = $1 AND version = $4
         RETURNING *`,
        [opp.id, params.stageId, targetProbability, opp.version],
      );
      if (!updRes.rows[0]) {
        throw new AppError(409, 'VERSION_CONFLICT', 'Opportunity was modified concurrently.');
      }
      const updated = mapOpportunity(updRes.rows[0]);

      await insertAuditLog(client, {
        organizationId: params.organizationId,
        actorId: params.actorId,
        entityType: 'opportunity',
        entityId: opp.id,
        action: 'stage_transition',
        beforeDiff: { stageId: prevStageId },
        afterDiff: { stageId: params.stageId },
        correlationId: params.correlationId,
      });

      return updated;
    });
  },

  async assignOpportunityTeamMember(input: OpportunityTeamMember): Promise<{
    member: OpportunityTeamMember;
    created: boolean;
  }> {
    const pool = requirePool();
    const existing = await pool.query(
      'SELECT * FROM opportunity_team_members WHERE opportunity_id = $1 AND user_id = $2 LIMIT 1',
      [input.opportunityId, input.userId],
    );
    if (existing.rows[0]) {
      const { rows } = await pool.query(
        `UPDATE opportunity_team_members
         SET member_role = $3, split_percent = $4
         WHERE opportunity_id = $1 AND user_id = $2
         RETURNING *`,
        [input.opportunityId, input.userId, input.memberRole, input.splitPercent],
      );
      return {
        created: false,
        member: {
          id: String(rows[0].id),
          organizationId: String(rows[0].organization_id),
          opportunityId: String(rows[0].opportunity_id),
          userId: String(rows[0].user_id),
          memberRole: String(rows[0].member_role),
          splitPercent: Number(rows[0].split_percent),
        },
      };
    }

    const { rows } = await pool.query(
      `INSERT INTO opportunity_team_members (id, organization_id, opportunity_id, user_id, member_role, split_percent)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.opportunityId,
        input.userId,
        input.memberRole,
        input.splitPercent,
      ],
    );
    return {
      created: true,
      member: {
        id: String(rows[0].id),
        organizationId: String(rows[0].organization_id),
        opportunityId: String(rows[0].opportunity_id),
        userId: String(rows[0].user_id),
        memberRole: String(rows[0].member_role),
        splitPercent: Number(rows[0].split_percent),
      },
    };
  },

  // --- Activities & Tasks ---
  async listActivities(organizationId: string, limit: number, offset: number): Promise<{ items: Activity[]; total: number }> {
    const pool = requirePool();
    const [countRes, rowsRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM activities WHERE organization_id = $1', [organizationId]),
      pool.query(
        'SELECT * FROM activities WHERE organization_id = $1 ORDER BY occurred_at DESC LIMIT $2 OFFSET $3',
        [organizationId, limit, offset],
      ),
    ]);
    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: rowsRes.rows.map((r) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        ownerId: r.owner_id ? String(r.owner_id) : '',
        type: r.type as Activity['type'],
        subject: String(r.subject),
        summary: String(r.summary ?? ''),
        leadId: r.lead_id ? String(r.lead_id) : undefined,
        contactId: r.contact_id ? String(r.contact_id) : undefined,
        opportunityId: r.opportunity_id ? String(r.opportunity_id) : undefined,
        occurredAt: toIso(r.occurred_at),
      })),
    };
  },

  async createActivity(input: Activity): Promise<Activity> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO activities (id, organization_id, owner_id, type, subject, summary, lead_id, contact_id, opportunity_id, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.ownerId,
        input.type,
        input.subject,
        input.summary,
        input.leadId ?? null,
        input.contactId ?? null,
        input.opportunityId ?? null,
        input.occurredAt,
      ],
    );
    const r = rows[0];
    return {
      id: String(r.id),
      organizationId: String(r.organization_id),
      ownerId: r.owner_id ? String(r.owner_id) : '',
      type: r.type as Activity['type'],
      subject: String(r.subject),
      summary: String(r.summary ?? ''),
      leadId: r.lead_id ? String(r.lead_id) : undefined,
      contactId: r.contact_id ? String(r.contact_id) : undefined,
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : undefined,
      occurredAt: toIso(r.occurred_at),
    };
  },

  async listTasks(organizationId: string, limit: number, offset: number): Promise<{ items: Task[]; total: number }> {
    const pool = requirePool();
    const [countRes, rowsRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM tasks WHERE organization_id = $1', [organizationId]),
      pool.query(
        'SELECT * FROM tasks WHERE organization_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [organizationId, limit, offset],
      ),
    ]);
    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: rowsRes.rows.map((r) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        assigneeId: r.assignee_id ? String(r.assignee_id) : '',
        title: String(r.title),
        priority: r.priority as Task['priority'],
        status: r.status as Task['status'],
        dueDate: toDateStr(r.due_date),
        opportunityId: r.opportunity_id ? String(r.opportunity_id) : undefined,
      })),
    };
  },

  async createTask(input: Task): Promise<Task> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO tasks (id, organization_id, assignee_id, title, priority, status, due_date, opportunity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.id,
        input.organizationId,
        input.assigneeId,
        input.title,
        input.priority,
        input.status,
        input.dueDate,
        input.opportunityId ?? null,
      ],
    );
    const r = rows[0];
    return {
      id: String(r.id),
      organizationId: String(r.organization_id),
      assigneeId: r.assignee_id ? String(r.assignee_id) : '',
      title: String(r.title),
      priority: r.priority as Task['priority'],
      status: r.status as Task['status'],
      dueDate: toDateStr(r.due_date),
      opportunityId: r.opportunity_id ? String(r.opportunity_id) : undefined,
    };
  },

  // --- Audit Logs ---
  async listAuditLogs(organizationId: string, limit: number, offset: number): Promise<{ items: AuditLog[]; total: number }> {
    const pool = requirePool();
    const [countRes, rowsRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total FROM audit_logs WHERE organization_id = $1', [organizationId]),
      pool.query(
        'SELECT * FROM audit_logs WHERE organization_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [organizationId, limit, offset],
      ),
    ]);
    return {
      total: Number(countRes.rows[0]?.total ?? 0),
      items: rowsRes.rows.map((r) => ({
        id: String(r.id),
        organizationId: String(r.organization_id),
        actorId: r.actor_id ? String(r.actor_id) : '',
        entityType: String(r.entity_type),
        entityId: String(r.entity_id),
        action: String(r.action),
        beforeDiff: (r.before_diff as Record<string, unknown> | null) ?? undefined,
        afterDiff: (r.after_diff as Record<string, unknown> | null) ?? undefined,
        correlationId: String(r.correlation_id),
        createdAt: toIso(r.created_at),
      })),
    };
  },

  // --- AI Request Logs & Approvals ---
  async recordAiRequestLog(logEntry: Omit<AiRequestLog, 'id' | 'createdAt'>): Promise<void> {
    const pool = requirePool();
    await pool.query(
      `INSERT INTO ai_request_logs
         (id, tenant_id, user_id, correlation_id, prompt_version, model, prompt_tokens, completion_tokens, latency_ms, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        crypto.randomUUID(),
        logEntry.tenantId,
        logEntry.userId,
        logEntry.correlationId,
        logEntry.promptVersion,
        logEntry.model,
        logEntry.promptTokens,
        logEntry.completionTokens,
        logEntry.latencyMs,
        logEntry.status,
      ],
    );
  },

  async listAiApprovals(tenantId: string): Promise<AiApproval[]> {
    const pool = requirePool();
    const { rows } = await pool.query(
      'SELECT * FROM ai_approvals WHERE tenant_id = $1 ORDER BY created_at DESC',
      [tenantId],
    );
    return rows.map((r) => ({
      id: String(r.id),
      tenantId: String(r.tenant_id),
      requestedBy: r.requested_by ? String(r.requested_by) : '',
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      toolName: String(r.tool_name),
      proposedAction: (r.proposed_action as Record<string, unknown>) ?? {},
      decision: r.decision as AiApproval['decision'],
      decidedAt: r.decided_at ? toIso(r.decided_at) : null,
      createdAt: toIso(r.created_at),
    }));
  },

  async createAiApproval(input: Omit<AiApproval, 'createdAt'>): Promise<AiApproval> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `INSERT INTO ai_approvals (id, tenant_id, requested_by, approved_by, tool_name, proposed_action, decision, decided_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        input.id,
        input.tenantId,
        input.requestedBy,
        input.approvedBy,
        input.toolName,
        JSON.stringify(input.proposedAction),
        input.decision,
        input.decidedAt,
      ],
    );
    const r = rows[0];
    return {
      id: String(r.id),
      tenantId: String(r.tenant_id),
      requestedBy: r.requested_by ? String(r.requested_by) : '',
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      toolName: String(r.tool_name),
      proposedAction: (r.proposed_action as Record<string, unknown>) ?? {},
      decision: r.decision as AiApproval['decision'],
      decidedAt: r.decided_at ? toIso(r.decided_at) : null,
      createdAt: toIso(r.created_at),
    };
  },

  async decideAiApproval(
    id: string,
    tenantId: string,
    approvedBy: string,
    decision: 'approved' | 'rejected',
  ): Promise<AiApproval | null> {
    const pool = requirePool();
    const { rows } = await pool.query(
      `UPDATE ai_approvals
       SET decision = $3, approved_by = $4, decided_at = NOW()
       WHERE id = $1 AND tenant_id = $2
       RETURNING *`,
      [id, tenantId, decision, approvedBy],
    );
    if (!rows[0]) return null;
    const r = rows[0];
    return {
      id: String(r.id),
      tenantId: String(r.tenant_id),
      requestedBy: r.requested_by ? String(r.requested_by) : '',
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      toolName: String(r.tool_name),
      proposedAction: (r.proposed_action as Record<string, unknown>) ?? {},
      decision: r.decision as AiApproval['decision'],
      decidedAt: r.decided_at ? toIso(r.decided_at) : null,
      createdAt: toIso(r.created_at),
    };
  },
};
