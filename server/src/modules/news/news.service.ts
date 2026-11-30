import { getScrapingDogClient } from '../../integrations/scrapingdog/index.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';

export type HeadlineSentiment = 'Positive' | 'Negative' | 'Neutral';
export type NewsCategory = 'Company' | 'Market' | 'Earnings' | 'Policy & Macro';

export interface NormalizedNewsArticle {
  id: string;
  title: string;
  snippet: string;
  source: string;
  publishedLabel: string;
  url: string;
  category: NewsCategory;
  sentiment: HeadlineSentiment;
  sentimentSignals: string[];
  relatedQuery: string;
}

export interface NewsQueryResult {
  query: string;
  articles: NormalizedNewsArticle[];
  sourceUrl: string;
  retrievedAt: string;
  cached: boolean;
}

const POSITIVE_TERMS = [
  'surge',
  'rally',
  'rebound',
  'gain',
  'profit',
  'growth',
  'beat',
  'upgrade',
  'buy',
  'order win',
  'expansion',
  'record high',
  'dividend',
  'outperform',
  'boost',
  'rise',
];

const NEGATIVE_TERMS = [
  'fall',
  'drop',
  'slump',
  'loss',
  'decline',
  'downgrade',
  'sell',
  'penalty',
  'probe',
  'fraud',
  'resign',
  'default',
  'plunge',
  'warn',
  'cut',
  'weak',
];

function classifySentiment(text: string): { sentiment: HeadlineSentiment; signals: string[] } {
  const lower = text.toLowerCase();
  const posHits = POSITIVE_TERMS.filter((term) => lower.includes(term));
  const negHits = NEGATIVE_TERMS.filter((term) => lower.includes(term));

  if (posHits.length > negHits.length) {
    return { sentiment: 'Positive', signals: posHits };
  }
  if (negHits.length > posHits.length) {
    return { sentiment: 'Negative', signals: negHits };
  }
  return { sentiment: 'Neutral', signals: [...posHits, ...negHits] };
}

function classifyCategory(text: string, query: string): NewsCategory {
  const lower = `${text} ${query}`.toLowerCase();
  if (/(q1|q2|q3|q4|quarter|earnings|ebitda|revenue|net profit|results)/.test(lower)) {
    return 'Earnings';
  }
  if (/(rbi|sebi|gdp|inflation|budget|repo rate|tariff|policy|rupee|macro)/.test(lower)) {
    return 'Policy & Macro';
  }
  if (/(nifty|sensex|indian stock market|bse|nse|dalal street|fii|dii)/.test(lower)) {
    return 'Market';
  }
  return 'Company';
}

function hashId(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (Math.imul(31, h) + input.charCodeAt(i)) | 0;
  }
  return `news_${Math.abs(h).toString(36)}`;
}

interface RawGoogleNewsResponse {
  news_results?: Array<{
    title?: string;
    snippet?: string;
    source?: string;
    lastUpdated?: string;
    date?: string;
    url?: string;
    link?: string;
  }>;
}

export async function fetchNormalizedNews(
  query: string,
  options: { results?: number; forceRefresh?: boolean } = {},
): Promise<NewsQueryResult> {
  const cleanQuery = query.trim();
  const results = Math.min(30, Math.max(3, options.results ?? 12));
  const cacheKey = `${cleanQuery.toLowerCase()}__${results}`;

  if (!options.forceRefresh) {
    const diskHit = await readDiskCache<NewsQueryResult>('news', cacheKey);
    if (diskHit) {
      return { ...diskHit, cached: true };
    }
  }

  const res = await getScrapingDogClient().searchGoogleNews<RawGoogleNewsResponse>(
    {
      query: cleanQuery,
      country: 'in',
      language: 'en',
      results,
    },
    { bypassCache: options.forceRefresh, cacheTtlSeconds: 600 },
  );

  const rawItems = Array.isArray(res.data?.news_results) ? res.data.news_results : [];
  const seenKeys = new Set<string>();
  const articles: NormalizedNewsArticle[] = [];

  for (const item of rawItems) {
    const title = (item.title ?? '').trim();
    const url = (item.url ?? item.link ?? '').trim();
    if (!title || !url) continue;

    const dedupeKey = `${url.split('?')[0]}|${title.toLowerCase()}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const snippet = (item.snippet ?? '').trim();
    const combined = `${title} ${snippet}`;
    const { sentiment, signals } = classifySentiment(combined);

    articles.push({
      id: hashId(dedupeKey),
      title,
      snippet,
      source: (item.source ?? 'Unknown Source').trim(),
      publishedLabel: (item.lastUpdated ?? item.date ?? 'Recent').trim(),
      url,
      category: classifyCategory(combined, cleanQuery),
      sentiment,
      sentimentSignals: signals,
      relatedQuery: cleanQuery,
    });
  }

  const payload: NewsQueryResult = {
    query: cleanQuery,
    articles,
    sourceUrl: res.sourceUrl,
    retrievedAt: res.retrievedAt,
    cached: res.cached,
  };

  await writeDiskCache('news', cacheKey, payload, 600);
  return payload;
}
