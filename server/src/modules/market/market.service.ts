import { resolveStockMeta } from '../stocks/stockCatalog.js';
import { fetchNormalizedNews } from '../news/news.service.js';
import { getGoogleFinanceSnapshot } from './googleFinance.service.js';
import { getLatestBhavcopy, getNseBlockDeals, getNseBulkDeals } from './nse.service.js';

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

const INDEX_QUERIES = [
  { id: 'NIFTY_50', name: 'NIFTY 50', query: 'NIFTY_50:INDEXNSE' },
  { id: 'SENSEX', name: 'BSE SENSEX', query: 'SENSEX:INDEXBOM' },
  { id: 'NIFTY_BANK', name: 'NIFTY BANK', query: 'NIFTY_BANK:INDEXNSE' },
  { id: 'NIFTY_IT', name: 'NIFTY IT', query: 'NIFTY_IT:INDEXNSE' },
];

function computeIstMarketStatus(): {
  isOpen: boolean;
  label: string;
  istTimestamp: string;
  note: string;
} {
  const now = new Date();
  const istMs = now.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const day = ist.getUTCDay();
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const isWeekday = day >= 1 && day <= 5;
  const isRegularOpen = isWeekday && minutes >= 9 * 60 + 15 && minutes <= 15 * 60 + 30;
  const isPreOpen = isWeekday && minutes >= 9 * 60 && minutes < 9 * 60 + 15;

  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  const dateStr = ist.toISOString().slice(0, 10);

  return {
    isOpen: isRegularOpen,
    label: isRegularOpen ? 'Market Open' : isPreOpen ? 'Pre-Open Session' : 'Market Closed',
    istTimestamp: `${dateStr} ${hh}:${mm} IST`,
    note: 'NSE regular equity hours: 09:15 – 15:30 IST (Mon–Fri)',
  };
}

export async function getMarketOverview(options: {
  forceRefresh?: boolean;
  minTurnoverLacs?: number;
} = {}) {
  const minTurnoverLacs = options.minTurnoverLacs ?? 100;

  const [indexSettled, bhavcopySettled, bulkSettled, blockSettled, newsSettled] =
    await Promise.allSettled([
      Promise.allSettled(
        INDEX_QUERIES.map(async (idx) => {
          const snap = await getGoogleFinanceSnapshot(idx.query, {
            forceRefresh: options.forceRefresh,
            cacheTtlSeconds: 300,
          });
          return {
            id: idx.id,
            name: idx.name,
            symbol: snap.symbol,
            exchange: snap.exchange,
            currentValue: snap.currentPrice,
            formattedValue: snap.formattedPrice,
            intradayChange: snap.intradayChange,
            intradayChangePct: snap.intradayChangePct,
            changeBasis: 'intraday_open' as const,
            series: snap.graph.map((pt) => ({
              time: pt.date.replace(/^.*?,\s*\d{4},\s*/, '').replace(/\s*UTC.*$/, ''),
              price: pt.price,
            })),
            retrievedAt: snap.retrievedAt,
            sourceUrl: snap.sourceUrl,
          } satisfies MarketIndexOverview;
        }),
      ),
      getLatestBhavcopy({ forceRefresh: options.forceRefresh }),
      getNseBulkDeals(options.forceRefresh),
      getNseBlockDeals(options.forceRefresh),
      fetchNormalizedNews('Indian stock market', {
        results: 8,
        forceRefresh: options.forceRefresh,
      }),
    ]);

  const indices: MarketIndexOverview[] = [];
  if (indexSettled.status === 'fulfilled') {
    for (const r of indexSettled.value) {
      if (r.status === 'fulfilled' && r.value.currentValue !== null) {
        indices.push(r.value);
      }
    }
  }

  const bhavcopy = bhavcopySettled.status === 'fulfilled' ? bhavcopySettled.value : null;
  const records = bhavcopy?.records ?? [];
  const liquid = records.filter((r) => r.turnoverLacs >= minTurnoverLacs);

  const enrichMover = (r: (typeof records)[number]) => {
    const meta = resolveStockMeta(r.symbol);
    return {
      ...r,
      companyName: meta.companyName,
      sector: meta.sector,
    };
  };

  const gainers = [...liquid]
    .sort((a, b) => b.changePct - a.changePct)
    .slice(0, 12)
    .map(enrichMover);

  const losers = [...liquid]
    .sort((a, b) => a.changePct - b.changePct)
    .slice(0, 12)
    .map(enrichMover);

  const mostActive = [...records]
    .sort((a, b) => b.turnoverLacs - a.turnoverLacs)
    .slice(0, 12)
    .map(enrichMover);

  const unusualDelivery = [...records]
    .filter((r) => r.turnoverLacs >= 250 && r.deliveryPct !== null)
    .sort((a, b) => (b.deliveryPct ?? 0) - (a.deliveryPct ?? 0))
    .slice(0, 12)
    .map(enrichMover);

  // Sector aggregation from known catalog equities present in live NSE Bhavcopy
  const sectorMap = new Map<
    string,
    {
      sumPct: number;
      count: number;
      advancing: number;
      declining: number;
      turnover: number;
      topSymbol: string;
      topPct: number;
    }
  >();

  for (const r of records) {
    const meta = resolveStockMeta(r.symbol);
    if (meta.sector === 'Unclassified') continue;

    const current = sectorMap.get(meta.sector) ?? {
      sumPct: 0,
      count: 0,
      advancing: 0,
      declining: 0,
      turnover: 0,
      topSymbol: r.symbol,
      topPct: r.changePct,
    };

    current.sumPct += r.changePct;
    current.count += 1;
    if (r.changePct > 0) current.advancing += 1;
    if (r.changePct < 0) current.declining += 1;
    current.turnover += r.turnoverLacs;
    if (Math.abs(r.changePct) > Math.abs(current.topPct)) {
      current.topSymbol = r.symbol;
      current.topPct = r.changePct;
    }
    sectorMap.set(meta.sector, current);
  }

  const sectors: SectorPerformanceItem[] = Array.from(sectorMap.entries())
    .map(([sector, agg]) => ({
      sector,
      stockCount: agg.count,
      advancing: agg.advancing,
      declining: agg.declining,
      avgChangePct: Number((agg.sumPct / agg.count).toFixed(2)),
      totalTurnoverLacs: Number(agg.turnover.toFixed(1)),
      topMoverSymbol: agg.topSymbol,
      topMoverChangePct: agg.topPct,
    }))
    .sort((a, b) => b.avgChangePct - a.avgChangePct);

  const bulkDeals = bulkSettled.status === 'fulfilled' ? bulkSettled.value.deals : [];
  const blockDeals = blockSettled.status === 'fulfilled' ? blockSettled.value.deals : [];
  const smartMoneyDeals = [...blockDeals, ...bulkDeals]
    .sort((a, b) => b.valueInr - a.valueInr)
    .slice(0, 10);

  const news = newsSettled.status === 'fulfilled' ? newsSettled.value.articles : [];

  const advancingCount = records.filter((r) => r.changePct > 0).length;
  const decliningCount = records.filter((r) => r.changePct < 0).length;
  const unchangedCount = records.length - advancingCount - decliningCount;

  // Insights derived strictly from real observed Bhavcopy + Deals data
  const insights: Array<{ title: string; detail: string; symbol?: string; badge: string }> = [];
  if (mostActive[0]) {
    insights.push({
      title: `Highest Cash Turnover: ${mostActive[0].symbol}`,
      detail: `${mostActive[0].companyName} led NSE EQ turnover at ₹${mostActive[0].turnoverLacs.toLocaleString('en-IN')} Lacs (${mostActive[0].changePct >= 0 ? '+' : ''}${mostActive[0].changePct}%).`,
      symbol: mostActive[0].symbol,
      badge: 'Liquidity',
    });
  }
  if (unusualDelivery[0]) {
    insights.push({
      title: `Elevated Delivery Concentration: ${unusualDelivery[0].symbol}`,
      detail: `${unusualDelivery[0].deliveryPct}% of traded volume went to delivery on ₹${unusualDelivery[0].turnoverLacs.toLocaleString('en-IN')} Lacs turnover.`,
      symbol: unusualDelivery[0].symbol,
      badge: 'Delivery',
    });
  }
  if (smartMoneyDeals[0]) {
    const dealCr = (smartMoneyDeals[0].valueInr / 1e7).toFixed(2);
    insights.push({
      title: `Largest Reported ${smartMoneyDeals[0].category} Deal: ${smartMoneyDeals[0].symbol}`,
      detail: `${smartMoneyDeals[0].clientName} executed a ${smartMoneyDeals[0].dealType} of ${smartMoneyDeals[0].quantity.toLocaleString('en-IN')} shares (~₹${dealCr} Cr) on ${smartMoneyDeals[0].date}.`,
      symbol: smartMoneyDeals[0].symbol,
      badge: smartMoneyDeals[0].category,
    });
  }

  return {
    marketStatus: computeIstMarketStatus(),
    bhavcopyMeta: bhavcopy
      ? {
          tradeDate: bhavcopy.tradeDate,
          totalEquities: bhavcopy.recordCount,
          advancing: advancingCount,
          declining: decliningCount,
          unchanged: unchangedCount,
          sourceUrl: bhavcopy.sourceUrl,
          retrievedAt: bhavcopy.retrievedAt,
        }
      : null,
    indices,
    movers: {
      gainers,
      losers,
      mostActive,
      unusualDelivery,
    },
    sectors,
    smartMoneyPreview: smartMoneyDeals,
    newsPreview: news,
    insights,
    warnings: [
      ...(bhavcopySettled.status === 'rejected' ? ['NSE Bhavcopy CSV could not be retrieved.'] : []),
      ...(newsSettled.status === 'rejected' ? ['Google News feed unavailable.'] : []),
    ],
  };
}
