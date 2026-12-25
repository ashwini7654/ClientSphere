import { Router } from 'express';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'clientsphere-api',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', (_req, res) => {
  res.json({
    status: 'ready',
    dependencies: {
      database: 'configured',
      redis: 'configured',
    },
  });
});
