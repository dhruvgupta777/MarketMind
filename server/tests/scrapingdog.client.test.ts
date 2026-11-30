import type { AxiosAdapter, AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { ScrapingDogClient } from '../src/integrations/scrapingdog/client.js';
import { ScrapingDogCreditTracker } from '../src/integrations/scrapingdog/creditTracker.js';
import { ScrapingDogRateLimiter } from '../src/integrations/scrapingdog/rateLimiter.js';
import type { ApiLogEntryInput, ApiLogSink } from '../src/integrations/scrapingdog/types.js';
import { InMemoryTTLCache } from '../src/services/cache.service.js';
import {
  ExternalApiError,
  MissingCredentialError,
  ValidationError,
} from '../src/utils/errors.js';

function createOkResponse(data: unknown, config: Parameters<AxiosAdapter>[0], status = 200): AxiosResponse {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
  };
}

describe('ScrapingDogClient', () => {
  it('fails fast with MissingCredentialError when SCRAPINGDOG_API_KEY is absent', async () => {
    const client = new ScrapingDogClient({
      apiKey: undefined,
      httpAdapter: async () => {
        throw new Error('HTTP adapter should never be called without an API key');
      },
    });

    await expect(client.getGoogleFinance({ query: 'RELIANCE:NSE' })).rejects.toBeInstanceOf(
      MissingCredentialError,
    );
  });

  it('validates parameters with Zod before making HTTP calls', async () => {
    let called = false;
    const client = new ScrapingDogClient({
      apiKey: 'secret-sd-key',
      httpAdapter: async (config) => {
        called = true;
        return createOkResponse({}, config);
      },
    });

    await expect(client.scrapeUrl({ url: 'not-a-valid-url' })).rejects.toBeInstanceOf(ValidationError);
    expect(called).toBe(false);
  });

  it('caches identical requests, masks api_key from logs/urls, and tracks credits', async () => {
    const recordedLogs: ApiLogEntryInput[] = [];
    const sink: ApiLogSink = {
      async record(entry) {
        recordedLogs.push(entry);
      },
    };

    let networkCalls = 0;
    let capturedApiKey: string | undefined;

    const client = new ScrapingDogClient({
      apiKey: 'sd_live_super_secret_123',
      baseUrl: 'https://api.scrapingdog.com',
      cache: new InMemoryTTLCache({ maxEntries: 50, defaultTtlSeconds: 600 }),
      rateLimiter: new ScrapingDogRateLimiter({ requestsPerSecond: 100, maxConcurrent: 5 }),
      creditTracker: new ScrapingDogCreditTracker(sink),
      httpAdapter: async (config) => {
        networkCalls += 1;
        capturedApiKey = config.params?.api_key as string | undefined;
        return createOkResponse({ summary: { title: 'Reliance Industries Ltd' } }, config);
      },
    });

    const first = await client.getGoogleFinance<{ summary: { title: string } }>({
      query: 'RELIANCE:NSE',
    });
    const second = await client.getGoogleFinance<{ summary: { title: string } }>({
      query: 'RELIANCE:NSE',
    });

    expect(capturedApiKey).toBe('sd_live_super_secret_123');
    expect(networkCalls).toBe(1);
    expect(first.cached).toBe(false);
    expect(first.estimatedCredits).toBe(5);
    expect(first.sourceUrl).toBe('https://api.scrapingdog.com/google_finance?query=RELIANCE%3ANSE');
    expect(first.sourceUrl).not.toContain('sd_live_super_secret_123');

    expect(second.cached).toBe(true);
    expect(second.estimatedCredits).toBe(0);
    expect(second.data.summary.title).toBe('Reliance Industries Ltd');

    expect(recordedLogs).toHaveLength(2);
    expect(JSON.stringify(recordedLogs)).not.toContain('sd_live_super_secret_123');
    expect(client.getUsageSnapshot().credits.totalEstimatedCredits).toBe(5);
  });

  it('retries transient 503 failures and succeeds while not retrying 401 auth errors', async () => {
    let attempts503 = 0;
    const retryClient = new ScrapingDogClient({
      apiKey: 'sd_key',
      maxRetries: 2,
      retryBaseDelayMs: 5,
      rateLimiter: new ScrapingDogRateLimiter({ requestsPerSecond: 100, maxConcurrent: 5 }),
      httpAdapter: async (config) => {
        attempts503 += 1;
        if (attempts503 < 2) {
          throw {
            isAxiosError: true,
            message: 'Service Unavailable',
            config,
            response: { status: 503, data: {} },
          };
        }
        return createOkResponse('SYMBOL,SERIES\nRELIANCE,EQ', config);
      },
    });

    const okRes = await retryClient.scrapeUrl({
      url: 'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_27112026.csv',
    });
    expect(attempts503).toBe(2);
    expect(okRes.sourceUrl).toBe(
      'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_27112026.csv',
    );
    expect(okRes.validationStatus).toBe('tested_via_scraper');

    let attempts401 = 0;
    const authFailClient = new ScrapingDogClient({
      apiKey: 'bad_key_should_not_leak',
      maxRetries: 2,
      retryBaseDelayMs: 5,
      httpAdapter: async (config) => {
        attempts401 += 1;
        throw {
          isAxiosError: true,
          message: 'Request failed for ?api_key=bad_key_should_not_leak',
          config,
          response: { status: 401, data: { message: 'Invalid API key' } },
        };
      },
    });

    try {
      await authFailClient.searchGoogle({ query: 'Reliance Industries NSE' });
      expect.unreachable('Expected ExternalApiError');
    } catch (error) {
      expect(error).toBeInstanceOf(ExternalApiError);
      const err = error as ExternalApiError;
      expect(err.upstreamStatus).toBe(401);
      expect(err.message).not.toContain('bad_key_should_not_leak');
      expect(attempts401).toBe(1);
    }
  });

  it('strips embedded scrapingdog_link secrets and emits warning for unverified endpoints', async () => {
    const client = new ScrapingDogClient({
      apiKey: 'sd_key',
      httpAdapter: async (config) =>
        createOkResponse(
          {
            jobs: [{ title: 'Analyst', scrapingdog_link: 'https://api.scrapingdog.com/jobs?api_key=sd_key' }],
          },
          config,
        ),
    });

    const response = await client.searchLinkedInJobs({ field: 'Finance', location: 'India' });
    expect(response.validationStatus).toBe('requires_endpoint_verification');
    expect(response.warnings?.[0]).toContain('requires endpoint/parameter verification');
    expect(JSON.stringify(response.data)).not.toContain('sd_key');
    expect(JSON.stringify(response.data)).not.toContain('scrapingdog_link');
  });
});
