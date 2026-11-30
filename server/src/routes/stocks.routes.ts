import { Router } from 'express';
import { z } from 'zod';
import { getCompanyResearchDossier, listStocks } from '../modules/stocks/stocks.service.js';
import { ValidationError } from '../utils/errors.js';

export const stocksRouter = Router();

const listQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  sector: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  minChange: z.coerce.number().optional(),
  maxChange: z.coerce.number().optional(),
  minDelivery: z.coerce.number().min(0).max(100).optional(),
  minTurnover: z.coerce.number().min(0).optional(),
  sort: z.enum(['turnover', 'changePct', 'deliveryPct', 'close', 'symbol']).optional(),
  order: z.enum(['asc', 'desc']).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

stocksRouter.get('/', async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid stock filter parameters', parsed.error.issues);
    }
    const data = await listStocks(parsed.data);
    res.status(200).json({
      ok: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

const comparisonQuerySchema = z.object({
  symbols: z.string().trim().min(1).max(119),
});

stocksRouter.get('/compare', async (req, res, next) => {
  try {
    const parsed = comparisonQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Query parameter "symbols" is required');
    }

    const symbols = Array.from(
      new Set(
        parsed.data.symbols
          .split(',')
          .map((symbol) => symbol.trim().toUpperCase())
          .filter((symbol) => /^[A-Z0-9._&-]{1,24}$/.test(symbol)),
      ),
    ).slice(0, 4);

    if (symbols.length === 0) {
      throw new ValidationError('Provide up to 4 valid NSE symbols');
    }

    const settled = await Promise.allSettled(
      symbols.map((symbol) => getCompanyResearchDossier(symbol)),
    );
    const items = settled
      .filter((entry): entry is PromiseFulfilledResult<Awaited<ReturnType<typeof getCompanyResearchDossier>>> =>
        entry.status === 'fulfilled',
      )
      .map((entry) => entry.value);
    const failures = settled.flatMap((entry, index) => {
      if (entry.status === 'fulfilled') return [];
      return [{
        symbol: symbols[index]!,
        message: entry.reason instanceof Error ? entry.reason.message : 'Failed to load company data',
      }];
    });

    res.status(200).json({
      ok: true,
      data: {
        symbols,
        items,
        failures,
      },
    });
  } catch (error) {
    next(error);
  }
});

stocksRouter.get('/:symbol', async (req, res, next) => {
  try {
    const rawSymbol = req.params.symbol?.trim();
    if (!rawSymbol || !/^[A-Za-z0-9._&-]{1,24}$/.test(rawSymbol)) {
      throw new ValidationError('Invalid NSE stock symbol');
    }
    const data = await getCompanyResearchDossier(rawSymbol, { includeTechnical: false });
    res.status(200).json({
      ok: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});
