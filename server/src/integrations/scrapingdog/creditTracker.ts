import { logger } from '../../utils/logger.js';
import type { ApiLogEntryInput, ApiLogSink, ScrapingDogEndpointId } from './types.js';

export interface EndpointUsageCounters {
  liveCalls: number;
  cachedCalls: number;
  failedCalls: number;
  estimatedCredits: number;
  lastCalledAt: string | null;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastErrorMessage: string | null;
}

export interface SanitizedErrorRecord {
  endpointId: ScrapingDogEndpointId;
  statusCode: number | null;
  errorCode: string | null;
  errorMessage: string;
  occurredAt: string;
}

export interface CreditUsageSnapshot {
  sessionStartedAt: string;
  totalCalls: number;
  liveCalls: number;
  cachedCalls: number;
  failedCalls: number;
  totalEstimatedCredits: number;
  byEndpoint: Partial<Record<ScrapingDogEndpointId, EndpointUsageCounters>>;
  recentErrors: SanitizedErrorRecord[];
}

const MAX_RECENT_ERRORS = 25;

export class ScrapingDogCreditTracker {
  private readonly sessionStartedAt = new Date().toISOString();
  private totalCalls = 0;
  private liveCalls = 0;
  private cachedCalls = 0;
  private failedCalls = 0;
  private totalEstimatedCredits = 0;
  private readonly byEndpoint: Partial<Record<ScrapingDogEndpointId, EndpointUsageCounters>> = {};
  private readonly recentErrors: SanitizedErrorRecord[] = [];
  private readonly sink?: ApiLogSink;

  constructor(sink?: ApiLogSink) {
    this.sink = sink;
  }

  public async recordCall(entry: ApiLogEntryInput): Promise<void> {
    this.totalCalls += 1;
    if (entry.cached) {
      this.cachedCalls += 1;
    } else {
      this.liveCalls += 1;
    }
    if (!entry.success) {
      this.failedCalls += 1;
    }
    this.totalEstimatedCredits += entry.estimatedCredits;

    const iso = entry.requestedAt.toISOString();
    const current = this.byEndpoint[entry.endpointId] ?? {
      liveCalls: 0,
      cachedCalls: 0,
      failedCalls: 0,
      estimatedCredits: 0,
      lastCalledAt: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastErrorMessage: null,
    };

    if (entry.cached) {
      current.cachedCalls += 1;
    } else {
      current.liveCalls += 1;
    }

    if (entry.success) {
      current.lastSuccessAt = iso;
    } else {
      current.failedCalls += 1;
      current.lastErrorAt = iso;
      current.lastErrorMessage = entry.errorMessage ?? 'Request failed';
      this.recentErrors.unshift({
        endpointId: entry.endpointId,
        statusCode: entry.statusCode,
        errorCode: entry.errorCode,
        errorMessage: current.lastErrorMessage,
        occurredAt: iso,
      });
      if (this.recentErrors.length > MAX_RECENT_ERRORS) {
        this.recentErrors.length = MAX_RECENT_ERRORS;
      }
    }

    current.estimatedCredits += entry.estimatedCredits;
    current.lastCalledAt = iso;
    this.byEndpoint[entry.endpointId] = current;

    if (this.sink) {
      try {
        await this.sink.record(entry);
      } catch (error) {
        logger.warn('Failed to persist ScrapingDog api_log entry', {
          endpointId: entry.endpointId,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }

  public getSnapshot(): CreditUsageSnapshot {
    return {
      sessionStartedAt: this.sessionStartedAt,
      totalCalls: this.totalCalls,
      liveCalls: this.liveCalls,
      cachedCalls: this.cachedCalls,
      failedCalls: this.failedCalls,
      totalEstimatedCredits: this.totalEstimatedCredits,
      byEndpoint: structuredClone(this.byEndpoint),
      recentErrors: structuredClone(this.recentErrors),
    };
  }
}
