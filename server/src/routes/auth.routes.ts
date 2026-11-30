import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { User } from '../models/user.model.js';
import {
  createSessionToken,
  hashPassword,
  sessionLifetimeMs,
  verifyPassword,
  verifySessionToken,
} from '../modules/auth/auth.service.js';
import { readSessionCookie, SESSION_COOKIE_NAME } from '../modules/auth/auth.middleware.js';
import { AppError, MissingCredentialError, ValidationError } from '../utils/errors.js';

export const authRouter = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(10).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_LIMIT = 10;
const MAX_TRACKED_ADDRESSES = 5_000;
const DUMMY_PASSWORD_HASH = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const trustedOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim());

function limitAuthAttempts(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const now = Date.now();
  for (const [address, attempt] of authAttempts) {
    if (attempt.resetAt <= now) authAttempts.delete(address);
  }

  const address = request.ip ?? request.socket.remoteAddress ?? 'unknown';
  let attempt = authAttempts.get(address);
  if (!attempt || attempt.resetAt <= now) {
    if (authAttempts.size >= MAX_TRACKED_ADDRESSES && !attempt) {
      next(new AppError('Too many authentication attempts. Try again later.', {
        statusCode: 429,
        code: 'AUTH_RATE_LIMITED',
      }));
      return;
    }
    attempt = { count: 0, resetAt: now + AUTH_RATE_WINDOW_MS };
    authAttempts.set(address, attempt);
  }

  if (attempt.count >= AUTH_RATE_LIMIT) {
    response.setHeader('Retry-After', Math.ceil((attempt.resetAt - now) / 1000));
    next(new AppError('Too many authentication attempts. Try again later.', {
      statusCode: 429,
      code: 'AUTH_RATE_LIMITED',
    }));
    return;
  }

  attempt.count += 1;
  next();
}

function requireTrustedOrigin(request: Request, _response: Response, next: NextFunction): void {
  const origin = request.get('origin');
  if (origin && trustedOrigins.includes(origin)) {
    next();
    return;
  }

  if (!origin && env.NODE_ENV !== 'production') {
    next();
    return;
  }

  next(new AppError('This request origin is not allowed.', {
    statusCode: 403,
    code: 'UNTRUSTED_ORIGIN',
  }));
}

function requireAuthConfiguration(): string {
  if (!env.JWT_SECRET) throw new MissingCredentialError('JWT_SECRET', 'authentication');
  if (env.JWT_SECRET.length < 32) {
    throw new AppError('JWT_SECRET must be at least 32 characters long.', {
      statusCode: 503,
      code: 'AUTH_CONFIGURATION_ERROR',
    });
  }
  if (!getDatabaseStatus().connected) {
    throw new AppError('Account services are unavailable because MongoDB is not connected.', {
      statusCode: 503,
      code: 'AUTH_DATABASE_UNAVAILABLE',
    });
  }
  return env.JWT_SECRET;
}

function setSessionCookie(response: Response, token: string): void {
  response.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    maxAge: sessionLifetimeMs(env.JWT_EXPIRES_IN),
  });
}

function clearSessionCookie(response: Response): void {
  response.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
  });
}

authRouter.post('/signup', requireTrustedOrigin, limitAuthAttempts, async (request, response, next) => {
  try {
    const parsed = signupSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError('Enter your name, a valid email, and a password of at least 10 characters.');
    }

    const secret = requireAuthConfiguration();
    const passwordHash = await hashPassword(parsed.data.password);
    let user;
    try {
      user = await User.create({
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
      });
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new AppError('An account with this email already exists. Try signing in instead.', {
          statusCode: 409,
          code: 'EMAIL_ALREADY_REGISTERED',
        });
      }
      throw error;
    }

    const token = createSessionToken(user.id, secret, env.JWT_EXPIRES_IN);
    setSessionCookie(response, token);
    response.status(201).json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/login', requireTrustedOrigin, limitAuthAttempts, async (request, response, next) => {
  try {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      throw new ValidationError('Enter a valid email and password.');
    }

    const secret = requireAuthConfiguration();
    const user = await User.findOne({ email: parsed.data.email }).select('+passwordHash');
    const passwordMatches = await verifyPassword(
      parsed.data.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !passwordMatches) {
      throw new AppError('Email or password is incorrect.', {
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
      });
    }

    const token = createSessionToken(user.id, secret, env.JWT_EXPIRES_IN);
    setSessionCookie(response, token);
    response.status(200).json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post('/logout', requireTrustedOrigin, (_request, response) => {
  clearSessionCookie(response);
  response.status(200).json({ ok: true });
});

authRouter.get('/me', async (request, response, next) => {
  try {
    const secret = requireAuthConfiguration();
    const token = readSessionCookie(request);
    const claims = token ? verifySessionToken(token, secret) : null;
    if (!claims) {
      clearSessionCookie(response);
      response.status(200).json({ ok: true, user: null });
      return;
    }

    const user = await User.findById(claims.sub);
    if (!user) {
      clearSessionCookie(response);
      response.status(200).json({ ok: true, user: null });
      return;
    }

    response.status(200).json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    next(error);
  }
});
