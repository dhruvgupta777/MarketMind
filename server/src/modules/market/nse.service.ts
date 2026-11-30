import { getScrapingDogClient } from '../../integrations/scrapingdog/index.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';
import { parseCsv, parseNumericCell } from '../../utils/csv.js';
import { logger } from '../../utils/logger.js';

export interface BhavcopyEquityRecord {
  symbol: string;
  series: string;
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

export interface BhavcopyDataset {
  tradeDate: string;
  dateCode: string;
  sourceUrl: string;
  retrievedAt: string;
  recordCount: number;
  records: BhavcopyEquityRecord[];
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

export interface NseDealsDataset {
  category: 'BULK' | 'BLOCK';
  sourceUrl: string;
  retrievedAt: string;
  deals: NseDealRecord[];
}

const MONTH_INDEX: Record<string, number> = {
  JAN: 0,
  FEB: 1,
  MAR: 2,
  APR: 3,
  MAY: 4,
  JUN: 5,
  JUL: 6,
  AUG: 7,
  SEP: 8,
  OCT: 9,
  NOV: 10,
  DEC: 11,
};

function parseNseDateToUtcMs(rawDate: string): number {
  const parts = rawDate.trim().split('-');
  if (parts.length !== 3) return Date.now();
  const day = Number(parts[0]);
  const monthIdx = MONTH_INDEX[parts[1]!.toUpperCase()] ?? 0;
  const year = Number(parts[2]);
  if (!Number.isFinite(day) || !Number.isFinite(year)) return Date.now();
  return Date.UTC(year, monthIdx, day);
}

function getIstDateParts(date: Date): { year: number; month: number; day: number; dayOfWeek: number } {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const istDate = new Date(istMs);
  return {
    year: istDate.getUTCFullYear(),
    month: istDate.getUTCMonth() + 1,
    day: istDate.getUTCDate(),
    dayOfWeek: istDate.getUTCDay(),
  };
}

function formatDateCode(year: number, month: number, day: number): string {
  return `${String(day).padStart(2, '0')}${String(month).padStart(2, '0')}${year}`;
}

function getRecentWeekdayCodes(count: number, anchorDate = new Date()): string[] {
  const codes: string[] = [];
  let cursorMs = anchorDate.getTime();
  let safety = 0;

  while (codes.length < count && safety < count * 3 + 15) {
    const parts = getIstDateParts(new Date(cursorMs));
    if (parts.dayOfWeek !== 0 && parts.dayOfWeek !== 6) {
      codes.push(formatDateCode(parts.year, parts.month, parts.day));
    }
    cursorMs -= 86400 * 1000;
    safety += 1;
  }
  return codes;
}

function parseBhavcopyCsv(rawCsv: string, dateCode: string, sourceUrl: string, retrievedAt: string): BhavcopyDataset | null {
  if (!rawCsv || !rawCsv.includes('SYMBOL') || !rawCsv.includes('CLOSE_PRICE')) {
    return null;
  }

  const { rows } = parseCsv(rawCsv);
  if (rows.length === 0) {
    return null;
  }

  const deduped = new Map<string, BhavcopyEquityRecord>();
  let tradeDateLabel = '';

  for (const row of rows) {
    const series = (row.SERIES ?? '').trim().toUpperCase();
    if (series !== 'EQ') continue;

    const symbol = (row.SYMBOL ?? '').trim().toUpperCase();
    const dateStr = (row.DATE1 ?? '').trim();
    if (!symbol || !dateStr) continue;

    const prevClose = parseNumericCell(row.PREV_CLOSE);
    const open = parseNumericCell(row.OPEN_PRICE);
    const high = parseNumericCell(row.HIGH_PRICE);
    const low = parseNumericCell(row.LOW_PRICE);
    const lastPrice = parseNumericCell(row.LAST_PRICE);
    const close = parseNumericCell(row.CLOSE_PRICE);
    const avgPrice = parseNumericCell(row.AVG_PRICE);
    const volume = parseNumericCell(row.TTL_TRD_QNTY);
    const turnoverLacs = parseNumericCell(row.TURNOVER_LACS);
    const noOfTrades = parseNumericCell(row.NO_OF_TRADES);

    if (
      prevClose === null ||
      open === null ||
      high === null ||
      low === null ||
      close === null ||
      volume === null
    ) {
      continue;
    }

    const deliveryQty = parseNumericCell(row.DELIV_QTY);
    const deliveryPct = parseNumericCell(row.DELIV_PER);
    const change = Number((close - prevClose).toFixed(2));
    const changePct = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    if (!tradeDateLabel) {
      tradeDateLabel = dateStr;
    }

    const key = `${symbol}:${dateStr}`;
    if (!deduped.has(key)) {
      deduped.set(key, {
        symbol,
        series,
        tradeDate: dateStr,
        tradeTimestamp: parseNseDateToUtcMs(dateStr),
        prevClose,
        open,
        high,
        low,
        lastPrice: lastPrice ?? close,
        close,
        avgPrice: avgPrice ?? close,
        volume,
        turnoverLacs: turnoverLacs ?? 0,
        noOfTrades: noOfTrades ?? 0,
        deliveryQty,
        deliveryPct,
        change,
        changePct,
      });
    }
  }

  const records = Array.from(deduped.values());
  if (records.length === 0) {
    return null;
  }

  return {
    tradeDate: tradeDateLabel,
    dateCode,
    sourceUrl,
    retrievedAt,
    recordCount: records.length,
    records,
  };
}

let inFlightLatestBhavcopy: Promise<BhavcopyDataset> | null = null;
const memoryBhavcopyByDate = new Map<string, BhavcopyDataset>();
const missingDateCodes = new Set<string>();

export async function fetchBhavcopyByDateCode(
  dateCode: string,
  options: { bypassCache?: boolean } = {},
): Promise<BhavcopyDataset | null> {
  if (!options.bypassCache) {
    if (missingDateCodes.has(dateCode)) {
      return null;
    }
    const memHit = memoryBhavcopyByDate.get(dateCode);
    if (memHit) {
      return memHit;
    }
    const diskHit = await readDiskCache<BhavcopyDataset>('bhavcopy', dateCode);
    if (diskHit) {
      memoryBhavcopyByDate.set(dateCode, diskHit);
      return diskHit;
    }
  }

  const sourceUrl = `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${dateCode}.csv`;
  const client = getScrapingDogClient();

  try {
    const res = await client.scrapeUrl<string>(
      { url: sourceUrl, dynamic: false },
      { bypassCache: options.bypassCache, cacheTtlSeconds: 43200, sourceUrlOverride: sourceUrl },
    );

    const parsed = parseBhavcopyCsv(res.data, dateCode, sourceUrl, res.retrievedAt);
    if (!parsed) {
      missingDateCodes.add(dateCode);
      return null;
    }

    memoryBhavcopyByDate.set(dateCode, parsed);
    await writeDiskCache('bhavcopy', dateCode, parsed, 86400);
    return parsed;
  } catch (error) {
    logger.warn('NSE Bhavcopy unavailable for date code', {
      dateCode,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

export async function getLatestBhavcopy(
  options: { forceRefresh?: boolean } = {},
): Promise<BhavcopyDataset> {
  if (!options.forceRefresh && inFlightLatestBhavcopy) {
    return inFlightLatestBhavcopy;
  }

  const run = async (): Promise<BhavcopyDataset> => {
    const candidateCodes = getRecentWeekdayCodes(10);

    for (let i = 0; i < candidateCodes.length; i += 1) {
      const code = candidateCodes[i]!;
      const dataset = await fetchBhavcopyByDateCode(code, {
        bypassCache: options.forceRefresh && i === 0,
      });
      if (dataset) {
        return dataset;
      }
    }

    throw new Error('Unable to retrieve recent NSE Bhavcopy CSV within last 10 weekdays.');
  };

  inFlightLatestBhavcopy = run().finally(() => {
    inFlightLatestBhavcopy = null;
  });

  return inFlightLatestBhavcopy;
}

export async function getHistoricalBhavcopyForSymbol(
  symbol: string,
  targetTradingDays = 25,
): Promise<{
  symbol: string;
  bars: BhavcopyEquityRecord[];
  sourceUrl: string;
  retrievedAt: string;
}> {
  const upper = symbol.trim().toUpperCase();
  const maxWeekdays = Math.min(75, Math.max(targetTradingDays + 12, 32));
  const codes = getRecentWeekdayCodes(maxWeekdays);

  // Batch fetch in chunks of 3 to respect rate limits while maximizing cache reuse.
  const datasets: BhavcopyDataset[] = [];
  for (let i = 0; i < codes.length && datasets.length < targetTradingDays; i += 3) {
    const batch = codes.slice(i, i + 3);
    const results = await Promise.all(batch.map((code) => fetchBhavcopyByDateCode(code)));
    for (const item of results) {
      if (item) {
        datasets.push(item);
      }
    }
  }

  const bars: BhavcopyEquityRecord[] = [];
  for (const ds of datasets) {
    const match = ds.records.find((r) => r.symbol === upper);
    if (match) {
      bars.push(match);
    }
  }

  bars.sort((a, b) => a.tradeTimestamp - b.tradeTimestamp);

  return {
    symbol: upper,
    bars,
    sourceUrl: 'https://nsearchives.nseindia.com/products/content/',
    retrievedAt: new Date().toISOString(),
  };
}

async function fetchDealsCsv(
  category: 'BULK' | 'BLOCK',
  forceRefresh = false,
): Promise<NseDealsDataset> {
  const cacheKey = category.toLowerCase();
  if (!forceRefresh) {
    const diskHit = await readDiskCache<NseDealsDataset>('nse_deals', cacheKey);
    if (diskHit) {
      return diskHit;
    }
  }

  const sourceUrl =
    category === 'BULK'
      ? 'https://nsearchives.nseindia.com/content/equities/bulk.csv'
      : 'https://nsearchives.nseindia.com/content/equities/block.csv';

  const res = await getScrapingDogClient().scrapeUrl<string>(
    { url: sourceUrl, dynamic: false },
    { bypassCache: forceRefresh, cacheTtlSeconds: 3600, sourceUrlOverride: sourceUrl },
  );

  const { rows } = parseCsv(res.data);
  const deals: NseDealRecord[] = [];
  const seenKeys = new Set<string>();

  for (const row of rows) {
    const date = (row.Date ?? row.DATE ?? '').trim();
    const symbol = (row.Symbol ?? row.SYMBOL ?? '').trim().toUpperCase();
    const securityName = (row['Security Name'] ?? row['SECURITY NAME'] ?? symbol)
      .replace(/\s+/g, ' ')
      .trim();
    const clientName = (row['Client Name'] ?? row['CLIENT NAME'] ?? '')
      .replace(/\s+/g, ' ')
      .replace(/\s+\./g, '.')
      .trim();
    const rawSide = (row['Buy/Sell'] ?? row['BUY/SELL'] ?? '').trim().toUpperCase();
    const quantity = parseNumericCell(row['Quantity Traded'] ?? row['QUANTITY TRADED']);
    const price = parseNumericCell(
      row['Trade Price / Wght. Avg. Price'] ?? row['TRADE PRICE / WGHT. AVG. PRICE'],
    );
    const remarks = (row.Remarks ?? row.REMARKS ?? '-').trim();

    if (!symbol || !clientName || quantity === null || price === null) {
      continue;
    }

    const dedupeKey = `${date}|${symbol}|${clientName.toUpperCase()}|${rawSide}|${quantity}|${price}`;
    if (seenKeys.has(dedupeKey)) {
      continue;
    }
    seenKeys.add(dedupeKey);

    deals.push({
      date,
      timestamp: parseNseDateToUtcMs(date),
      symbol,
      securityName,
      clientName,
      dealType: rawSide === 'SELL' ? 'SELL' : 'BUY',
      quantity,
      price,
      valueInr: Math.round(quantity * price),
      remarks: remarks === '' ? '-' : remarks,
      category,
      sourceUrl,
    });
  }

  const dataset: NseDealsDataset = {
    category,
    sourceUrl,
    retrievedAt: res.retrievedAt,
    deals,
  };

  await writeDiskCache('nse_deals', cacheKey, dataset, 3600);
  return dataset;
}

export async function getNseBulkDeals(forceRefresh = false): Promise<NseDealsDataset> {
  return fetchDealsCsv('BULK', forceRefresh);
}

export async function getNseBlockDeals(forceRefresh = false): Promise<NseDealsDataset> {
  return fetchDealsCsv('BLOCK', forceRefresh);
}
