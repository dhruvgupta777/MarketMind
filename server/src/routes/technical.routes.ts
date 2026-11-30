import { Router } from 'express';
import { z } from 'zod';
import { getTechnicalAnalysis } from '../modules/technical/technical.service.js';
import { ValidationError } from '../utils/errors.js';

export const technicalRouter = Router();

const technicalQuerySchema = z.object({
  symbol: z.string().trim().min(1).max(24).optional(),
  timeframe: z.enum(['1D', '1M', '3M']).default('1M'),
});

technicalRouter.get('/', async (req, res, next) => {
  try {
    const parsed = technicalQuerySchema.safeParse(req.query);
    if (!parsed.success || !parsed.data.symbol) {
      throw new ValidationError(
        'Query parameter "symbol" is required (e.g., ?symbol=RELIANCE&timeframe=1M)',
      );
    }
    const data = await getTechnicalAnalysis(parsed.data.symbol, parsed.data.timeframe);
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});

technicalRouter.get('/:symbol', async (req, res, next) => {
  try {
    const parsed = technicalQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid technical analysis parameters', parsed.error.issues);
    }
    const symbol = req.params.symbol?.trim();
    if (!symbol) {
      throw new ValidationError('Stock symbol is required');
    }
    const data = await getTechnicalAnalysis(symbol, parsed.data.timeframe);
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});
