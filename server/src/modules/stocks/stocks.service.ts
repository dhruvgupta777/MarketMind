import { getGoogleFinanceSnapshot } from '../market/googleFinance.service.js';
import {
  getLatestBhavcopy,
  getNseBlockDeals,
  getNseBulkDeals,
} from '../market/nse.service.js';
import { fetchNormalizedNews } from '../news/news.service.js';
import { getTechnicalAnalysis } from '../technical/technical.service.js';
import { resolveStockMeta } from './stockCatalog.js';

export interface StockScreenerFilters {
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
}

export async function listStocks(filters: StockScreenerFilters = {}) {
  const bhavcopy = await getLatestBhavcopy();
  const query = filters.q?.trim().toLowerCase() ?? '';

  let items = bhavcopy.records.map((rec) => {
    const meta = resolveStockMeta(rec.symbol);
    return {
      ...rec,
      companyName: meta.companyName,
      sector: meta.sector,
      industry: meta.industry,
      exchange: 'NSE' as const,
    };
  });

  if (query) {
    items = items.filter(
      (item) =>
        item.symbol.toLowerCase().includes(query) ||
        item.companyName.toLowerCase().includes(query) ||
        item.sector.toLowerCase().includes(query),
    );
  }

  if (filters.sector && filters.sector !== 'ALL') {
    items = items.filter((item) => item.sector === filters.sector);
  }
  if (filters.minPrice !== undefined) {
    items = items.filter((item) => item.close >= filters.minPrice!);
  }
  if (filters.maxPrice !== undefined) {
    items = items.filter((item) => item.close <= filters.maxPrice!);
  }
  if (filters.minChange !== undefined) {
    items = items.filter((item) => item.changePct >= filters.minChange!);
  }
  if (filters.maxChange !== undefined) {
    items = items.filter((item) => item.changePct <= filters.maxChange!);
  }
  if (filters.minDelivery !== undefined) {
    items = items.filter(
      (item) => item.deliveryPct !== null && item.deliveryPct >= filters.minDelivery!,
    );
  }
  if (filters.minTurnover !== undefined) {
    items = items.filter((item) => item.turnoverLacs >= filters.minTurnover!);
  }

  const sortField = filters.sort ?? 'turnover';
  const dir = filters.order === 'asc' ? 1 : -1;

  items.sort((a, b) => {
    if (query) {
      // Exact symbol prefix matches first during autocomplete search
      const aExact = a.symbol.toLowerCase() === query ? 2 : a.symbol.toLowerCase().startsWith(query) ? 1 : 0;
      const bExact = b.symbol.toLowerCase() === query ? 2 : b.symbol.toLowerCase().startsWith(query) ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
    }
    switch (sortField) {
      case 'symbol':
        return a.symbol.localeCompare(b.symbol) * dir;
      case 'changePct':
        return (a.changePct - b.changePct) * dir;
      case 'deliveryPct':
        return ((a.deliveryPct ?? -1) - (b.deliveryPct ?? -1)) * dir;
      case 'close':
        return (a.close - b.close) * dir;
      case 'turnover':
      default:
        return (a.turnoverLacs - b.turnoverLacs) * dir;
    }
  });

  const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
  const sectors = Array.from(
    new Set(
      bhavcopy.records
        .map((r) => resolveStockMeta(r.symbol).sector)
        .filter((s) => s !== 'Unclassified'),
    ),
  ).sort();

  return {
    tradeDate: bhavcopy.tradeDate,
    totalUniverse: bhavcopy.recordCount,
    matchedCount: items.length,
    sectors,
    items: items.slice(0, limit),
    meta: {
      sourceUrl: bhavcopy.sourceUrl,
      retrievedAt: bhavcopy.retrievedAt,
    },
  };
}

export async function getCompanyResearchDossier(
  rawSymbol: string,
  options: { includeTechnical?: boolean } = {},
) {
  const symbol = rawSymbol.trim().toUpperCase();
  const meta = resolveStockMeta(symbol);
  const newsQuery = `${meta.companyName !== symbol ? meta.companyName : symbol} stock`;

  const [bhavcopySettled, gfSettled, bulkSettled, blockSettled, techSettled, newsSettled] =
    await Promise.allSettled([
      getLatestBhavcopy(),
      getGoogleFinanceSnapshot(`${symbol}:NSE`),
      getNseBulkDeals(),
      getNseBlockDeals(),
      options.includeTechnical === false
        ? Promise.resolve(null)
        : getTechnicalAnalysis(symbol, '1M'),
      fetchNormalizedNews(newsQuery, { results: 8 }),
    ]);

  const bhavRecord =
    bhavcopySettled.status === 'fulfilled'
      ? bhavcopySettled.value.records.find((r) => r.symbol === symbol) ?? null
      : null;

  const gf = gfSettled.status === 'fulfilled' ? gfSettled.value : null;
  const companyTitle =
    gf?.title && gf.title !== `${symbol}:NSE`
      ? gf.title
      : meta.companyName !== symbol
        ? meta.companyName
        : symbol;

  const news = newsSettled.status === 'fulfilled' ? newsSettled.value : null;

  const bulkDeals =
    bulkSettled.status === 'fulfilled'
      ? bulkSettled.value.deals.filter((d) => d.symbol === symbol)
      : [];
  const blockDeals =
    blockSettled.status === 'fulfilled'
      ? blockSettled.value.deals.filter((d) => d.symbol === symbol)
      : [];

  const technical = techSettled.status === 'fulfilled' ? techSettled.value : null;

  const currentPrice = gf?.currentPrice ?? bhavRecord?.close ?? null;
  const prevClose = bhavRecord?.prevClose ?? null;
  const change =
    currentPrice !== null && prevClose !== null
      ? Number((currentPrice - prevClose).toFixed(2))
      : gf?.intradayChange ?? bhavRecord?.change ?? null;
  const changePct =
    change !== null && prevClose !== null && prevClose > 0
      ? Number(((change / prevClose) * 100).toFixed(2))
      : gf?.intradayChangePct ?? bhavRecord?.changePct ?? null;

  // Risk signals computed strictly from observed numbers & news
  const riskFlags: Array<{ severity: 'High' | 'Medium' | 'Low'; title: string; evidence: string; source: string }> = [];

  const latestQuarter = gf?.financials.quarterly[0];
  if (latestQuarter?.netIncome?.changePct !== null && latestQuarter?.netIncome?.changePct !== undefined) {
    if (latestQuarter.netIncome.changePct < 0) {
      riskFlags.push({
        severity: latestQuarter.netIncome.changePct < -15 ? 'High' : 'Medium',
        title: `Quarterly Net Profit Contraction (${latestQuarter.periodLabel})`,
        evidence: `Net income moved ${latestQuarter.netIncome.changePct}% YoY.`,
        source: 'Google Finance Quarterly Financials',
      });
    }
  }

  if (bhavRecord && bhavRecord.deliveryPct !== null && bhavRecord.deliveryPct < 25 && bhavRecord.turnoverLacs > 500) {
    riskFlags.push({
      severity: 'Medium',
      title: 'Low Delivery Ratio on Heavy Turnover',
      evidence: `Delivery % was ${bhavRecord.deliveryPct}% on ₹${bhavRecord.turnoverLacs.toLocaleString('en-IN')} Lacs turnover (${bhavRecord.tradeDate}), suggesting high intraday/speculative churn.`,
      source: 'NSE Daily Bhavcopy',
    });
  }

  const negNews = (news?.articles ?? []).filter((a) => a.sentiment === 'Negative');
  if (negNews.length > 0) {
    riskFlags.push({
      severity: negNews.length >= 2 ? 'Medium' : 'Low',
      title: `${negNews.length} Negative News Headline${negNews.length > 1 ? 's' : ''} Detected`,
      evidence: negNews[0]!.title,
      source: `${negNews[0]!.source} (${negNews[0]!.publishedLabel})`,
    });
  }

  return {
    symbol,
    companyName: companyTitle,
    exchange: 'NSE',
    series: bhavRecord?.series ?? 'EQ',
    sector: meta.sector,
    industry: meta.industry,
    quote: {
      currentPrice,
      prevClose,
      open: bhavRecord?.open ?? gf?.intradayOpenPrice ?? null,
      high: bhavRecord?.high ?? null,
      low: bhavRecord?.low ?? null,
      close: bhavRecord?.close ?? null,
      avgPrice: bhavRecord?.avgPrice ?? null,
      change,
      changePct,
      volume: bhavRecord?.volume ?? null,
      turnoverLacs: bhavRecord?.turnoverLacs ?? null,
      noOfTrades: bhavRecord?.noOfTrades ?? null,
      deliveryQty: bhavRecord?.deliveryQty ?? null,
      deliveryPct: bhavRecord?.deliveryPct ?? null,
      tradeDate: bhavRecord?.tradeDate ?? null,
      marketCap: null as number | null,
      marketCapNote: 'Market capitalization requires share-count / valuation feed (not provided in Bhavcopy or Google Finance JSON).',
      lastUpdated:
        gf?.retrievedAt ??
        (bhavcopySettled.status === 'fulfilled'
          ? bhavcopySettled.value.retrievedAt
          : new Date().toISOString()),
    },
    intradaySeries: gf?.graph ?? [],
    financials: gf?.financials ?? { quarterly: [], annually: [] },
    technical,
    smartMoney: {
      bulkDeals,
      blockDeals,
    },
    news: news?.articles ?? [],
    riskFlags,
    sources: {
      nseBhavcopy: bhavcopySettled.status === 'fulfilled' ? bhavcopySettled.value.sourceUrl : null,
      googleFinance: gf?.sourceUrl ?? null,
      googleNews: news?.sourceUrl ?? null,
    },
  };
}
