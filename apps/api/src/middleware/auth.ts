import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { store } from '../db/store';
import type { Contact, UserRole } from '../db/types';
import { AppError } from '../utils/http';

export interface AuthContext {
  userId: string;
  organizationId: string;
  teamId: string | null;
  role: UserRole;
  email: string;
  name: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  orgId: string;
  role: UserRole;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
    const user = isPgEnabled()
      ? await pgRepo.findActiveUserById(decoded.sub)
      : store.users.find((u) => u.id === decoded.sub && u.isActive);
    if (!user) {
      next(new AppError(401, 'UNAUTHORIZED', 'User session is no longer active.'));
      return;
    }

    req.auth = {
      userId: user.id,
      organizationId: user.organizationId,
      teamId: user.teamId,
      role: user.role,
      email: user.email,
      name: user.name,
    };
    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired access token.'));
  }
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (!allowed.includes(req.auth.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions for this resource.'));
      return;
    }
    next();
  };
}

export function canAccessRecord(
  auth: AuthContext,
  record: { organizationId: string; ownerId: string; teamId: string | null },
  extraCollaboratorIds: string[] = [],
): boolean {
  if (record.organizationId !== auth.organizationId) {
    return false;
  }
  if (auth.role === 'crm_admin' || auth.role === 'sales_manager') {
    return true;
  }
  if (record.ownerId === auth.userId) {
    return true;
  }
  if (auth.teamId && record.teamId === auth.teamId) {
    return true;
  }
  return extraCollaboratorIds.includes(auth.userId);
}

export function redactContactFields(contact: Contact, role: UserRole): Omit<Contact, 'ssnLast4' | 'personalNotes'> & {
  ssnLast4?: string;
  personalNotes?: string;
} {
  if (role === 'crm_admin' || role === 'sales_manager') {
    return contact;
  }
  const { ssnLast4: _ssn, personalNotes: _notes, ...safe } = contact;
  return safe;
}
