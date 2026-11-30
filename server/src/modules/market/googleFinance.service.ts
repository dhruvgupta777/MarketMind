import { getScrapingDogClient } from '../../integrations/scrapingdog/index.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';

export interface IntradayTickPoint {
  date: string;
  timestamp: number;
  price: number;
  volume: number;
}

export interface NormalizedFinancialMetric {
  value: number | null;
  lastYearValue: number | null;
  changePct: number | null;
  movement: string | null;
}

export interface NormalizedFinancialPeriod {
  year: number;
  quarter?: number;
  periodLabel: string;
  currency: string;
  revenue: NormalizedFinancialMetric | null;
  operatingExpense: NormalizedFinancialMetric | null;
  netIncome: NormalizedFinancialMetric | null;
  netProfitMargin: NormalizedFinancialMetric | null;
  eps: NormalizedFinancialMetric | null;
  ebitda: NormalizedFinancialMetric | null;
  freeCashFlow: NormalizedFinancialMetric | null;
  totalAssets: NormalizedFinancialMetric | null;
  totalLiabilities: NormalizedFinancialMetric | null;
  totalEquity: NormalizedFinancialMetric | null;
  cashAndShortTermInvestments: NormalizedFinancialMetric | null;
}

export interface GoogleFinanceNormalizedSnapshot {
  query: string;
  symbol: string;
  exchange: string;
  title: string;
  currency: string;
  currentPrice: number | null;
  formattedPrice: string;
  intradayOpenPrice: number | null;
  intradayChange: number | null;
  intradayChangePct: number | null;
  graph: IntradayTickPoint[];
  financials: {
    quarterly: NormalizedFinancialPeriod[];
    annually: NormalizedFinancialPeriod[];
  };
  sourceUrl: string;
  retrievedAt: string;
  cached: boolean;
}

interface RawGoogleFinancePayload {
  summary?: {
    title?: string;
    stock?: string;
    exchange?: string;
    price?: string;
    extracted_price?: number;
  };
  graph?: Array<{
    price?: number;
    currency?: string;
    date?: string;
    volume?: number;
  }>;
  financials?: {
    quarterly?: Array<Record<string, unknown>>;
    annually?: Array<Record<string, unknown>>;
  };
}

/**
 * Parses numeric value from formatted display string first because ScrapingDog's
 * `extracted_price` truncates the leading digit on 5-digit Indian index values (e.g., 26,150.55 -> 6150.55).
 */
export function parseDisplayPrice(formattedPrice?: string, fallbackExtracted?: number): number | null {
  if (formattedPrice) {
    const cleaned = formattedPrice.replace(/[^\d.-]/g, '');
    if (cleaned.length > 0) {
      const parsed = Number(cleaned);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  if (typeof fallbackExtracted === 'number' && Number.isFinite(fallbackExtracted)) {
    return fallbackExtracted;
  }
  return null;
}

function normalizeMetricField(raw: unknown): NormalizedFinancialMetric | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const value = typeof obj.value === 'number' && Number.isFinite(obj.value) ? obj.value : null;
  const lastYearValue =
    typeof obj.last_year_value === 'number' && Number.isFinite(obj.last_year_value)
      ? obj.last_year_value
      : null;

  let changePct: number | null = null;
  let movement: string | null = null;
  if (obj.price_change && typeof obj.price_change === 'object') {
    const pc = obj.price_change as Record<string, unknown>;
    if (typeof pc.percentage === 'number' && Number.isFinite(pc.percentage)) {
      changePct = pc.percentage;
    }
    if (typeof pc.movement === 'string') {
      movement = pc.movement;
    }
  }

  return { value, lastYearValue, changePct, movement };
}

function normalizeFinancialRow(row: Record<string, unknown>): NormalizedFinancialPeriod {
  const year = Number(row.year ?? 0);
  const quarter = row.quarter !== undefined ? Number(row.quarter) : undefined;
  const currency = typeof row.currency === 'string' ? row.currency : 'INR';
  const periodLabel = quarter !== undefined ? `Q${quarter} FY${String(year).slice(-2)}` : `FY ${year}`;

  return {
    year,
    ...(quarter !== undefined ? { quarter } : {}),
    periodLabel,
    currency,
    revenue: normalizeMetricField(row.revenue),
    operatingExpense: normalizeMetricField(row.operating_expense),
    netIncome: normalizeMetricField(row.net_income),
    netProfitMargin: normalizeMetricField(row.net_profit_margin),
    eps: normalizeMetricField(row.earnings_per_share),
    ebitda: normalizeMetricField(row.EBITDA ?? row.ebitda),
    freeCashFlow: normalizeMetricField(row.free_cash_flow),
    totalAssets: normalizeMetricField(row.total_assets),
    totalLiabilities: normalizeMetricField(row.total_liabilities),
    totalEquity: normalizeMetricField(row.total_equity),
    cashAndShortTermInvestments: normalizeMetricField(row.cash_and_short_term_investments),
  };
}

export async function getGoogleFinanceSnapshot(
  query: string,
  options: { forceRefresh?: boolean; cacheTtlSeconds?: number } = {},
): Promise<GoogleFinanceNormalizedSnapshot> {
  const normalizedQuery = query.trim();
  const cacheTtl = options.cacheTtlSeconds ?? 300;

  if (!options.forceRefresh) {
    const diskHit = await readDiskCache<GoogleFinanceNormalizedSnapshot>(
      'google_finance',
      normalizedQuery,
    );
    if (diskHit) {
      return { ...diskHit, cached: true };
    }
  }

  const res = await getScrapingDogClient().getGoogleFinance<RawGoogleFinancePayload>(
    { query: normalizedQuery },
    { bypassCache: options.forceRefresh, cacheTtlSeconds: cacheTtl },
  );

  const summary = res.data?.summary ?? {};
  const graphRaw = Array.isArray(res.data?.graph) ? res.data.graph : [];

  const graph: IntradayTickPoint[] = graphRaw
    .map((pt) => {
      const price = typeof pt.price === 'number' && Number.isFinite(pt.price) ? pt.price : null;
      if (price === null || !pt.date) return null;
      const parsedMs = Date.parse(pt.date);
      return {
        date: pt.date,
        timestamp: Number.isFinite(parsedMs) ? parsedMs : Date.now(),
        price,
        volume: typeof pt.volume === 'number' && Number.isFinite(pt.volume) ? pt.volume : 0,
      };
    })
    .filter((pt): pt is IntradayTickPoint => pt !== null);

  const currentPrice =
    parseDisplayPrice(summary.price, summary.extracted_price) ??
    (graph.length > 0 ? graph[graph.length - 1]!.price : null);

  const intradayOpenPrice = graph.length > 0 ? graph[0]!.price : null;
  const intradayChange =
    currentPrice !== null && intradayOpenPrice !== null
      ? Number((currentPrice - intradayOpenPrice).toFixed(2))
      : null;
  const intradayChangePct =
    intradayChange !== null && intradayOpenPrice !== null && intradayOpenPrice > 0
      ? Number(((intradayChange / intradayOpenPrice) * 100).toFixed(2))
      : null;

  const quarterly = Array.isArray(res.data?.financials?.quarterly)
    ? res.data.financials.quarterly.map(normalizeFinancialRow)
    : [];
  const annually = Array.isArray(res.data?.financials?.annually)
    ? res.data.financials.annually.map(normalizeFinancialRow)
    : [];

  const snapshot: GoogleFinanceNormalizedSnapshot = {
    query: normalizedQuery,
    symbol: summary.stock ?? normalizedQuery.split(':')[0] ?? normalizedQuery,
    exchange: summary.exchange ?? normalizedQuery.split(':')[1] ?? 'NSE',
    title: summary.title ?? normalizedQuery,
    currency: graphRaw[0]?.currency ?? 'INR',
    currentPrice,
    formattedPrice:
      summary.price ?? (currentPrice !== null ? currentPrice.toLocaleString('en-IN') : '—'),
    intradayOpenPrice,
    intradayChange,
    intradayChangePct,
    graph,
    financials: {
      quarterly,
      annually,
    },
    sourceUrl: res.sourceUrl,
    retrievedAt: res.retrievedAt,
    cached: res.cached,
  };

  await writeDiskCache('google_finance', normalizedQuery, snapshot, cacheTtl);
  return snapshot;
}
