import type {
  CompanyDossierData,
  MarketOverviewData,
  NormalizedNewsArticle,
  ResearchReportRecord,
  ScreenerCompanyData,
  StockComparisonData,
  SmartMoneyData,
  SocialIntelligenceData,
  StockListData,
  TechnicalAnalysisData,
} from '@/types/market';
import { apiClient } from './api';

export async function fetchMarketOverview(options?: {
  refresh?: boolean;
  minTurnover?: number;
}): Promise<MarketOverviewData> {
  const response = await apiClient.get<{ ok: boolean; data: MarketOverviewData }>('/market', {
    params: {
      refresh: options?.refresh ? 'true' : undefined,
      minTurnover: options?.minTurnover,
    },
  });
  return response.data.data;
}

export async function fetchStocksList(params: {
  q?: string;
  sector?: string;
  minPrice?: number;
  maxPrice?: number;
  minChange?: number;
  maxChange?: number;
  minDelivery?: number;
  minTurnover?: number;
  sort?: 'turnover' | 'changePct' | 'deliveryPct' | 'close' | 'symbol';
  order?: 'asc' | 'desc';
  limit?: number;
}): Promise<StockListData> {
  const response = await apiClient.get<{ ok: boolean; data: StockListData }>('/stocks', { params });
  return response.data.data;
}

export async function fetchStockComparison(symbols: string[]): Promise<StockComparisonData> {
  const response = await apiClient.get<{ ok: boolean; data: StockComparisonData }>(
    '/stocks/compare',
    {
      params: { symbols: symbols.join(',') },
      timeout: 90000,
    },
  );
  return response.data.data;
}

export async function fetchCompanyDossier(symbol: string): Promise<CompanyDossierData> {
  const response = await apiClient.get<{ ok: boolean; data: CompanyDossierData }>(
    `/stocks/${encodeURIComponent(symbol.toUpperCase())}`,
  );
  return response.data.data;
}

export async function fetchTechnicalAnalysis(
  symbol: string,
  timeframe: '1D' | '1M' | '3M' = '1M',
): Promise<TechnicalAnalysisData> {
  const response = await apiClient.get<{ ok: boolean; data: TechnicalAnalysisData }>(
    `/technical/${encodeURIComponent(symbol.toUpperCase())}`,
    {
      params: { timeframe },
      timeout: 45000,
    },
  );
  return response.data.data;
}

export async function fetchSmartMoney(params?: {
  symbol?: string;
  dealType?: 'BUY' | 'SELL' | 'ALL';
  minDelivery?: number;
  minTurnover?: number;
  refresh?: boolean;
}): Promise<SmartMoneyData> {
  const response = await apiClient.get<{ ok: boolean; data: SmartMoneyData }>('/smart-money', {
    params: {
      symbol: params?.symbol || undefined,
      dealType: params?.dealType,
      minDelivery: params?.minDelivery,
      minTurnover: params?.minTurnover,
      refresh: params?.refresh ? 'true' : undefined,
    },
  });
  return response.data.data;
}

export async function fetchNewsFeed(params?: {
  q?: string;
  symbol?: string;
  category?: string;
  sentiment?: string;
  results?: number;
  refresh?: boolean;
}): Promise<{
  query: string;
  totalFetched: number;
  articles: NormalizedNewsArticle[];
  sourceUrl: string;
  retrievedAt: string;
  cached: boolean;
}> {
  const response = await apiClient.get('/news', {
    params: {
      q: params?.q || undefined,
      symbol: params?.symbol || undefined,
      category: params?.category,
      sentiment: params?.sentiment,
      results: params?.results,
      refresh: params?.refresh ? 'true' : undefined,
    },
  });
  return response.data.data;
}

export async function fetchSocialSentiment(params?: {
  q?: string;
  symbol?: string;
  refresh?: boolean;
}): Promise<SocialIntelligenceData> {
  const response = await apiClient.get<{ ok: boolean; data: SocialIntelligenceData }>(
    '/sentiment',
    {
      params: {
        q: params?.q || undefined,
        symbol: params?.symbol || undefined,
        refresh: params?.refresh ? 'true' : undefined,
      },
    },
  );
  return response.data.data;
}

export async function fetchYouTubeTranscript(videoId: string): Promise<{
  videoId: string;
  segmentCount: number;
  segments: Array<{ text?: string; start?: number; duration?: number }>;
  extractedClaimSnippets: string[];
  sourceUrl: string;
  retrievedAt: string;
}> {
  const response = await apiClient.get('/sentiment/transcript', {
    params: { v: videoId },
  });
  return response.data.data;
}

export async function fetchScreenerCompany(
  symbol: string,
  refresh = false,
): Promise<ScreenerCompanyData> {
  const response = await apiClient.get<{ ok: boolean; data: ScreenerCompanyData }>(
    `/screener/company/${encodeURIComponent(symbol.toUpperCase())}`,
    {
      params: { refresh: refresh ? 'true' : undefined },
      timeout: 60000,
    },
  );
  return response.data.data;
}

export async function runAiResearch(query: string): Promise<ResearchReportRecord> {
  const response = await apiClient.post<{ ok: boolean; data: ResearchReportRecord }>(
    '/research',
    { query },
    { timeout: 90000 },
  );
  return response.data.data;
}

export async function fetchResearchReports(): Promise<ResearchReportRecord[]> {
  const response = await apiClient.get<{ ok: boolean; items: ResearchReportRecord[] }>(
    '/research/reports',
  );
  return response.data.items;
}
