import { Router } from 'express';

export const crmRouter = Router();

crmRouter.get('/summary', (_req, res) => {
  res.json({
    service: 'clientsphere-api',
    version: 'v1',
    modules: [
      'leads',
      'contacts',
      'companies',
      'opportunities',
      'activities',
      'imports',
      'automations',
    ],
  });
});
