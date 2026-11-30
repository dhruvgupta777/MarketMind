import { getGoogleFinanceSnapshot } from '../market/googleFinance.service.js';
import {
  getHistoricalBhavcopyForSymbol,
  getNseBlockDeals,
  getNseBulkDeals,
} from '../market/nse.service.js';
import { fetchNormalizedNews } from '../news/news.service.js';
import { resolveStockMeta } from '../stocks/stockCatalog.js';
import {
  computeBollingerBands,
  computeEma,
  computeMacd,
  computeRsi,
  computeSma,
  computeSupportResistance,
  type OhlcBar,
} from './indicators.js';

export type TechnicalTimeframe = '1D' | '1M' | '3M';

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

function buildIntradayBuckets(
  ticks: Array<{ timestamp: number; price: number; volume: number; date: string }>,
  bucketMinutes = 5,
): OhlcBar[] {
  if (ticks.length === 0) return [];
  const bucketMs = bucketMinutes * 60 * 1000;
  const buckets = new Map<number, OhlcBar>();
  let prevCumVol = 0;

  for (const tick of ticks) {
    const key = Math.floor(tick.timestamp / bucketMs) * bucketMs;
    const deltaVol = tick.volume >= prevCumVol ? tick.volume - prevCumVol : tick.volume;
    prevCumVol = tick.volume;

    const existing = buckets.get(key);
    if (!existing) {
      buckets.set(key, {
        timestamp: key,
        dateLabel: tick.date,
        open: tick.price,
        high: tick.price,
        low: tick.price,
        close: tick.price,
        volume: deltaVol,
      });
    } else {
      existing.high = Math.max(existing.high, tick.price);
      existing.low = Math.min(existing.low, tick.price);
      existing.close = tick.price;
      existing.volume += deltaVol;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.timestamp - b.timestamp);
}

export async function getTechnicalAnalysis(
  rawSymbol: string,
  timeframe: TechnicalTimeframe = '1M',
) {
  const symbol = rawSymbol.trim().toUpperCase();
  const meta = resolveStockMeta(symbol);

  let bars: OhlcBar[] = [];
  let sourceDescription = '';
  let sourceUrl = '';
  let retrievedAt = new Date().toISOString();

  if (timeframe === '1D') {
    const gf = await getGoogleFinanceSnapshot(`${symbol}:NSE`);
    bars = buildIntradayBuckets(gf.graph, 5);
    sourceDescription = 'Google Finance Intraday Ticks (5-min aggregated OHLC)';
    sourceUrl = gf.sourceUrl;
    retrievedAt = gf.retrievedAt;
  } else {
    const targetDays = timeframe === '3M' ? 45 : 22;
    const hist = await getHistoricalBhavcopyForSymbol(symbol, targetDays);
    bars = hist.bars.map((b) => ({
      timestamp: b.tradeTimestamp,
      dateLabel: b.tradeDate,
      open: b.open,
      high: b.high,
      low: b.low,
      close: b.close,
      volume: b.volume,
      deliveryPct: b.deliveryPct,
    }));
    sourceDescription = `NSE Daily Bhavcopy (EQ series, ${bars.length} trading days)`;
    sourceUrl = hist.sourceUrl;
    retrievedAt = hist.retrievedAt;
  }

  const closes = bars.map((b) => b.close);
  const sma10 = computeSma(closes, 10);
  const sma20 = computeSma(closes, 20);
  const ema12 = computeEma(closes, 12);
  const ema26 = computeEma(closes, 26);
  const rsi14 = computeRsi(closes, 14);
  const macd = computeMacd(closes);
  const bollinger = computeBollingerBands(closes, 20, 2);
  const supportResistance = computeSupportResistance(bars);

  const lastIdx = closes.length - 1;
  const latestClose = lastIdx >= 0 ? closes[lastIdx]! : null;
  const latestRsi = lastIdx >= 0 ? rsi14[lastIdx] ?? null : null;
  const latestSma20 = lastIdx >= 0 ? sma20[lastIdx] ?? null : null;
  const latestSma10 = lastIdx >= 0 ? sma10[lastIdx] ?? null : null;
  const latestMacd = lastIdx >= 0 ? macd.macd[lastIdx] ?? null : null;
  const latestMacdSignal = lastIdx >= 0 ? macd.signal[lastIdx] ?? null : null;

  // Fetch Bulk/Block Deals & News for Event Markers
  const [bulkSettled, blockSettled, newsSettled] = await Promise.allSettled([
    getNseBulkDeals(),
    getNseBlockDeals(),
    fetchNormalizedNews(`${meta.companyName !== symbol ? meta.companyName : symbol} NSE stock`, {
      results: 5,
    }),
  ]);

  const markers: ChartEventMarker[] = [];

  const attachDeals = (deals: Awaited<ReturnType<typeof getNseBulkDeals>>['deals']) => {
    for (const deal of deals) {
      if (deal.symbol !== symbol) continue;
      // Snap marker to matching daily bar or latest bar
      const matchingBar =
        bars.find((b) => b.timestamp === deal.timestamp) ?? bars[bars.length - 1];
      if (!matchingBar) continue;
      markers.push({
        id: `${deal.category}_${deal.date}_${deal.clientName}`.replace(/\s+/g, '_'),
        timestamp: matchingBar.timestamp,
        dateLabel: deal.date,
        price: deal.price,
        type: deal.category === 'BULK' ? 'BULK_DEAL' : 'BLOCK_DEAL',
        title: `${deal.category} ${deal.dealType} · ${deal.quantity.toLocaleString('en-IN')} sh`,
        detail: `${deal.clientName} @ ₹${deal.price.toFixed(2)} (₹${(deal.valueInr / 1e7).toFixed(2)} Cr)`,
      });
    }
  };

  if (bulkSettled.status === 'fulfilled') attachDeals(bulkSettled.value.deals);
  if (blockSettled.status === 'fulfilled') attachDeals(blockSettled.value.deals);

  if (newsSettled.status === 'fulfilled' && bars.length > 0) {
    const latestBar = bars[bars.length - 1]!;
    for (const article of newsSettled.value.articles.slice(0, 3)) {
      markers.push({
        id: article.id,
        timestamp: latestBar.timestamp,
        dateLabel: article.publishedLabel,
        price: latestBar.high,
        type: 'NEWS',
        title: article.title,
        detail: `${article.source} (${article.sentiment})`,
        url: article.url,
      });
    }
  }

  return {
    symbol,
    companyName: meta.companyName,
    timeframe,
    barCount: bars.length,
    bars,
    latestIndicators: {
      close: latestClose,
      sma10: latestSma10,
      sma20: latestSma20,
      ema12: lastIdx >= 0 ? ema12[lastIdx] ?? null : null,
      ema26: lastIdx >= 0 ? ema26[lastIdx] ?? null : null,
      rsi14: latestRsi,
      macd: latestMacd,
      macdSignal: latestMacdSignal,
      bollingerUpper: lastIdx >= 0 ? bollinger.upper[lastIdx] ?? null : null,
      bollingerLower: lastIdx >= 0 ? bollinger.lower[lastIdx] ?? null : null,
      trendSignal:
        latestClose !== null && latestSma20 !== null
          ? latestClose > latestSma20
            ? 'Above SMA(20)'
            : 'Below SMA(20)'
          : 'Insufficient Bars',
      rsiSignal:
        latestRsi === null
          ? 'Insufficient Bars (needs >14 bars)'
          : latestRsi >= 70
            ? 'Overbought (≥70)'
            : latestRsi <= 30
              ? 'Oversold (≤30)'
              : 'Neutral (30–70)',
    },
    supportResistance,
    markers,
    meta: {
      source: sourceDescription,
      sourceUrl,
      retrievedAt,
    },
  };
}
