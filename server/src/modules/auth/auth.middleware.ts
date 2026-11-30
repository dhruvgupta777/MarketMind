import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError, MissingCredentialError } from '../../utils/errors.js';
import { verifySessionToken } from './auth.service.js';

export const SESSION_COOKIE_NAME = 'marketmind_session';

export function readSessionCookie(request: Request): string | undefined {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;

  for (const cookie of cookieHeader.split(';')) {
    const separatorIndex = cookie.indexOf('=');
    if (separatorIndex < 0) continue;
    if (cookie.slice(0, separatorIndex).trim() === SESSION_COOKIE_NAME) {
      return cookie.slice(separatorIndex + 1).trim();
    }
  }
  return undefined;
}

export function requireAuth(request: Request, response: Response, next: NextFunction): void {
  if (!env.JWT_SECRET) {
    next(new MissingCredentialError('JWT_SECRET', 'authentication'));
    return;
  }

  const token = readSessionCookie(request);
  const claims = token ? verifySessionToken(token, env.JWT_SECRET) : null;
  if (!claims) {
    next(new AppError('Sign in to continue.', { statusCode: 401, code: 'UNAUTHENTICATED' }));
    return;
  }

  response.locals.userId = claims.sub;
  next();
}
