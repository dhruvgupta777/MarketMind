import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { logger, sanitizeUrlSecrets } from '../utils/logger.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} does not exist`,
    },
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    logger.warn('Operational application error', {
      code: err.code,
      statusCode: err.statusCode,
      path: req.originalUrl,
      message: err.message,
    });

    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: sanitizeUrlSecrets(err.message),
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error';
  logger.error('Unhandled server error', {
    path: req.originalUrl,
    message: rawMessage,
  });

  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred' : sanitizeUrlSecrets(rawMessage),
    },
  });
}
