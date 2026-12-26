import net from 'node:net';
import { Router } from 'express';
import { env } from '../config/env';
import { getPgPool } from '../db/pool';
import { metricsState } from '../middleware/requestContext';

export const healthRouter = Router();

async function checkRedisPing(redisUrl: string): Promise<'ok' | 'unreachable'> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(redisUrl);
      const port = Number(parsed.port || 6379);
      const host = parsed.hostname || '127.0.0.1';
      const socket = net.createConnection({ host, port, timeout: 1500 });

      socket.on('connect', () => {
        socket.write('*1\r\n$4\r\nPING\r\n');
      });
      socket.on('data', (chunk) => {
        socket.destroy();
        resolve(chunk.toString().includes('+PONG') ? 'ok' : 'unreachable');
      });
      socket.on('timeout', () => {
        socket.destroy();
        resolve('unreachable');
      });
      socket.on('error', () => {
        socket.destroy();
        resolve('unreachable');
      });
    } catch {
      resolve('unreachable');
    }
  });
}

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'clientsphere-api',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/ready', async (_req, res) => {
  const dependencies: Record<string, string> = {};
  let ready = true;

  const pool = getPgPool();
  if (!pool) {
    dependencies.database = 'in_memory_fallback';
  } else {
    try {
      await pool.query('SELECT 1');
      dependencies.database = 'ok';
    } catch {
      dependencies.database = 'unreachable';
      ready = false;
    }
  }

  if (!env.redisUrl) {
    dependencies.redis = 'not_configured';
  } else {
    const redisStatus = await checkRedisPing(env.redisUrl);
    dependencies.redis = redisStatus;
    if (redisStatus !== 'ok') {
      ready = false;
    }
  }

  res.status(ready ? 200 : 503).json({
    status: ready ? 'ready' : 'degraded',
    dependencies,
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
