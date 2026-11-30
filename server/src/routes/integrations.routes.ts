import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  getIntegrationById,
  getRegistrySummary,
  listIntegrations,
} from '../integrations/registry.js';
import { getScrapingDogClient } from '../integrations/scrapingdog/index.js';
import { ValidationError } from '../utils/errors.js';

export const integrationsRouter = Router();

const registryQuerySchema = z.object({
  provider: z.enum(['scrapingdog', 'nse_india', 'bse_india', 'llm_gemini']).optional(),
  domain: z
    .enum([
      'account',
      'financial_search',
      'social_intelligence',
      'company_research',
      'exchange_data',
      'corporate_disclosures',
      'ai_orchestration',
    ])
    .optional(),
  status: z
    .enum([
      'integrated',
      'tested',
      'failed',
      'implemented',
      'configured',
      'registered',
      'disabled',
    ])
    .optional(),
  search: z.string().trim().max(120).optional(),
});

integrationsRouter.get('/registry', (req, res) => {
  const parsed = registryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new ValidationError('Invalid registry filter query parameters', parsed.error.issues);
  }

  const client = getScrapingDogClient();
  const creditSnapshot = client.getUsageSnapshot().credits;
  const items = listIntegrations(parsed.data, env, creditSnapshot);
  const summary = getRegistrySummary(env, creditSnapshot);

  res.status(200).json({
    ok: true,
    summary,
    count: items.length,
    items,
  });
});

integrationsRouter.get('/registry/:id', (req, res) => {
  const creditSnapshot = getScrapingDogClient().getUsageSnapshot().credits;
  const item = getIntegrationById(req.params.id, env, creditSnapshot);
  if (!item) {
    res.status(404).json({
      ok: false,
      error: {
        code: 'INTEGRATION_NOT_FOUND',
        message: `Integration "${req.params.id}" not found in registry`,
      },
    });
    return;
  }

  res.status(200).json({
    ok: true,
    item,
  });
});

integrationsRouter.get('/scrapingdog/usage', (_req, res) => {
  res.status(200).json({
    ok: true,
    usage: getScrapingDogClient().getUsageSnapshot(),
  });
});

integrationsRouter.post('/scrapingdog/test', async (_req, res, next) => {
  try {
    const response = await getScrapingDogClient().getAccountInfo<{
      requestLimit?: number;
      requestUsed?: number;
      concurrency_limit?: number;
      pack?: string;
      dailyCreditLimit?: number | null;
      dailyCreditsUsed?: number;
    }>({ bypassCache: true });

    res.status(200).json({
      ok: true,
      reachable: true,
      retrievedAt: response.retrievedAt,
      latencyMs: response.latencyMs,
      account: {
        pack: response.data.pack ?? 'unknown',
        requestLimit: response.data.requestLimit ?? null,
        requestUsed: response.data.requestUsed ?? null,
        concurrencyLimit: response.data.concurrency_limit ?? null,
        dailyCreditLimit: response.data.dailyCreditLimit ?? null,
        dailyCreditsUsed: response.data.dailyCreditsUsed ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
});
