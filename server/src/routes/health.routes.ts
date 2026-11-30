import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { env, getCredentialReadiness } from '../config/env.js';
import { getRegistrySummary } from '../integrations/registry.js';
import { getScrapingDogClient } from '../integrations/scrapingdog/index.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  const database = getDatabaseStatus();
  const credentials = getCredentialReadiness(env);
  const scrapingDogUsage = getScrapingDogClient().getUsageSnapshot();
  const registrySummary = getRegistrySummary(env, scrapingDogUsage.credits);

  const mongoMessage = !database.configured
    ? 'MongoDB: Not connected — MONGODB_URI missing'
    : database.connected
      ? `MongoDB: Connected (${database.databaseName ?? 'default'})`
      : `MongoDB: Disconnected — ${database.lastError ?? database.state}`;

  const redisMessage = env.REDIS_URL
    ? 'Redis: URL configured (BullMQ/distributed cache scheduled)'
    : 'Redis: Not configured — REDIS_URL missing (using in-memory + local disk cache)';

  const scrapingDogMessage = scrapingDogUsage.configured
    ? scrapingDogUsage.credits.liveCalls > 0
      ? `ScrapingDog: Key configured & active (${scrapingDogUsage.credits.liveCalls} live calls, ${scrapingDogUsage.credits.failedCalls} failed)`
      : 'ScrapingDog: Key configured (awaiting live traffic in this session)'
    : 'ScrapingDog: Not configured — SCRAPINGDOG_API_KEY missing';

  const geminiMessage = env.GEMINI_API_KEY
    ? `Gemini AI: Key configured (${env.GEMINI_MODEL})`
    : 'Gemini AI: Not configured — GEMINI_API_KEY missing';

  const fullyReady =
    database.connected && scrapingDogUsage.configured && Boolean(env.GEMINI_API_KEY);

  res.status(200).json({
    ok: true,
    fullyReady,
    service: 'marketmind-server',
    version: '0.2.0',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    diagnostics: {
      backend: 'Express API: Online (HTTP server responsive)',
      mongodb: mongoMessage,
      redis: redisMessage,
      scrapingdog: scrapingDogMessage,
      gemini: geminiMessage,
    },
    database,
    redis: {
      configured: Boolean(env.REDIS_URL),
      connected: false,
      statusMessage: redisMessage,
    },
    gemini: {
      configured: Boolean(env.GEMINI_API_KEY),
      model: env.GEMINI_MODEL,
      statusMessage: geminiMessage,
    },
    credentials,
    integrations: {
      summary: registrySummary,
      scrapingdog: scrapingDogUsage,
    },
  });
});
