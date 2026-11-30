export interface MarketIndexOverview {
  id: string;
  name: string;
  symbol: string;
  exchange: string;
  currentValue: number | null;
  formattedValue: string;
  intradayChange: number | null;
  intradayChangePct: number | null;
  changeBasis: 'intraday_open';
  series: Array<{ time: string; price: number }>;
  retrievedAt: string;
  sourceUrl: string;
}

export interface StockEquityQuote {
  symbol: string;
  series: string;
  companyName: string;
  sector: string;
  industry?: string;
  exchange?: string;
  tradeDate: string;
  tradeTimestamp: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  lastPrice: number;
  close: number;
  avgPrice: number;
  volume: number;
  turnoverLacs: number;
  noOfTrades: number;
  deliveryQty: number | null;
  deliveryPct: number | null;
  change: number;
  changePct: number;
}

export interface SectorPerformanceItem {
  sector: string;
  stockCount: number;
  advancing: number;
  declining: number;
  avgChangePct: number;
  totalTurnoverLacs: number;
  topMoverSymbol: string;
  topMoverChangePct: number;
}

export interface NseDealRecord {
  date: string;
  timestamp: number;
  symbol: string;
  securityName: string;
  clientName: string;
  dealType: 'BUY' | 'SELL';
  quantity: number;
  price: number;
  valueInr: number;
  remarks: string;
  category: 'BULK' | 'BLOCK';
  sourceUrl: string;
}

export interface NormalizedNewsArticle {
  id: string;
  title: string;
  snippet: string;
  source: string;
  publishedLabel: string;
  url: string;
  category: 'Company' | 'Market' | 'Earnings' | 'Policy & Macro';
  sentiment: 'Positive' | 'Negative' | 'Neutral';
  sentimentSignals: string[];
  relatedQuery: string;
}

export interface MarketOverviewData {
  marketStatus: {
    isOpen: boolean;
    label: string;
    istTimestamp: string;
    note: string;
  };
  bhavcopyMeta: {
    tradeDate: string;
    totalEquities: number;
    advancing: number;
    declining: number;
    unchanged: number;
    sourceUrl: string;
    retrievedAt: string;
  } | null;
  indices: MarketIndexOverview[];
  movers: {
    gainers: StockEquityQuote[];
    losers: StockEquityQuote[];
    mostActive: StockEquityQuote[];
    unusualDelivery: StockEquityQuote[];
  };
  sectors: SectorPerformanceItem[];
  smartMoneyPreview: NseDealRecord[];
  newsPreview: NormalizedNewsArticle[];
  insights: Array<{ title: string; detail: string; symbol?: string; badge: string }>;
  warnings: string[];
}

export interface StockListData {
  tradeDate: string;
  totalUniverse: number;
  matchedCount: number;
  sectors: string[];
  items: StockEquityQuote[];
  meta: {
    sourceUrl: string;
    retrievedAt: string;
  };
}

export interface StockComparisonData {
  symbols: string[];
  items: CompanyDossierData[];
  failures: Array<{ symbol: string; message: string }>;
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

export interface OhlcBar {
  timestamp: number;
  dateLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  deliveryPct?: number | null;
}

export interface SupportResistanceLevel {
  price: number;
  type: 'Support' | 'Resistance';
  touches: number;
}

export interface ChartEventMarker {
  id: string;
  timestamp: number;
  dateLabel: string;
  price: number | null;
  type: 'BULK_DEAL' | 'BLOCK_DEAL' | 'NEWS';
  title: string;
  detail: string;
  url?: string;
}

export interface TechnicalAnalysisData {
  symbol: string;
  companyName: string;
  timeframe: '1D' | '1M' | '3M';
  barCount: number;
  bars: OhlcBar[];
  latestIndicators: {
    close: number | null;
    sma10: number | null;
    sma20: number | null;
    ema12: number | null;
    ema26: number | null;
    rsi14: number | null;
    macd: number | null;
    macdSignal: number | null;
    bollingerUpper: number | null;
    bollingerLower: number | null;
    trendSignal: string;
    rsiSignal: string;
  };
  supportResistance: SupportResistanceLevel[];
  markers: ChartEventMarker[];
  meta: {
    source: string;
    sourceUrl: string;
    retrievedAt: string;
  };
}

export interface CompanyDossierData {
  symbol: string;
  companyName: string;
  exchange: string;
  series: string;
  sector: string;
  industry: string;
  quote: {
    currentPrice: number | null;
    prevClose: number | null;
    open: number | null;
    high: number | null;
    low: number | null;
    close: number | null;
    avgPrice: number | null;
    change: number | null;
    changePct: number | null;
    volume: number | null;
    turnoverLacs: number | null;
    noOfTrades: number | null;
    deliveryQty: number | null;
    deliveryPct: number | null;
    tradeDate: string | null;
    marketCap: number | null;
    marketCapNote: string;
    lastUpdated: string;
  };
  intradaySeries: Array<{ date: string; timestamp: number; price: number; volume: number }>;
  financials: {
    quarterly: NormalizedFinancialPeriod[];
    annually: NormalizedFinancialPeriod[];
  };
  technical: TechnicalAnalysisData | null;
  smartMoney: {
    bulkDeals: NseDealRecord[];
    blockDeals: NseDealRecord[];
  };
  news: NormalizedNewsArticle[];
  riskFlags: Array<{
    severity: 'High' | 'Medium' | 'Low';
    title: string;
    evidence: string;
    source: string;
  }>;
  sources: {
    nseBhavcopy: string | null;
    googleFinance: string | null;
    googleNews: string | null;
  };
}

export interface SmartMoneyData {
  summary: {
    bulkDealsCount: number;
    blockDealsCount: number;
    totalBuyValueInr: number;
    totalSellValueInr: number;
    highDeliveryCount: number;
    tradeDate: string | null;
    methodologyNote: string;
  };
  bulkDeals: NseDealRecord[];
  blockDeals: NseDealRecord[];
  deliveryIntelligence: StockEquityQuote[];
  unusualActivity: Array<{
    symbol: string;
    companyName: string;
    sector: string;
    close: number;
    changePct: number;
    volume: number;
    turnoverLacs: number;
    deliveryQty: number | null;
    deliveryPct: number | null;
    patternLabel: string;
    evidence: string;
  }>;
  sources: {
    bulkDealsUrl: string | null;
    blockDealsUrl: string | null;
    bhavcopyUrl: string | null;
  };
}

export interface SocialIntelligenceData {
  query: string;
  youtubeVideos: Array<{
    videoId: string;
    title: string;
    channelName: string;
    channelLink: string;
    views: number | null;
    viewsLabel: string;
    publishedTime: string;
    duration: string;
    thumbnail: string;
    url: string;
    kind: 'video' | 'short';
  }>;
  xDiscussions: Array<{
    title: string;
    url: string;
    snippet: string;
    displayedLink: string;
  }>;
  methodologyNote: string;
  retrievedAt: string;
  sources: {
    youtubeUrl: string | null;
    xSearchUrl: string | null;
  };
}

export interface ScreenerCompanyData {
  symbol: string;
  companyName: string;
  website: string | null;
  bseCode: string | null;
  summary: {
    marketCapCr: number | null;
    currentPrice: number | null;
    high52Week: number | null;
    low52Week: number | null;
    stockPE: number | null;
    bookValue: number | null;
    dividendYieldPct: number | null;
    rocePct: number | null;
    roePct: number | null;
    faceValue: number | null;
  };
  about: string | null;
  keyPoints: string[];
  pros: string[];
  cons: string[];
  peerComparison: {
    companyCount: number | null;
    companies: string[];
    median: Record<string, string> | null;
  };
  sections: Record<
    'quarterlyResults' | 'profitLoss' | 'balanceSheet' | 'cashFlow' | 'ratios',
    string[]
  >;
  sourceUrl: string;
  retrievedAt: string;
  cached: boolean;
}

export interface ResearchReportRecord {
  id: string;
  query: string;
  resolvedSymbols: string[];
  modelUsed: string;
  createdAt: string;
  verifiedFacts: string[];
  calculatedIndicators: string[];
  aiHypotheses: string[];
  sections: {
    executiveSummary: string;
    companyFundamentals: string;
    technicalAnalysis: string;
    institutionalActivity: string;
    newsIntelligence: string;
    socialSentiment: string;
    businessDevelopments: string;
    riskAssessment: string;
    bullishArguments: string[];
    bearishArguments: string[];
    sourcesAndReferences: Array<{ label: string; url: string; timestamp: string }>;
  };
  evidenceTimestamps: {
    bhavcopyTradeDate: string | null;
    retrievedAt: string;
  };
}
