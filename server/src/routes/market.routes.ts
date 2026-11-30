import { Router } from 'express';
import { z } from 'zod';
import { getMarketOverview } from '../modules/market/market.service.js';
import { ValidationError } from '../utils/errors.js';

export const marketRouter = Router();

const marketQuerySchema = z.object({
  refresh: z.enum(['true', 'false']).optional(),
  minTurnover: z.coerce.number().min(0).max(100000).optional(),
});

marketRouter.get('/', async (req, res, next) => {
  try {
    const parsed = marketQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid market query parameters', parsed.error.issues);
    }

    const data = await getMarketOverview({
      forceRefresh: parsed.data.refresh === 'true',
      minTurnoverLacs: parsed.data.minTurnover,
    });

    res.status(200).json({
      ok: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});
