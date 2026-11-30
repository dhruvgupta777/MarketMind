import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';
import { ExternalApiError, MissingCredentialError, RateLimitError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';
import { fetchNormalizedNews } from '../news/news.service.js';
import { getSocialIntelligence } from '../sentiment/sentiment.service.js';
import { STOCK_CATALOG_META } from '../stocks/stockCatalog.js';
import { getCompanyResearchDossier } from '../stocks/stocks.service.js';

export interface ResearchReportSections {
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
  sections: ResearchReportSections;
  evidenceTimestamps: {
    bhavcopyTradeDate: string | null;
    retrievedAt: string;
  };
}

const REPORT_INDEX_KEY = 'reports_index_v1';

async function loadSavedReports(): Promise<ResearchReportRecord[]> {
  return (await readDiskCache<ResearchReportRecord[]>('research_reports', REPORT_INDEX_KEY)) ?? [];
}

async function saveReportRecord(report: ResearchReportRecord): Promise<void> {
  const existing = await loadSavedReports();
  const next = [report, ...existing.filter((r) => r.id !== report.id)].slice(0, 40);
  await writeDiskCache('research_reports', REPORT_INDEX_KEY, next, null);
}

export async function listResearchReports(): Promise<ResearchReportRecord[]> {
  return loadSavedReports();
}

export async function getResearchReportById(id: string): Promise<ResearchReportRecord | undefined> {
  const reports = await loadSavedReports();
  return reports.find((r) => r.id === id);
}

export function resolveSymbolsFromQuery(query: string): string[] {
  const upper = query.toUpperCase();
  const matched: string[] = [];

  for (const [key, meta] of Object.entries(STOCK_CATALOG_META)) {
    const cleanSym = meta.symbol.toUpperCase();
    const firstWord = meta.companyName.split(/\s+/)[0]!.toUpperCase();
    const companyLower = meta.companyName.toLowerCase();

    if (
      new RegExp(`\\b${cleanSym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(upper) ||
      query.toLowerCase().includes(companyLower.replace(/\s+ltd$/, '')) ||
      (firstWord.length >= 4 && new RegExp(`\\b${firstWord}\\b`).test(upper)) ||
      key === upper
    ) {
      if (!matched.includes(cleanSym)) {
        matched.push(cleanSym);
      }
    }
  }

  return matched.slice(0, 3);
}

async function invokeGeminiWithFallback(
  apiKey: string,
  promptText: string,
): Promise<{ rawText: string; modelUsed: string }> {
  const candidates = Array.from(
    new Set([env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-flash-latest']),
  );

  let lastError: { status?: number; message: string } = {
    message: 'All Gemini model attempts failed',
  };

  for (const model of candidates) {
    const endpointUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch(endpointUrl, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!res.ok) {
        const errPayload = (await res.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        const msg = errPayload.error?.message || `Gemini API returned HTTP ${res.status}`;
        lastError = { status: res.status, message: msg };

        if (res.status === 503 || res.status === 429 || res.status >= 500) {
          logger.warn('Gemini model unavailable; trying fallback model', {
            model,
            status: res.status,
            message: msg,
          });
          continue;
        }

        throw new ExternalApiError(msg, {
          provider: 'llm_gemini',
          endpointId: model,
          statusCode: res.status >= 400 && res.status < 500 ? res.status : 502,
          upstreamStatus: res.status,
        });
      }

      const llmJson = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const rawText = llmJson.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        lastError = { status: 502, message: `Gemini model ${model} returned an empty response` };
        continue;
      }

      return { rawText, modelUsed: model };
    } catch (error) {
      if (error instanceof ExternalApiError) {
        throw error;
      }
      const msg =
        error instanceof Error && error.name === 'AbortError'
          ? `Gemini model ${model} timed out after 30s`
          : error instanceof Error
            ? error.message
            : 'Gemini request failed';
      lastError = { status: 504, message: msg };
      logger.warn('Gemini invocation error; trying fallback model', { model, message: msg });
    } finally {
      clearTimeout(timer);
    }
  }

  if (lastError.status === 429) {
    throw new RateLimitError('llm_gemini', env.GEMINI_MODEL, lastError.message);
  }
  throw new ExternalApiError(lastError.message, {
    provider: 'llm_gemini',
    endpointId: env.GEMINI_MODEL,
    statusCode: 502,
    upstreamStatus: lastError.status,
  });
}

export async function executeAiResearchQuery(rawQuery: string): Promise<ResearchReportRecord> {
  const query = rawQuery.trim();

  if (!env.GEMINI_API_KEY) {
    throw new MissingCredentialError('GEMINI_API_KEY', 'AI Research Analyst (Gemini)');
  }

  let symbols = resolveSymbolsFromQuery(query);
  if (symbols.length === 0) {
    const tickerMatch = query.match(/\b([A-Z]{2,12})\b/);
    symbols = tickerMatch ? [tickerMatch[1]!] : ['RELIANCE'];
  }

  const dossiersSettled = await Promise.allSettled(
    symbols.map((sym) => getCompanyResearchDossier(sym)),
  );
  const dossiers = dossiersSettled
    .filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof getCompanyResearchDossier>>> =>
      r.status === 'fulfilled',
    )
    .map((r) => r.value);

  const primarySymbol = symbols[0]!;
  const primaryName = dossiers[0]?.companyName ?? primarySymbol;

  const [socialSettled, extraNewsSettled] = await Promise.allSettled([
    getSocialIntelligence(primaryName),
    fetchNormalizedNews(`${query} stock India`, { results: 5 }),
  ]);

  const social = socialSettled.status === 'fulfilled' ? socialSettled.value : null;
  const extraNews = extraNewsSettled.status === 'fulfilled' ? extraNewsSettled.value : null;

  // Compact grounded evidence payload so LLM synthesis completes quickly & reliably
  const evidenceSummary = {
    userQuery: query,
    retrievedAt: new Date().toISOString(),
    companies: dossiers.map((d) => ({
      symbol: d.symbol,
      companyName: d.companyName,
      sector: d.sector,
      industry: d.industry,
      quote: {
        currentPrice: d.quote.currentPrice,
        prevClose: d.quote.prevClose,
        change: d.quote.change,
        changePct: d.quote.changePct,
        volume: d.quote.volume,
        turnoverLacs: d.quote.turnoverLacs,
        deliveryPct: d.quote.deliveryPct,
        tradeDate: d.quote.tradeDate,
      },
      quarterlyFinancials: d.financials.quarterly.slice(0, 4).map((q) => ({
        period: q.periodLabel,
        revenue: q.revenue?.value ?? null,
        revenueYoYPct: q.revenue?.changePct ?? null,
        netIncome: q.netIncome?.value ?? null,
        netIncomeYoYPct: q.netIncome?.changePct ?? null,
        netMarginPct: q.netProfitMargin?.value ?? null,
      })),
      technicalSummary: d.technical?.latestIndicators ?? null,
      supportResistance: d.technical?.supportResistance ?? [],
      bulkDealsCount: d.smartMoney.bulkDeals.length,
      blockDealsCount: d.smartMoney.blockDeals.length,
      recentDeals: [...d.smartMoney.blockDeals, ...d.smartMoney.bulkDeals].slice(0, 4),
      newsHeadlines: d.news.slice(0, 5).map((n) => ({
        title: n.title,
        source: n.source,
        publishedLabel: n.publishedLabel,
        sentiment: n.sentiment,
        url: n.url,
      })),
      riskFlags: d.riskFlags,
    })),
    socialDiscussions: social
      ? {
          youtubeTopVideos: social.youtubeVideos.slice(0, 4).map((v) => ({
            title: v.title,
            channel: v.channelName,
            views: v.viewsLabel,
            url: v.url,
          })),
          xSearchResults: social.xDiscussions.slice(0, 4).map((x) => ({
            title: x.title,
            snippet: x.snippet,
            url: x.url,
          })),
        }
      : null,
    additionalQueryNews: (extraNews?.articles ?? []).slice(0, 4).map((n) => ({
      title: n.title,
      source: n.source,
      url: n.url,
    })),
  };

  const systemInstruction = [
    'You are MarketMind, an institutional Indian equities research analyst.',
    'Analyze ONLY the provided grounded evidence JSON. Never fabricate stock prices, P/E ratios, revenue figures, or bulk deals not present in the evidence.',
    'If a metric (e.g., P/E, ROE, debt-to-equity, or market cap) is missing, explicitly state it is unavailable in current feeds.',
    'Distinguish strictly between verifiedFacts (raw observed data), calculatedIndicators (computed SMA/RSI/MACD/delivery %), and aiHypotheses (interpretive synthesis).',
    'Respond with valid JSON ONLY matching this exact schema:',
    JSON.stringify({
      verifiedFacts: ['string'],
      calculatedIndicators: ['string'],
      aiHypotheses: ['string'],
      sections: {
        executiveSummary: 'string',
        companyFundamentals: 'string',
        technicalAnalysis: 'string',
        institutionalActivity: 'string',
        newsIntelligence: 'string',
        socialSentiment: 'string',
        businessDevelopments: 'string',
        riskAssessment: 'string',
        bullishArguments: ['string'],
        bearishArguments: ['string'],
        sourcesAndReferences: [{ label: 'string', url: 'string', timestamp: 'string' }],
      },
    }),
  ].join('\n');

  const promptText = `${systemInstruction}\n\nGROUNDED_EVIDENCE_JSON:\n${JSON.stringify(
    evidenceSummary,
  )}`;

  const { rawText, modelUsed } = await invokeGeminiWithFallback(env.GEMINI_API_KEY, promptText);

  let parsedBody: {
    verifiedFacts?: string[];
    calculatedIndicators?: string[];
    aiHypotheses?: string[];
    sections?: Partial<ResearchReportSections>;
  };

  try {
    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    parsedBody = JSON.parse(cleanedJson);
  } catch {
    throw new ExternalApiError('Gemini response could not be parsed as structured JSON', {
      provider: 'llm_gemini',
      endpointId: modelUsed,
    });
  }

  const fallbackSources: Array<{ label: string; url: string; timestamp: string }> = [];
  for (const d of dossiers) {
    if (d.sources.nseBhavcopy) {
      fallbackSources.push({
        label: `NSE Bhavcopy (${d.symbol})`,
        url: d.sources.nseBhavcopy,
        timestamp: d.quote.lastUpdated,
      });
    }
    if (d.sources.googleFinance) {
      fallbackSources.push({
        label: `Google Finance (${d.symbol}:NSE)`,
        url: d.sources.googleFinance,
        timestamp: d.quote.lastUpdated,
      });
    }
    for (const n of d.news.slice(0, 3)) {
      fallbackSources.push({
        label: `${n.source}: ${n.title}`,
        url: n.url,
        timestamp: n.publishedLabel,
      });
    }
  }

  const s = parsedBody.sections ?? {};
  const report: ResearchReportRecord = {
    id: `rpt_${crypto.randomUUID().slice(0, 10)}`,
    query,
    resolvedSymbols: symbols,
    modelUsed,
    createdAt: new Date().toISOString(),
    verifiedFacts: Array.isArray(parsedBody.verifiedFacts) ? parsedBody.verifiedFacts : [],
    calculatedIndicators: Array.isArray(parsedBody.calculatedIndicators)
      ? parsedBody.calculatedIndicators
      : [],
    aiHypotheses: Array.isArray(parsedBody.aiHypotheses) ? parsedBody.aiHypotheses : [],
    sections: {
      executiveSummary: s.executiveSummary ?? 'No summary returned.',
      companyFundamentals: s.companyFundamentals ?? 'Not available.',
      technicalAnalysis: s.technicalAnalysis ?? 'Not available.',
      institutionalActivity: s.institutionalActivity ?? 'Not available.',
      newsIntelligence: s.newsIntelligence ?? 'Not available.',
      socialSentiment: s.socialSentiment ?? 'Not available.',
      businessDevelopments: s.businessDevelopments ?? 'Not available.',
      riskAssessment: s.riskAssessment ?? 'Not available.',
      bullishArguments: Array.isArray(s.bullishArguments) ? s.bullishArguments : [],
      bearishArguments: Array.isArray(s.bearishArguments) ? s.bearishArguments : [],
      sourcesAndReferences:
        Array.isArray(s.sourcesAndReferences) && s.sourcesAndReferences.length > 0
          ? s.sourcesAndReferences
          : fallbackSources,
    },
    evidenceTimestamps: {
      bhavcopyTradeDate: dossiers[0]?.quote.tradeDate ?? null,
      retrievedAt: evidenceSummary.retrievedAt,
    },
  };

  await saveReportRecord(report);
  return report;
}
