import { env, type AppEnv } from '../config/env.js';
import type { CreditUsageSnapshot } from './scrapingdog/creditTracker.js';
import { SCRAPINGDOG_ENDPOINTS } from './scrapingdog/endpoints.js';
import type { ScrapingDogEndpointId, ScrapingDogEndpointSpec } from './scrapingdog/types.js';

export type IntegrationProvider = 'scrapingdog' | 'nse_india' | 'bse_india' | 'llm_gemini';

export type IntegrationDomain =
  | 'account'
  | 'financial_search'
  | 'social_intelligence'
  | 'company_research'
  | 'exchange_data'
  | 'corporate_disclosures'
  | 'ai_orchestration';

export type PrimaryIntegrationStatus =
  | 'integrated'
  | 'tested'
  | 'failed'
  | 'implemented'
  | 'configured'
  | 'registered'
  | 'disabled';

export interface IntegrationStatusFlags {
  registered: boolean;
  configured: boolean;
  implemented: boolean;
  tested: boolean;
  integrated: boolean;
  failed: boolean;
  disabled: boolean;
}

export interface ApiIntegrationEntry {
  id: string;
  scrapingDogEndpointId?: ScrapingDogEndpointId;
  name: string;
  provider: IntegrationProvider;
  domain: IntegrationDomain;
  transport: string;
  endpointOrTarget: string;
  credentialEnvKey: string | null;
  implemented: boolean;
  baselineTested: boolean;
  baselineFailed?: boolean;
  baselineError?: string;
  integratedInFeatures: string[];
  disabled?: boolean;
  cacheTtlSeconds: number;
  documentedCreditCost: number | null;
  requiredParams: string[];
  optionalParams: string[];
  notes: string;
  docsReference: string;
}

export interface ApiIntegrationView extends ApiIntegrationEntry {
  status: PrimaryIntegrationStatus;
  flags: IntegrationStatusFlags;
  lastError: string | null;
  lastSuccessAt: string | null;
  runtimeCalls: number;
}

function buildScrapingDogEntry(spec: ScrapingDogEndpointSpec): ApiIntegrationEntry {
  return {
    id: `scrapingdog.${spec.id}`,
    scrapingDogEndpointId: spec.id,
    name: spec.name,
    provider: 'scrapingdog',
    domain: spec.category,
    transport: `HTTPS ${spec.httpMethod} (ScrapingDog)`,
    endpointOrTarget: `${env.SCRAPINGDOG_BASE_URL.replace(/\/+$/, '')}${spec.path}`,
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: true,
    baselineTested: spec.baselineTested,
    baselineFailed: spec.baselineFailed,
    baselineError: spec.baselineError,
    integratedInFeatures: spec.integratedInFeatures,
    cacheTtlSeconds: spec.cacheTtlSeconds,
    documentedCreditCost: spec.documentedCreditCost,
    requiredParams: spec.requiredParams,
    optionalParams: spec.optionalParams,
    notes: spec.notes,
    docsReference: spec.docsReference,
  };
}

const SCRAPINGDOG_REGISTRY_ENTRIES: ApiIntegrationEntry[] = Object.values(
  SCRAPINGDOG_ENDPOINTS,
).map(buildScrapingDogEntry);

const EXCHANGE_AND_AI_ENTRIES: ApiIntegrationEntry[] = [
  {
    id: 'nse.bhavcopy',
    name: 'NSE Daily Bhavcopy (sec_bhavdata_full)',
    provider: 'nse_india',
    domain: 'exchange_data',
    transport: 'HTTPS CSV via ScrapingDog General Scraper',
    endpointOrTarget:
      'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_DDMMYYYY.csv',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: true,
    baselineTested: true,
    integratedInFeatures: ['Market Overview', 'Stock Explorer', 'Stock Screener', 'Smart Money'],
    cacheTtlSeconds: 43200,
    documentedCreditCost: 1,
    requiredParams: ['date'],
    optionalParams: ['series'],
    notes:
      'Verified live retrieval of sec_bhavdata_full_30112026.csv and 27112026.csv; normalized EQ equities with OHLC, volume, turnover, and delivery %.',
    docsReference: 'https://www.nseindia.com/',
  },
  {
    id: 'nse.bulk_deals',
    name: 'NSE Bulk Deals',
    provider: 'nse_india',
    domain: 'exchange_data',
    transport: 'HTTPS CSV via ScrapingDog General Scraper',
    endpointOrTarget: 'https://nsearchives.nseindia.com/content/equities/bulk.csv',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: true,
    baselineTested: true,
    integratedInFeatures: ['Market Overview', 'Smart Money', 'Technical Terminal (Markers)'],
    cacheTtlSeconds: 3600,
    documentedCreditCost: 1,
    requiredParams: [],
    optionalParams: ['symbol'],
    notes:
      'Verified live retrieval of NSE bulk.csv containing Date, Symbol, Client Name, Buy/Sell, Quantity Traded, and Trade Price.',
    docsReference: 'https://www.nseindia.com/',
  },
  {
    id: 'nse.block_deals',
    name: 'NSE Block Deals',
    provider: 'nse_india',
    domain: 'exchange_data',
    transport: 'HTTPS CSV via ScrapingDog General Scraper',
    endpointOrTarget: 'https://nsearchives.nseindia.com/content/equities/block.csv',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: true,
    baselineTested: true,
    integratedInFeatures: ['Market Overview', 'Smart Money', 'Technical Terminal (Markers)'],
    cacheTtlSeconds: 3600,
    documentedCreditCost: 1,
    requiredParams: [],
    optionalParams: ['symbol'],
    notes:
      'Verified live retrieval of NSE block.csv with institutional counterparty deals.',
    docsReference: 'https://www.nseindia.com/',
  },
  {
    id: 'nse.historical_ohlc',
    name: 'NSE Multi-Day Historical OHLC & Delivery',
    provider: 'nse_india',
    domain: 'exchange_data',
    transport: 'Multi-day Bhavcopy CSV Aggregation + Disk Cache',
    endpointOrTarget: 'https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_*.csv',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: true,
    baselineTested: true,
    integratedInFeatures: ['Company Research', 'Technical Terminal'],
    cacheTtlSeconds: 43200,
    documentedCreditCost: null,
    requiredParams: ['symbol', 'days'],
    optionalParams: [],
    notes:
      'Constructs multi-day daily OHLCV + delivery % candlestick bars across trading days from NSE Bhavcopy archives.',
    docsReference: 'https://www.nseindia.com/',
  },
  {
    id: 'nse.corporate_announcements',
    name: 'NSE Corporate Announcements & Actions',
    provider: 'nse_india',
    domain: 'corporate_disclosures',
    transport: 'HTTPS via ScrapingDog / NSE',
    endpointOrTarget: 'https://www.nseindia.com/companies-listing/corporate-filings-announcements',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: false,
    baselineTested: false,
    integratedInFeatures: [],
    cacheTtlSeconds: 1800,
    documentedCreditCost: null,
    requiredParams: ['symbol'],
    optionalParams: ['fromDate', 'toDate'],
    notes: 'Planned scraper for corporate actions, board meetings, pledging, and governance disclosures.',
    docsReference: 'https://www.nseindia.com/',
  },
  {
    id: 'bse.corporate_announcements',
    name: 'BSE Corporate Announcements & Disclosures',
    provider: 'bse_india',
    domain: 'corporate_disclosures',
    transport: 'HTTPS via ScrapingDog / BSE',
    endpointOrTarget: 'https://www.bseindia.com/corporates/ann.html',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: false,
    baselineTested: false,
    integratedInFeatures: [],
    cacheTtlSeconds: 1800,
    documentedCreditCost: null,
    requiredParams: ['scripCode'],
    optionalParams: ['category', 'fromDate', 'toDate'],
    notes: 'Planned integration pending BSE payload validation.',
    docsReference: 'https://www.bseindia.com/',
  },
  {
    id: 'bse.financial_results',
    name: 'BSE Financial Statements & Results',
    provider: 'bse_india',
    domain: 'corporate_disclosures',
    transport: 'HTTPS via ScrapingDog / BSE',
    endpointOrTarget: 'https://www.bseindia.com/corporates/results.aspx',
    credentialEnvKey: 'SCRAPINGDOG_API_KEY',
    implemented: false,
    baselineTested: false,
    integratedInFeatures: [],
    cacheTtlSeconds: 43200,
    documentedCreditCost: null,
    requiredParams: ['scripCode'],
    optionalParams: ['period'],
    notes: 'Planned integration; Company Financials currently relies on Google Finance quarterly/annual statements.',
    docsReference: 'https://www.bseindia.com/',
  },
  {
    id: 'llm.gemini',
    name: 'Gemini AI Research Analyst (gemini-4-hydrogen)',
    provider: 'llm_gemini',
    domain: 'ai_orchestration',
    transport: 'Server-side HTTPS REST (generativelanguage.googleapis.com)',
    endpointOrTarget: 'https://generativelanguage.googleapis.com/v1beta/models',
    credentialEnvKey: 'GEMINI_API_KEY',
    implemented: true,
    baselineTested: true,
    integratedInFeatures: ['AI Research Analyst', 'Research Reports'],
    cacheTtlSeconds: 0,
    documentedCreditCost: null,
    requiredParams: ['query'],
    optionalParams: ['symbols'],
    notes:
      'Verified HTTP 200 on gemini-4-hydrogen; synthesizes evidence-backed structured 11-section equity research reports.',
    docsReference: 'https://ai.google.dev/gemini-api/docs/models',
  },
];

export const API_INTEGRATION_REGISTRY: readonly ApiIntegrationEntry[] = Object.freeze([
  ...SCRAPINGDOG_REGISTRY_ENTRIES,
  ...EXCHANGE_AND_AI_ENTRIES,
]);

function isCredentialConfigured(credentialEnvKey: string | null, config: AppEnv): boolean {
  if (!credentialEnvKey) return true;
  const value = config[credentialEnvKey as keyof AppEnv];
  return typeof value === 'string' ? value.trim().length > 0 : Boolean(value);
}

function computeStatusView(
  entry: ApiIntegrationEntry,
  config: AppEnv,
  creditSnapshot?: CreditUsageSnapshot,
): ApiIntegrationView {
  const configured = isCredentialConfigured(entry.credentialEnvKey, config);
  const endpointStats = entry.scrapingDogEndpointId
    ? creditSnapshot?.byEndpoint[entry.scrapingDogEndpointId]
    : undefined;

  const runtimeSuccess = Boolean(endpointStats?.lastSuccessAt);
  const runtimeFailureOnly =
    Boolean(endpointStats?.lastErrorAt) &&
    (!endpointStats?.lastSuccessAt ||
      endpointStats.lastErrorAt! > endpointStats.lastSuccessAt);

  const tested = entry.baselineTested || runtimeSuccess;
  const failed = runtimeFailureOnly || Boolean(entry.baselineFailed && !runtimeSuccess);
  const integrated = entry.integratedInFeatures.length > 0 && entry.implemented;
  const disabled = Boolean(entry.disabled);

  const flags: IntegrationStatusFlags = {
    registered: true,
    configured,
    implemented: entry.implemented,
    tested,
    integrated,
    failed,
    disabled,
  };

  let status: PrimaryIntegrationStatus;
  if (disabled) {
    status = 'disabled';
  } else if (failed) {
    status = 'failed';
  } else if (integrated && tested && configured) {
    status = 'integrated';
  } else if (tested && configured) {
    status = 'tested';
  } else if (entry.implemented) {
    status = 'implemented';
  } else if (configured) {
    status = 'configured';
  } else {
    status = 'registered';
  }

  return {
    ...entry,
    status,
    flags,
    lastError: endpointStats?.lastErrorMessage ?? (entry.baselineFailed ? entry.baselineError ?? null : null),
    lastSuccessAt: endpointStats?.lastSuccessAt ?? null,
    runtimeCalls: (endpointStats?.liveCalls ?? 0) + (endpointStats?.cachedCalls ?? 0),
  };
}

export function listIntegrations(
  filters: {
    provider?: IntegrationProvider;
    domain?: IntegrationDomain;
    status?: PrimaryIntegrationStatus;
    search?: string;
  } = {},
  config: AppEnv = env,
  creditSnapshot?: CreditUsageSnapshot,
): ApiIntegrationView[] {
  const searchLower = filters.search?.trim().toLowerCase();

  return API_INTEGRATION_REGISTRY.map((entry) =>
    computeStatusView(entry, config, creditSnapshot),
  ).filter((view) => {
    if (filters.provider && view.provider !== filters.provider) return false;
    if (filters.domain && view.domain !== filters.domain) return false;
    if (filters.status && view.status !== filters.status) return false;
    if (searchLower) {
      const hay =
        `${view.id} ${view.name} ${view.endpointOrTarget} ${view.notes} ${view.integratedInFeatures.join(' ')}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });
}

export function getIntegrationById(
  id: string,
  config: AppEnv = env,
  creditSnapshot?: CreditUsageSnapshot,
): ApiIntegrationView | undefined {
  const entry = API_INTEGRATION_REGISTRY.find((item) => item.id === id);
  if (!entry) return undefined;
  return computeStatusView(entry, config, creditSnapshot);
}

export function getRegistrySummary(
  config: AppEnv = env,
  creditSnapshot?: CreditUsageSnapshot,
) {
  const entries = listIntegrations({}, config, creditSnapshot);
  const byProvider: Record<string, number> = {};
  const byDomain: Record<string, number> = {};
  const byStatus: Record<string, number> = {};

  for (const item of entries) {
    byProvider[item.provider] = (byProvider[item.provider] ?? 0) + 1;
    byDomain[item.domain] = (byDomain[item.domain] ?? 0) + 1;
    byStatus[item.status] = (byStatus[item.status] ?? 0) + 1;
  }

  return {
    totalIntegrations: entries.length,
    configuredCount: entries.filter((item) => item.flags.configured).length,
    implementedCount: entries.filter((item) => item.flags.implemented).length,
    testedCount: entries.filter((item) => item.flags.tested).length,
    integratedCount: entries.filter((item) => item.flags.integrated).length,
    failedCount: entries.filter((item) => item.flags.failed).length,
    byProvider,
    byDomain,
    byStatus,
  };
}
