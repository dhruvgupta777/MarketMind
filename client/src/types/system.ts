export type PrimaryIntegrationStatus =
  | 'integrated'
  | 'tested'
  | 'failed'
  | 'implemented'
  | 'configured'
  | 'registered'
  | 'disabled';

export type IntegrationProvider = 'scrapingdog' | 'nse_india' | 'bse_india' | 'llm_gemini';

export type IntegrationDomain =
  | 'account'
  | 'financial_search'
  | 'social_intelligence'
  | 'company_research'
  | 'exchange_data'
  | 'corporate_disclosures'
  | 'ai_orchestration';

export interface IntegrationStatusFlags {
  registered: boolean;
  configured: boolean;
  implemented: boolean;
  tested: boolean;
  integrated: boolean;
  failed: boolean;
  disabled: boolean;
}

export interface CredentialReadinessItem {
  key: string;
  label: string;
  configured: boolean;
  requiredNow: boolean;
  targetPhase: string;
  purpose: string;
}

export interface DatabaseStatus {
  configured: boolean;
  connected: boolean;
  state: 'disconnected' | 'connected' | 'connecting' | 'disconnecting' | 'unconfigured';
  host?: string;
  databaseName?: string;
  lastError?: string;
}

export interface SanitizedErrorRecord {
  endpointId: string;
  statusCode: number | null;
  errorCode: string | null;
  errorMessage: string;
  occurredAt: string;
}

export interface ScrapingDogUsageSnapshot {
  configured: boolean;
  baseUrl: string;
  credits: {
    sessionStartedAt: string;
    totalCalls: number;
    liveCalls: number;
    cachedCalls: number;
    failedCalls: number;
    totalEstimatedCredits: number;
    recentErrors: SanitizedErrorRecord[];
  };
  cache: {
    entries: number;
    maxEntries: number;
    hits: number;
    misses: number;
    evictions: number;
    hitRate: number;
  };
  rateLimiter: {
    requestsPerSecond: number;
    maxConcurrent: number;
    activeCount: number;
    queuedCount: number;
    totalExecuted: number;
    totalThrottled: number;
  };
}

export interface RegistrySummary {
  totalIntegrations: number;
  configuredCount: number;
  implementedCount: number;
  testedCount: number;
  integratedCount: number;
  failedCount: number;
  byProvider: Record<string, number>;
  byDomain: Record<string, number>;
  byStatus: Record<string, number>;
}

export interface SystemHealthResponse {
  ok: boolean;
  fullyReady: boolean;
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  uptimeSeconds: number;
  diagnostics: {
    backend: string;
    mongodb: string;
    redis: string;
    scrapingdog: string;
    gemini: string;
  };
  database: DatabaseStatus;
  redis: {
    configured: boolean;
    connected: boolean;
    statusMessage: string;
  };
  gemini: {
    configured: boolean;
    model: string;
    statusMessage: string;
  };
  credentials: CredentialReadinessItem[];
  integrations: {
    summary: RegistrySummary;
    scrapingdog: ScrapingDogUsageSnapshot;
  };
}

export interface ApiIntegrationView {
  id: string;
  name: string;
  provider: IntegrationProvider;
  domain: IntegrationDomain;
  transport: string;
  endpointOrTarget: string;
  status: PrimaryIntegrationStatus;
  flags: IntegrationStatusFlags;
  integratedInFeatures: string[];
  lastError: string | null;
  lastSuccessAt: string | null;
  runtimeCalls: number;
  credentialEnvKey: string | null;
  cacheTtlSeconds: number;
  documentedCreditCost: number | null;
  requiredParams: string[];
  optionalParams: string[];
  notes: string;
  docsReference: string;
}

export interface RegistryResponse {
  ok: boolean;
  summary: RegistrySummary;
  count: number;
  items: ApiIntegrationView[];
}
