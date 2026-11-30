import axios, { type AxiosAdapter, type AxiosError, type AxiosInstance } from 'axios';
import mongoose from 'mongoose';
import type { z } from 'zod';
import { env } from '../../config/env.js';
import { ApiLogModel } from '../../models/apiLog.model.js';
import {
  InMemoryTTLCache,
  type CacheStats,
  type ICacheProvider,
} from '../../services/cache.service.js';
import {
  ExternalApiError,
  MissingCredentialError,
  RateLimitError,
  TimeoutError,
} from '../../utils/errors.js';
import { logger, sanitizeUrlSecrets, type StructuredLogger } from '../../utils/logger.js';
import { ScrapingDogCreditTracker, type CreditUsageSnapshot } from './creditTracker.js';
import { SCRAPINGDOG_ENDPOINTS } from './endpoints.js';
import { ScrapingDogRateLimiter, type RateLimiterStats } from './rateLimiter.js';
import {
  bingSearchSchema,
  braveSearchSchema,
  cleanQueryParams,
  emptyParamsSchema,
  generalScraperSchema,
  googleAiModeSchema,
  googleAiOverviewSchema,
  googleFinanceSchema,
  googleJobsSchema,
  googleNewsLightSchema,
  googleNewsSearchSchema,
  googleNewsV2Schema,
  googlePatentDetailsSchema,
  googlePatentsSchema,
  googleSearchAdvanceSchema,
  googleSearchSchema,
  googleTrendsSchema,
  linkedInCompanySchema,
  linkedInJobsSchema,
  validateWithSchema,
  xPostSchema,
  xProfileSchema,
  youtubeChannelSchema,
  youtubeCommentsSchema,
  youtubeSearchSchema,
  youtubeTranscriptsSchema,
  youtubeVideoSchema,
} from './schemas.js';
import type {
  ApiLogSink,
  BingSearchParams,
  BraveSearchParams,
  GeneralScraperParams,
  GoogleAiModeParams,
  GoogleAiOverviewParams,
  GoogleFinanceParams,
  GoogleJobsParams,
  GoogleNewsLightParams,
  GoogleNewsParams,
  GooglePatentDetailsParams,
  GooglePatentsParams,
  GoogleSearchAdvanceParams,
  GoogleSearchParams,
  GoogleTrendsParams,
  LinkedInCompanyParams,
  LinkedInJobsParams,
  ScrapingDogEndpointId,
  ScrapingDogEndpointSpec,
  ScrapingDogRequestOptions,
  ScrapingDogResponse,
  XPostParams,
  XProfileParams,
  YouTubeChannelParams,
  YouTubeCommentsParams,
  YouTubeSearchParams,
  YouTubeTranscriptsParams,
  YouTubeVideoParams,
} from './types.js';

export interface ScrapingDogClientConfig {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  cache?: ICacheProvider;
  rateLimiter?: ScrapingDogRateLimiter;
  creditTracker?: ScrapingDogCreditTracker;
  httpAdapter?: AxiosAdapter;
  logger?: StructuredLogger;
}

export interface ScrapingDogUsageSnapshot {
  configured: boolean;
  baseUrl: string;
  credits: CreditUsageSnapshot;
  cache: CacheStats;
  rateLimiter: RateLimiterStats;
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const RETRYABLE_NETWORK_CODES = new Set([
  'ECONNABORTED',
  'ETIMEDOUT',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSanitizedRequestUrl(
  baseUrl: string,
  endpointPath: string,
  cleanParams: Record<string, string | number | boolean>,
): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  const url = new URL(`${normalizedBase}${normalizedPath}`);
  for (const [key, value] of Object.entries(cleanParams)) {
    url.searchParams.set(key, String(value));
  }
  return sanitizeUrlSecrets(url.toString());
}

/**
 * Strips embedded ScrapingDog callback links (`scrapingdog_link`) and any api_key query
 * parameters from upstream JSON payloads before caching or returning to callers.
 */
export function sanitizeScrapingDogPayload<T>(payload: T, depth = 0): T {
  if (depth > 12 || payload === null || payload === undefined) {
    return payload;
  }
  if (typeof payload === 'string') {
    return (payload.includes('api_key=') ? sanitizeUrlSecrets(payload) : payload) as T;
  }
  if (Array.isArray(payload)) {
    return payload.map((item) => sanitizeScrapingDogPayload(item, depth + 1)) as T;
  }
  if (typeof payload === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
      if (key === 'scrapingdog_link' || key === 'apiKey' || key === 'api_key') {
        continue;
      }
      out[key] = sanitizeScrapingDogPayload(value, depth + 1);
    }
    return out as T;
  }
  return payload;
}

function estimateCreditsUsed(
  spec: ScrapingDogEndpointSpec,
  cleanParams: Record<string, string | number | boolean>,
  headers?: Record<string, unknown>,
): number {
  const headerValue = headers?.['x-scrapingdog-credits'] ?? headers?.['x-credits-used'];
  if (headerValue !== undefined) {
    const parsed = Number(headerValue);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  if (spec.id === 'general_scraper') {
    const isDynamic = cleanParams.dynamic === true;
    const isPremium = cleanParams.premium === true;
    if (isDynamic && isPremium) return 10;
    if (isDynamic || isPremium) return 5;
    return 1;
  }

  return spec.documentedCreditCost ?? 0;
}

export class MongooseApiLogSink implements ApiLogSink {
  public async record(entry: Parameters<ApiLogSink['record']>[0]): Promise<void> {
    if (mongoose.connection.readyState !== 1) {
      return;
    }
    await ApiLogModel.create(entry);
  }
}

export class ScrapingDogClient {
  #apiKey?: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly cache: ICacheProvider;
  private readonly rateLimiter: ScrapingDogRateLimiter;
  private readonly creditTracker: ScrapingDogCreditTracker;
  private readonly http: AxiosInstance;
  private readonly log: StructuredLogger;

  constructor(config: ScrapingDogClientConfig = {}) {
    this.#apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? env.SCRAPINGDOG_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = config.timeoutMs ?? env.SCRAPINGDOG_TIMEOUT_MS;
    this.maxRetries = config.maxRetries ?? env.SCRAPINGDOG_MAX_RETRIES;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? env.SCRAPINGDOG_RETRY_BASE_DELAY_MS;
    this.log = config.logger ?? logger.child('scrapingdog');

    this.cache =
      config.cache ??
      new InMemoryTTLCache({
        maxEntries: env.SCRAPINGDOG_CACHE_MAX_ENTRIES,
        defaultTtlSeconds: env.SCRAPINGDOG_CACHE_TTL_SECONDS,
      });

    this.rateLimiter =
      config.rateLimiter ??
      new ScrapingDogRateLimiter({
        requestsPerSecond: env.SCRAPINGDOG_RATE_LIMIT_PER_SEC,
        maxConcurrent: env.SCRAPINGDOG_MAX_CONCURRENT,
      });

    this.creditTracker =
      config.creditTracker ?? new ScrapingDogCreditTracker(new MongooseApiLogSink());

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeoutMs,
      adapter: config.httpAdapter,
      headers: {
        Accept: 'application/json, text/plain, text/html, */*',
      },
    });
  }

  public isConfigured(): boolean {
    return Boolean(this.#apiKey);
  }

  public getUsageSnapshot(): ScrapingDogUsageSnapshot {
    return {
      configured: this.isConfigured(),
      baseUrl: this.baseUrl,
      credits: this.creditTracker.getSnapshot(),
      cache: this.cache.getStats(),
      rateLimiter: this.rateLimiter.getStats(),
    };
  }

  // --- Account ---

  public getAccountInfo<T = unknown>(
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('account', {}, emptyParamsSchema, options);
  }

  // --- Financial & Search (10) ---

  public scrapeUrl<T = string>(
    params: GeneralScraperParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('general_scraper', params, generalScraperSchema, {
      ...options,
      sourceUrlOverride: options?.sourceUrlOverride ?? params.url,
    });
  }

  public getGoogleFinance<T = unknown>(
    params: GoogleFinanceParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_finance', params, googleFinanceSchema, options);
  }

  public searchGoogle<T = unknown>(
    params: GoogleSearchParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_search', params, googleSearchSchema, options);
  }

  public searchGoogleAdvanced<T = unknown>(
    params: GoogleSearchAdvanceParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute(
      'google_search_advance',
      { ...params, advance_search: true },
      googleSearchAdvanceSchema,
      options,
    );
  }

  public getGoogleNews<T = unknown>(
    params: GoogleNewsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_news', params, googleNewsV2Schema, options);
  }

  public getGoogleNewsLight<T = unknown>(
    params: GoogleNewsLightParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_news_light', params, googleNewsLightSchema, options);
  }

  public searchGoogleNews<T = unknown>(
    params: GoogleNewsParams & { query: string },
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_news_search', params, googleNewsSearchSchema, options);
  }

  public getGoogleTrends<T = unknown>(
    params: GoogleTrendsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_trends', params, googleTrendsSchema, options);
  }

  public getGoogleAiOverview<T = unknown>(
    params: GoogleAiOverviewParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_ai_overview', params, googleAiOverviewSchema, options);
  }

  public getGoogleAiMode<T = unknown>(
    params: GoogleAiModeParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_ai_mode', params, googleAiModeSchema, options);
  }

  // --- Social intelligence (7) ---

  public getXPost<T = unknown>(
    params: XPostParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('x_post', params, xPostSchema, options);
  }

  public getXProfile<T = unknown>(
    params: XProfileParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('x_profile', params, xProfileSchema, options);
  }

  public searchYouTube<T = unknown>(
    params: YouTubeSearchParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('youtube_search', params, youtubeSearchSchema, options);
  }

  public getYouTubeTranscripts<T = unknown>(
    params: YouTubeTranscriptsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('youtube_transcripts', params, youtubeTranscriptsSchema, options);
  }

  public getYouTubeComments<T = unknown>(
    params: YouTubeCommentsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('youtube_comments', params, youtubeCommentsSchema, options);
  }

  public getYouTubeChannel<T = unknown>(
    params: YouTubeChannelParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('youtube_channel', params, youtubeChannelSchema, options);
  }

  public getYouTubeVideo<T = unknown>(
    params: YouTubeVideoParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('youtube_video', params, youtubeVideoSchema, options);
  }

  // --- Additional company research (7) ---

  public searchLinkedInJobs<T = unknown>(
    params: LinkedInJobsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('linkedin_jobs', params, linkedInJobsSchema, options);
  }

  public getLinkedInCompany<T = unknown>(
    params: LinkedInCompanyParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute(
      'linkedin_company',
      { ...params, type: 'company' },
      linkedInCompanySchema,
      options,
    );
  }

  public searchGoogleJobs<T = unknown>(
    params: GoogleJobsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_jobs', params, googleJobsSchema, options);
  }

  public searchGooglePatents<T = unknown>(
    params: GooglePatentsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_patents', params, googlePatentsSchema, options);
  }

  public getGooglePatentDetails<T = unknown>(
    params: GooglePatentDetailsParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('google_patent_details', params, googlePatentDetailsSchema, options);
  }

  public searchBing<T = unknown>(
    params: BingSearchParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('bing_search', params, bingSearchSchema, options);
  }

  public searchBrave<T = unknown>(
    params: BraveSearchParams,
    options?: ScrapingDogRequestOptions,
  ): Promise<ScrapingDogResponse<T>> {
    return this.execute('brave_search', params, braveSearchSchema, options);
  }

  // --- Core Request Pipeline ---

  private async execute<TInput extends object, TOutput>(
    endpointId: ScrapingDogEndpointId,
    rawParams: TInput,
    schema: z.ZodType<TInput>,
    options: ScrapingDogRequestOptions = {},
  ): Promise<ScrapingDogResponse<TOutput>> {
    const spec = SCRAPINGDOG_ENDPOINTS[endpointId];

    if (!this.#apiKey) {
      throw new MissingCredentialError('SCRAPINGDOG_API_KEY', `ScrapingDog (${endpointId})`);
    }

    const validatedParams = validateWithSchema(schema, rawParams, endpointId);
    const cleanParams = cleanQueryParams(validatedParams as Record<string, unknown>);
    const sanitizedEndpointUrl = buildSanitizedRequestUrl(this.baseUrl, spec.path, cleanParams);
    const sourceUrl = options.sourceUrlOverride ?? sanitizedEndpointUrl;
    const cacheKey = `scrapingdog:${endpointId}:${JSON.stringify(cleanParams)}`;
    const cacheTtlSeconds = options.cacheTtlSeconds ?? spec.cacheTtlSeconds;

    const warnings: string[] = [];
    if (spec.validationStatus === 'requires_endpoint_verification') {
      warnings.push(
        `Endpoint "${endpointId}" (${spec.path}) requires endpoint/parameter verification before production reliance.`,
      );
    }

    if (!options.bypassCache && cacheTtlSeconds > 0) {
      const cached = this.cache.get<ScrapingDogResponse<TOutput>>(cacheKey);
      if (cached) {
        await this.creditTracker.recordCall({
          provider: 'scrapingdog',
          endpointId,
          httpMethod: spec.httpMethod,
          requestUrlSanitized: sanitizedEndpointUrl,
          queryParamsSanitized: cleanParams,
          statusCode: cached.httpStatus,
          success: true,
          cached: true,
          latencyMs: 0,
          estimatedCredits: 0,
          errorCode: null,
          errorMessage: null,
          requestedAt: new Date(),
        });
        this.log.debug('ScrapingDog cache hit', { endpointId, sourceUrl });
        return {
          ...cached,
          cached: true,
          latencyMs: 0,
          estimatedCredits: 0,
        };
      }
    }

    const startedAt = Date.now();
    const maxRetries = options.maxRetries ?? this.maxRetries;
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;

    try {
      const axiosResponse = await this.rateLimiter.schedule(() =>
        this.executeWithRetry<TOutput>(spec, cleanParams, {
          maxRetries,
          timeoutMs,
          sanitizedEndpointUrl,
        }),
      );

      const latencyMs = Math.max(0, Date.now() - startedAt);
      const estimatedCredits = estimateCreditsUsed(
        spec,
        cleanParams,
        axiosResponse.headers as Record<string, unknown>,
      );

      const sanitizedData = sanitizeScrapingDogPayload(axiosResponse.data);

      const normalized: ScrapingDogResponse<TOutput> = {
        provider: 'scrapingdog',
        endpointId,
        data: sanitizedData,
        httpStatus: axiosResponse.status,
        sourceUrl,
        retrievedAt: new Date().toISOString(),
        cached: false,
        latencyMs,
        estimatedCredits,
        validationStatus: spec.validationStatus,
        ...(warnings.length > 0 ? { warnings } : {}),
      };

      if (cacheTtlSeconds > 0) {
        this.cache.set(cacheKey, normalized, cacheTtlSeconds);
      }

      await this.creditTracker.recordCall({
        provider: 'scrapingdog',
        endpointId,
        httpMethod: spec.httpMethod,
        requestUrlSanitized: sanitizedEndpointUrl,
        queryParamsSanitized: cleanParams,
        statusCode: axiosResponse.status,
        success: true,
        cached: false,
        latencyMs,
        estimatedCredits,
        errorCode: null,
        errorMessage: null,
        requestedAt: new Date(),
      });

      this.log.info('ScrapingDog request succeeded', {
        endpointId,
        httpStatus: axiosResponse.status,
        latencyMs,
        estimatedCredits,
        sourceUrl,
      });

      return normalized;
    } catch (error) {
      const latencyMs = Math.max(0, Date.now() - startedAt);
      const mapped = this.mapError(endpointId, timeoutMs, error);

      await this.creditTracker.recordCall({
        provider: 'scrapingdog',
        endpointId,
        httpMethod: spec.httpMethod,
        requestUrlSanitized: sanitizedEndpointUrl,
        queryParamsSanitized: cleanParams,
        statusCode: mapped.upstreamStatus ?? null,
        success: false,
        cached: false,
        latencyMs,
        estimatedCredits: 0,
        errorCode: mapped.code,
        errorMessage: mapped.message,
        requestedAt: new Date(),
      });

      this.log.error('ScrapingDog request failed', {
        endpointId,
        code: mapped.code,
        upstreamStatus: mapped.upstreamStatus ?? null,
        latencyMs,
        sourceUrl,
        message: mapped.message,
      });

      throw mapped;
    }
  }

  private async executeWithRetry<TOutput>(
    spec: ScrapingDogEndpointSpec,
    cleanParams: Record<string, string | number | boolean>,
    options: { maxRetries: number; timeoutMs: number; sanitizedEndpointUrl: string },
  ) {
    let attempt = 0;

    while (true) {
      try {
        return await this.http.request<TOutput>({
          method: spec.httpMethod,
          url: spec.path,
          timeout: options.timeoutMs,
          params: {
            ...cleanParams,
            api_key: this.#apiKey,
          },
        });
      } catch (error) {
        const canRetry = attempt < options.maxRetries && this.isRetryableError(error);
        if (!canRetry) {
          throw error;
        }

        attempt += 1;
        const jitter = Math.floor(Math.random() * Math.min(150, this.retryBaseDelayMs));
        const backoffMs = this.retryBaseDelayMs * Math.pow(2, attempt - 1) + jitter;

        this.log.warn('Retrying transient ScrapingDog error', {
          endpointId: spec.id,
          attempt,
          maxRetries: options.maxRetries,
          backoffMs,
          requestUrl: options.sanitizedEndpointUrl,
        });

        await sleep(backoffMs);
      }
    }
  }

  private isRetryableError(error: unknown): boolean {
    if (!axios.isAxiosError(error)) {
      return false;
    }
    const status = error.response?.status;
    if (status !== undefined) {
      return RETRYABLE_HTTP_STATUSES.has(status);
    }
    return Boolean(error.code && RETRYABLE_NETWORK_CODES.has(error.code));
  }

  private mapError(
    endpointId: ScrapingDogEndpointId,
    timeoutMs: number,
    error: unknown,
  ): ExternalApiError {
    if (error instanceof ExternalApiError) {
      return error;
    }

    if (axios.isAxiosError(error)) {
      const axiosErr = error as AxiosError;
      const status = axiosErr.response?.status;

      if (axiosErr.code === 'ECONNABORTED' || axiosErr.code === 'ETIMEDOUT') {
        return new TimeoutError('scrapingdog', endpointId, timeoutMs);
      }

      if (status === 429) {
        return new RateLimitError('scrapingdog', endpointId);
      }

      const safeMessage = sanitizeUrlSecrets(
        axiosErr.message || `ScrapingDog upstream request failed (${status ?? 'network error'})`,
      );

      return new ExternalApiError(safeMessage, {
        provider: 'scrapingdog',
        endpointId,
        statusCode: status && status >= 400 && status < 500 ? status : 502,
        upstreamStatus: status,
        code: status === 401 || status === 403 ? 'UPSTREAM_AUTH_ERROR' : 'EXTERNAL_API_ERROR',
      });
    }

    const safeMessage = sanitizeUrlSecrets(
      error instanceof Error ? error.message : 'Unknown ScrapingDog error',
    );
    return new ExternalApiError(safeMessage, {
      provider: 'scrapingdog',
      endpointId,
    });
  }
}
