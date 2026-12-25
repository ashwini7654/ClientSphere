import type { Request, Response } from 'express';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function sendOk<T>(req: Request, res: Response, data: T, status = 200): void {
  res.status(status).json({
    data,
    meta: {
      requestId: req.correlationId,
    },
  });
}

export function sendPaginated<T>(
  req: Request,
  res: Response,
  items: T[],
  total: number,
  page: number,
  limit: number,
): void {
  res.status(200).json({
    data: items,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    meta: {
      requestId: req.correlationId,
    },
  });
}

export function parsePagination(req: Request): { page: number; limit: number; offset: number } {
  const page = Math.max(1, Number(req.query.page || 1) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20) || 20));
  return { page, limit, offset: (page - 1) * limit };
}
