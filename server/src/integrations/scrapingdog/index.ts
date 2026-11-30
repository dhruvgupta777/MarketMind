import { env } from '../../config/env.js';
import { ScrapingDogClient } from './client.js';

export * from './types.js';
export * from './endpoints.js';
export * from './schemas.js';
export * from './rateLimiter.js';
export * from './creditTracker.js';
export * from './client.js';

let singletonClient: ScrapingDogClient | null = null;

export function getScrapingDogClient(): ScrapingDogClient {
  if (!singletonClient) {
    singletonClient = new ScrapingDogClient({
      apiKey: env.SCRAPINGDOG_API_KEY,
      baseUrl: env.SCRAPINGDOG_BASE_URL,
      timeoutMs: env.SCRAPINGDOG_TIMEOUT_MS,
      maxRetries: env.SCRAPINGDOG_MAX_RETRIES,
      retryBaseDelayMs: env.SCRAPINGDOG_RETRY_BASE_DELAY_MS,
    });
  }
  return singletonClient;
}
