import { Router } from 'express';
import { metricsState } from '../middleware/requestContext';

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

healthRouter.get('/metrics', (_req, res) => {
  const avgLatencyMs =
    metricsState.requestCount > 0
      ? Number((metricsState.totalLatencyMs / metricsState.requestCount).toFixed(2))
      : 0;

  res.json({
    service: 'clientsphere-api',
    uptimeSeconds: Math.floor(process.uptime()),
    requestCount: metricsState.requestCount,
    errorCount: metricsState.errorCount,
    totalLatencyMs: metricsState.totalLatencyMs,
    avgLatencyMs,
    aiFallbackCount: metricsState.aiFallbackCount,
  });
});
