import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { integrationsRouter } from './integrations/router';
import { mcpRouter } from './mcp/router';
import { errorHandler } from './middleware/errorHandler';
import { requestContext } from './middleware/requestContext';
import { activitiesRouter, tasksRouter } from './routes/activitiesTasks';
import { aiRouter } from './routes/ai';
import { authRouter } from './routes/auth';
import { companiesRouter, contactsRouter } from './routes/contactsCompanies';
import { crmRouter } from './routes/crm';
import { healthRouter } from './routes/health';
import { leadsRouter } from './routes/leads';
import { auditLogsRouter, automationsRouter, importsRouter } from './routes/operations';
import { opportunitiesRouter, pipelinesRouter } from './routes/opportunities';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'x-correlation-id', 'x-webhook-signature'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(requestContext);

  app.use('/', healthRouter);
  app.use('/api/v1', crmRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/leads', leadsRouter);
  app.use('/api/v1/contacts', contactsRouter);
  app.use('/api/v1/companies', companiesRouter);
  app.use('/api/v1/pipelines', pipelinesRouter);
  app.use('/api/v1/opportunities', opportunitiesRouter);
  app.use('/api/v1/activities', activitiesRouter);
  app.use('/api/v1/tasks', tasksRouter);
  app.use('/api/v1/imports', importsRouter);
  app.use('/api/v1/automations', automationsRouter);
  app.use('/api/v1/audit-logs', auditLogsRouter);
  app.use('/api/v1/ai', aiRouter);
  app.use('/api/v1/integrations', integrationsRouter);
  app.use('/api/v1/mcp', mcpRouter);

  app.use(errorHandler);
  return app;
}
