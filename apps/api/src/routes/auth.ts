import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { pgRepo } from '../db/pgRepository';
import { isPgEnabled } from '../db/pool';
import { SEED_IDS, store } from '../db/store';
import type { UserRole } from '../db/types';
import { authenticate } from '../middleware/auth';
import { AppError, sendOk } from '../utils/http';

export const authRouter = Router();

const signupSchema = z.object({
  name: z.string().min(2).max(200),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z
    .enum(['sales_rep', 'sales_manager', 'marketing', 'support', 'crm_admin'])
    .default('sales_rep'),
  organizationId: z.string().uuid().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueTokens(user: { id: string; organizationId: string; role: UserRole }) {
  const accessToken = jwt.sign(
    { sub: user.id, orgId: user.organizationId, role: user.role },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessTtl as jwt.SignOptions['expiresIn'] },
  );

  const rawRefresh = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(
    Date.now() + env.jwtRefreshTtlDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  const tokenRecord = {
    id: crypto.randomUUID(),
    userId: user.id,
    tokenHash: hashToken(rawRefresh),
    expiresAt,
    revokedAt: null,
  };

  if (isPgEnabled()) {
    await pgRepo.createRefreshToken(tokenRecord);
  } else {
    store.refreshTokens.push(tokenRecord);
  }

  return { accessToken, refreshToken: rawRefresh };
}

authRouter.post('/signup', async (req, res, next) => {
  try {
    const body = signupSchema.parse(req.body);
    const emailLower = body.email.toLowerCase();
    const existing = isPgEnabled()
      ? await pgRepo.findUserByEmailAny(emailLower)
      : store.users.find((u) => u.email.toLowerCase() === emailLower);
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(body.password, 8);
    const userInput = {
      id: crypto.randomUUID(),
      organizationId: body.organizationId ?? SEED_IDS.orgPrimary,
      teamId: SEED_IDS.teamEnterprise,
      name: body.name.trim(),
      email: emailLower,
      passwordHash,
      role: body.role,
      isActive: true,
    };

    const user = isPgEnabled()
      ? await pgRepo.createUser(userInput)
      : (() => {
          const created = { ...userInput, createdAt: new Date().toISOString() };
          store.users.push(created);
          return created;
        })();

    const tokens = await issueTokens(user);

    sendOk(
      req,
      res,
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
          teamId: user.teamId,
        },
        ...tokens,
      },
      201,
    );
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = isPgEnabled()
      ? await pgRepo.findActiveUserByEmail(body.email)
      : store.users.find(
          (u) => u.email.toLowerCase() === body.email.toLowerCase() && u.isActive,
        );
    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const valid = await bcrypt.compare(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const tokens = await issueTokens(user);
    sendOk(req, res, {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        teamId: user.teamId,
      },
      ...tokens,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const tokenHash = hashToken(body.refreshToken);
    const record = isPgEnabled()
      ? await pgRepo.findRefreshTokenByHash(tokenHash)
      : store.refreshTokens.find((t) => t.tokenHash === tokenHash);

    if (!record || record.revokedAt || new Date(record.expiresAt) < new Date()) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is expired or revoked.');
    }

    const user = isPgEnabled()
      ? await pgRepo.findActiveUserById(record.userId)
      : store.users.find((u) => u.id === record.userId && u.isActive);
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User not found.');
    }

    if (isPgEnabled()) {
      await pgRepo.revokeRefreshTokenByHash(tokenHash);
    } else {
      record.revokedAt = new Date().toISOString();
    }
    const tokens = await issueTokens(user);
    sendOk(req, res, tokens);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const tokenHash = hashToken(body.refreshToken);
    if (isPgEnabled()) {
      await pgRepo.revokeRefreshTokenByHash(tokenHash);
    } else {
      const record = store.refreshTokens.find((t) => t.tokenHash === tokenHash);
      if (record && !record.revokedAt) {
        record.revokedAt = new Date().toISOString();
      }
    }
    sendOk(req, res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, (req, res) => {
  sendOk(req, res, { user: req.auth });
});
