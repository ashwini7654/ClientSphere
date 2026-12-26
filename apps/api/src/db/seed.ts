import { indexAuthorizedDocument } from '../ai/retrieval';
import { closePgPool, isPgEnabled, withPgTransaction } from './pool';
import { store } from './store';
import { log } from '../utils/logger';

async function seedPostgres(): Promise<void> {
  await withPgTransaction(async (client) => {
    for (const org of store.organizations) {
      await client.query(
        `INSERT INTO organizations (id, name, slug) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING`,
        [org.id, org.name, org.slug],
      );
    }

    for (const team of store.teams) {
      await client.query(
        `INSERT INTO teams (id, organization_id, name, region) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING`,
        [team.id, team.organizationId, team.name, team.region],
      );
    }

    for (const user of store.users) {
      await client.query(
        `INSERT INTO users (id, organization_id, team_id, name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7::user_role, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          user.id,
          user.organizationId,
          user.teamId,
          user.name,
          user.email,
          user.passwordHash,
          user.role,
          user.isActive,
        ],
      );
    }

    for (const company of store.companies) {
      await client.query(
        `INSERT INTO companies (id, organization_id, owner_id, team_id, name, domain, industry, tier, arr, employees, location)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO NOTHING`,
        [
          company.id,
          company.organizationId,
          company.ownerId,
          company.teamId,
          company.name,
          company.domain,
          company.industry,
          company.tier,
          company.arr,
          company.employees,
          company.location,
        ],
      );
    }

    for (const contact of store.contacts) {
      await client.query(
        `INSERT INTO contacts (id, organization_id, owner_id, team_id, name, email, phone, title, ssn_last4, personal_notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          contact.id,
          contact.organizationId,
          contact.ownerId,
          contact.teamId,
          contact.name,
          contact.email,
          contact.phone,
          contact.title,
          contact.ssnLast4 ?? null,
          contact.personalNotes ?? null,
        ],
      );
    }

    for (const cc of store.contactCompanies) {
      await client.query(
        `INSERT INTO contact_companies (id, organization_id, contact_id, company_id, role, is_primary)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (contact_id, company_id) DO NOTHING`,
        [cc.id, cc.organizationId, cc.contactId, cc.companyId, cc.role, cc.isPrimary],
      );
    }

    for (const pipeline of store.pipelines) {
      await client.query(
        `INSERT INTO pipelines (id, organization_id, name, is_default)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [pipeline.id, pipeline.organizationId, pipeline.name, pipeline.isDefault],
      );
      for (const stage of pipeline.stages) {
        await client.query(
          `INSERT INTO pipeline_stages (id, pipeline_id, name, position, probability, is_closed, is_won)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING`,
          [stage.id, stage.pipelineId, stage.name, stage.position, stage.probability, stage.isClosed, stage.isWon],
        );
      }
    }

    for (const lead of store.leads) {
      await client.query(
        `INSERT INTO leads (id, organization_id, owner_id, team_id, name, email, company_name, title, source, status, estimated_value, ai_score, converted_opportunity_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (id) DO NOTHING`,
        [
          lead.id,
          lead.organizationId,
          lead.ownerId,
          lead.teamId,
          lead.name,
          lead.email,
          lead.companyName,
          lead.title,
          lead.source,
          lead.status,
          lead.estimatedValue,
          lead.aiScore,
          lead.convertedOpportunityId,
        ],
      );
    }

    for (const opp of store.opportunities) {
      await client.query(
        `INSERT INTO opportunities (id, organization_id, pipeline_id, stage_id, company_id, owner_id, team_id, title, amount, probability, close_date, next_step, version)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (id) DO NOTHING`,
        [
          opp.id,
          opp.organizationId,
          opp.pipelineId,
          opp.stageId,
          opp.companyId,
          opp.ownerId,
          opp.teamId,
          opp.title,
          opp.amount,
          opp.probability,
          opp.closeDate,
          opp.nextStep,
          opp.version,
        ],
      );
    }

    for (const tm of store.opportunityTeamMembers) {
      await client.query(
        `INSERT INTO opportunity_team_members (id, organization_id, opportunity_id, user_id, member_role, split_percent)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (opportunity_id, user_id) DO NOTHING`,
        [tm.id, tm.organizationId, tm.opportunityId, tm.userId, tm.memberRole, tm.splitPercent],
      );
    }

    for (const activity of store.activities) {
      await client.query(
        `INSERT INTO activities (id, organization_id, owner_id, type, subject, summary, lead_id, contact_id, opportunity_id, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          activity.id,
          activity.organizationId,
          activity.ownerId,
          activity.type,
          activity.subject,
          activity.summary,
          activity.leadId ?? null,
          activity.contactId ?? null,
          activity.opportunityId ?? null,
          activity.occurredAt,
        ],
      );
    }

    for (const task of store.tasks) {
      await client.query(
        `INSERT INTO tasks (id, organization_id, assignee_id, title, priority, status, due_date, opportunity_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          task.id,
          task.organizationId,
          task.assigneeId,
          task.title,
          task.priority,
          task.status,
          task.dueDate,
          task.opportunityId ?? null,
        ],
      );
    }

    for (const rule of store.automationRules) {
      await client.query(
        `INSERT INTO automation_rules (id, organization_id, name, trigger_event, conditions, actions, is_active, max_retries)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          rule.id,
          rule.organizationId,
          rule.name,
          rule.triggerEvent,
          JSON.stringify(rule.conditions),
          JSON.stringify(rule.actions),
          rule.isActive,
          rule.maxRetries,
        ],
      );
    }
  });
}

async function main() {
  store.resetAndSeed();

  if (isPgEnabled()) {
    await seedPostgres();
    for (const doc of store.aiDocuments) {
      await indexAuthorizedDocument(doc);
    }
    await closePgPool();
  }

  log('info', 'seed_completed', {
    mode: isPgEnabled() ? 'postgres' : 'in_memory',
    organizations: store.organizations.length,
    teams: store.teams.length,
    users: store.users.length,
    companies: store.companies.length,
    contacts: store.contacts.length,
    contactCompanyLinks: store.contactCompanies.length,
    leads: store.leads.length,
    opportunities: store.opportunities.length,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
