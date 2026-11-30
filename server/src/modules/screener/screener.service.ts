import { z } from 'zod';
import { getScrapingDogClient } from '../../integrations/scrapingdog/index.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';
import { ValidationError } from '../../utils/errors.js';
import { resolveStockMeta } from '../stocks/stockCatalog.js';

export interface ScreenerSummary {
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
}

export interface ScreenerCompanyData {
  symbol: string;
  companyName: string;
  website: string | null;
  bseCode: string | null;
  summary: ScreenerSummary;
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

const symbolSchema = z
  .string()
  .trim()
  .min(1)
  .max(24)
  .regex(/^[A-Z0-9._&-]+$/i);

function cleanText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\u00ad/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseNumber(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value.replace(/,/g, '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function extractSection(markdown: string, heading: string): string[] {
  const sectionPattern = new RegExp(
    `## ${heading}[\\s\\S]*?(?=\\n## |$)`,
    'i',
  );
  const match = markdown.match(sectionPattern);
  if (!match) return [];

  return cleanText(match[0].replace(/^## [^\n]+\n?/i, ''))
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('Consolidated Figures'));
}

function extractBullets(markdown: string, heading: 'Pros' | 'Cons'): string[] {
  const headingMatch = new RegExp(`(?:^|\\n)${heading}(?:\\s*$|\\n)`, 'i').exec(markdown);
  const start = headingMatch?.index ?? -1;
  if (start < 0) return [];

  const tail = markdown.slice(start);
  const endMatches = tail.match(/\n(?:Cons|Pros|\* The|## |Remove |\*\*)/i);
  const segment = endMatches?.index ? tail.slice(0, endMatches.index) : tail;
  return segment
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => cleanText(line.replace(/^-\s*/, '')));
}

export function parseScreenerMarkdown(
  symbol: string,
  markdown: string,
  sourceUrl: string,
  retrievedAt: string,
  cached: boolean,
): ScreenerCompanyData {
  const text = cleanText(markdown);

  const headingMatch = text.match(/#\s*!?\[[^\n]*?\.[^\n]*?\]\([^)]+\)\s*([^\n]+)/);
  const simpleHeadingMatch = text.match(/^#\s+([^\n]+)/m);
  const companyName =
    headingMatch?.[1]?.trim() ||
    simpleHeadingMatch?.[1]?.replace(/^!.*?\]\([^)]+\)\s*/, '').trim() ||
    resolveStockMeta(symbol).companyName;

  const marketCap = text.match(/Market Cap ₹ ([\d,]+(?:\.\d+)?) Cr/);
  const currentPrice = text.match(/Current Price ₹ ([\d,]+(?:\.\d+)?)/);
  const highLow = text.match(/High \/ Low ₹ ([\d,]+(?:\.\d+)?) \/ ([\d,]+(?:\.\d+)?)/);
  const stockPE = text.match(/Stock P\/E ([\d,]+(?:\.\d+)?)/);
  const bookValue = text.match(/Book Value ₹ ([\d,]+(?:\.\d+)?)/);
  const dividendYield = text.match(/Dividend Yield ([\d,]+(?:\.\d+)?) ?%/);
  const roce = text.match(/ROCE ([\d,]+(?:\.\d+)?) ?%/);
  const roe = text.match(/ROE ([\d,]+(?:\.\d+)?) ?%/);
  const faceValue = text.match(/Face Value ₹ ([\d,]+(?:\.\d+)?)/);

  const aboutMatch = text.match(
    /(?:^|\n)(?:##\s*)?About\s*\n+([\s\S]*?)(?=\n(?:Key Points|Pros|Cons|##|\[Website\]|1M))/i,
  );
  const keyPointMatch = text.match(
    /Key Points\s*\n+([\s\S]*?)(?=\n(?:Read More|\[Website\]|-   Market Cap|##|1M))/i,
  );
  const keyPoints = keyPointMatch
    ? (keyPointMatch[1] ?? '')
        .split('\n')
        .map((line) => cleanText(line.replace(/^[>*-]\s*/, '')))
        .filter((line) => line.length > 0)
        .filter((line) => !line.startsWith('[['))
    : [];

  const websiteMatch = text.match(/\[Website\]\((https?:\/\/[^)]+)\)/i);
  const bseMatch = text.match(/BSE:\s*(\d+)/i);

  const peerNames = Array.from(
    text.matchAll(/\[([^\]]+)\]\(\/company\/[^)]+\)/g),
  )
    .map((match) => match[1]!.trim())
    .filter((name) => name.length > 1)
    .filter((name, index, names) => names.indexOf(name) === index)
    .slice(0, 30);

  const peerCountMatch = text.match(/Peer comparison[\s\S]*?Part of ([\d,]+) indices/i);
  const medianMatch = text.match(/Median:\s*([\d,.%]+[^\n]*)/i);
  const median: Record<string, string> | null = medianMatch
    ? { combinedRow: medianMatch[1]!.trim() }
    : null;

  return {
    symbol,
    companyName,
    website: websiteMatch?.[1] ?? null,
    bseCode: bseMatch?.[1] ?? null,
    summary: {
      marketCapCr: parseNumber(marketCap?.[1]),
      currentPrice: parseNumber(currentPrice?.[1]),
      high52Week: parseNumber(highLow?.[1]),
      low52Week: parseNumber(highLow?.[2]),
      stockPE: parseNumber(stockPE?.[1]),
      bookValue: parseNumber(bookValue?.[1]),
      dividendYieldPct: parseNumber(dividendYield?.[1]),
      rocePct: parseNumber(roce?.[1]),
      roePct: parseNumber(roe?.[1]),
      faceValue: parseNumber(faceValue?.[1]),
    },
    about: aboutMatch ? cleanText(aboutMatch[1] ?? '') : null,
    keyPoints,
    pros: extractBullets(text, 'Pros'),
    cons: extractBullets(text, 'Cons'),
    peerComparison: {
      companyCount: peerCountMatch ? parseNumber(peerCountMatch[1]) : null,
      companies: peerNames,
      median,
    },
    sections: {
      quarterlyResults: extractSection(text, 'Quarterly Results'),
      profitLoss: extractSection(text, 'Profit & Loss'),
      balanceSheet: extractSection(text, 'Balance Sheet'),
      cashFlow: extractSection(text, 'Cash Flows'),
      ratios: extractSection(text, 'Ratios'),
    },
    sourceUrl,
    retrievedAt,
    cached,
  };
}

export async function getScreenerCompanyData(
  rawSymbol: string,
  options: { forceRefresh?: boolean } = {},
): Promise<ScreenerCompanyData> {
  const symbolResult = symbolSchema.safeParse(rawSymbol);
  if (!symbolResult.success) {
    throw new ValidationError('Invalid NSE/Screener symbol');
  }

  const symbol = symbolResult.data.toUpperCase();
  const sourceUrl = `https://www.screener.in/company/${encodeURIComponent(symbol)}/consolidated/`;
  const cacheKey = `screener_company_${symbol}`;

  if (!options.forceRefresh) {
    const cached = await readDiskCache<ScreenerCompanyData>('screener', cacheKey);
    if (cached) return { ...cached, cached: true };
  }

  const response = await getScrapingDogClient().scrapeUrl<string>(
    { url: sourceUrl, markdown: true, dynamic: false },
    { bypassCache: options.forceRefresh, cacheTtlSeconds: 43200 },
  );

  const parsed = parseScreenerMarkdown(
    symbol,
    response.data,
    sourceUrl,
    response.retrievedAt,
    response.cached,
  );
  await writeDiskCache('screener', cacheKey, parsed, 43200);
  return parsed;
}
