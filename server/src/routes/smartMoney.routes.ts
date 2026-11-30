import { Router } from 'express';
import { z } from 'zod';
import { getSmartMoneyIntelligence } from '../modules/smart-money/smartMoney.service.js';
import { ValidationError } from '../utils/errors.js';

export const smartMoneyRouter = Router();

const querySchema = z.object({
  symbol: z.string().trim().max(24).optional(),
  dealType: z.enum(['BUY', 'SELL', 'ALL']).optional(),
  minDelivery: z.coerce.number().min(0).max(100).optional(),
  minTurnover: z.coerce.number().min(0).optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

smartMoneyRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid smart-money filter parameters', parsed.error.issues);
    }

    const data = await getSmartMoneyIntelligence({
      symbol: parsed.data.symbol,
      dealType: parsed.data.dealType,
      minDeliveryPct: parsed.data.minDelivery,
      minTurnoverLacs: parsed.data.minTurnover,
      forceRefresh: parsed.data.refresh === 'true',
    });

    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});
