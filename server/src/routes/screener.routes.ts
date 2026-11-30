import { Router } from 'express';
import { z } from 'zod';
import { getScreenerCompanyData } from '../modules/screener/screener.service.js';
import { ValidationError } from '../utils/errors.js';

export const screenerRouter = Router();

const querySchema = z.object({
  refresh: z.enum(['true', 'false']).optional(),
});

screenerRouter.get('/company/:symbol', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid Screener company query parameters', parsed.error.issues);
    }

    const data = await getScreenerCompanyData(req.params.symbol!, {
      forceRefresh: parsed.data.refresh === 'true',
    });
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});
