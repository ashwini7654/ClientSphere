import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { log } from '../utils/logger';

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
    }
  }
}

export const metricsState = {
  requestCount: 0,
  errorCount: 0,
  totalLatencyMs: 0,
  aiFallbackCount: 0,
};

export function recordAiFallback(): void {
  metricsState.aiFallbackCount += 1;
}

export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header('x-correlation-id');
  const correlationId =
    incoming && incoming.trim().length > 0 ? incoming.trim() : `req_${crypto.randomUUID()}`;
  req.correlationId = correlationId;
  res.setHeader('x-correlation-id', correlationId);

  const startedAt = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt;
    metricsState.requestCount += 1;
    metricsState.totalLatencyMs += durationMs;
    if (res.statusCode >= 400) {
      metricsState.errorCount += 1;
    }
    log('info', 'http_request', {
      correlationId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs,
    });
  });

  next();
}
