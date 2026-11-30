import { Router } from 'express';
import { z } from 'zod';
import { fetchNormalizedNews } from '../modules/news/news.service.js';
import { ValidationError } from '../utils/errors.js';

export const newsRouter = Router();

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  symbol: z.string().trim().max(24).optional(),
  category: z.enum(['ALL', 'Company', 'Market', 'Earnings', 'Policy & Macro']).optional(),
  sentiment: z.enum(['ALL', 'Positive', 'Negative', 'Neutral']).optional(),
  results: z.coerce.number().int().min(3).max(30).optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

newsRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid news query parameters', parsed.error.issues);
    }

    const effectiveQuery = parsed.data.symbol
      ? `${parsed.data.symbol.toUpperCase()} stock India`
      : parsed.data.q && parsed.data.q.length > 0
        ? parsed.data.q
        : 'Indian stock market';

    const result = await fetchNormalizedNews(effectiveQuery, {
      results: parsed.data.results ?? 15,
      forceRefresh: parsed.data.refresh === 'true',
    });

    const filteredArticles = result.articles.filter((article) => {
      if (parsed.data.category && parsed.data.category !== 'ALL') {
        if (article.category !== parsed.data.category) return false;
      }
      if (parsed.data.sentiment && parsed.data.sentiment !== 'ALL') {
        if (article.sentiment !== parsed.data.sentiment) return false;
      }
      return true;
    });

    res.status(200).json({
      ok: true,
      data: {
        ...result,
        totalFetched: result.articles.length,
        articles: filteredArticles,
      },
    });
  } catch (error) {
    next(error);
  }
});
