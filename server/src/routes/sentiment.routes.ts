import { Router } from 'express';
import { z } from 'zod';
import {
  getSocialIntelligence,
  getYouTubeVideoTranscriptAnalysis,
} from '../modules/sentiment/sentiment.service.js';
import { ValidationError } from '../utils/errors.js';

export const sentimentRouter = Router();

const querySchema = z.object({
  q: z.string().trim().max(120).optional(),
  symbol: z.string().trim().max(24).optional(),
  refresh: z.enum(['true', 'false']).optional(),
});

sentimentRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new ValidationError('Invalid sentiment query parameters', parsed.error.issues);
    }

    const topic = parsed.data.symbol
      ? parsed.data.symbol.toUpperCase()
      : parsed.data.q && parsed.data.q.length > 0
        ? parsed.data.q
        : 'Nifty 50 Indian stocks';

    const data = await getSocialIntelligence(topic, {
      forceRefresh: parsed.data.refresh === 'true',
    });

    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});

sentimentRouter.get('/transcript', async (req, res, next) => {
  try {
    const v = typeof req.query.v === 'string' ? req.query.v.trim() : '';
    if (!v) {
      throw new ValidationError('YouTube video ID query param "v" is required');
    }
    const data = await getYouTubeVideoTranscriptAnalysis(v);
    res.status(200).json({ ok: true, data });
  } catch (error) {
    next(error);
  }
});
