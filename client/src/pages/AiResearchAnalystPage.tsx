import {
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Loader2,
  Search,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { runAiResearch } from '@/services/marketService';
import type { ResearchReportRecord } from '@/types/market';
import { formatIsoTimeShort } from '@/utils/formatters';

const SUGGESTED_QUERIES = [
  'Analyse Reliance Industries',
  'Compare Infosys and TCS',
  'Identify financial red flags in HDFCBANK',
  'Explain recent price movements and smart money activity in SBIN',
  'Analyse ITC fundamentals and technical outlook',
];

const RESEARCH_STAGES = [
  'Resolving company symbols & NSE identifiers',
  'Fetching NSE Bhavcopy, delivery ratios, and bulk/block deals',
  'Aggregating Google Finance statements, technical bars & news',
  'Synthesizing grounded 11-section institutional report via Gemini',
];

export function AiResearchAnalystPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [report, setReport] = useState<ResearchReportRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showEvidenceDrawer, setShowEvidenceDrawer] = useState(false);

  const executeResearch = useCallback(async (qText: string) => {
    const clean = qText.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setStageIndex(0);

    const timer = setInterval(() => {
      setStageIndex((prev) => (prev < RESEARCH_STAGES.length - 1 ? prev + 1 : prev));
    }, 1800);

    try {
      const res = await runAiResearch(clean);
      setReport(res);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery.trim()) {
      setQuery(initialQuery);
      void executeResearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchParams({ q: query.trim() });
    void executeResearch(query.trim());
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const s = report.sections;
    const md = [
      `# MarketMind Equity Research Report`,
      `**Query:** ${report.query}`,
      `**Symbols:** ${report.resolvedSymbols.join(', ')}`,
      `**Model:** ${report.modelUsed} | **Generated:** ${report.createdAt}`,
      ``,
      `## 1. Executive Summary`,
      s.executiveSummary,
      ``,
      `## 2. Company Fundamentals`,
      s.companyFundamentals,
      ``,
      `## 3. Technical Analysis`,
      s.technicalAnalysis,
      ``,
      `## 4. Institutional & Smart Money Activity`,
      s.institutionalActivity,
      ``,
      `## 5. News Intelligence`,
      s.newsIntelligence,
      ``,
      `## 6. Social Sentiment`,
      s.socialSentiment,
      ``,
      `## 7. Business Developments`,
      s.businessDevelopments,
      ``,
      `## 8. Risk Assessment`,
      s.riskAssessment,
      ``,
      `## 9. Bullish Arguments`,
      ...s.bullishArguments.map((b) => `- ${b}`),
      ``,
      `## 10. Bearish Arguments`,
      ...s.bearishArguments.map((b) => `- ${b}`),
      ``,
      `## 11. Sources & References`,
      ...s.sourcesAndReferences.map((r) => `- [${r.label}](${r.url}) (${r.timestamp})`),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MarketMind-${report.resolvedSymbols.join('-') || 'Report'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Research Hero & Input */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Bot className="h-4 w-4" />
                AI Research Analyst
              </div>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                Research any company. Understand every signal.
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Multi-source synthesis grounding NSE Bhavcopy, Google Finance statements, technicals, bulk/block deals, and live news.
              </p>
            </div>
            <Link to="/reports">
              <Button variant="secondary" size="sm">
                Saved Reports Archive
              </Button>
            </Link>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask a research question (e.g., Analyse Reliance Industries comprehensively)..."
                className="h-11 w-full rounded-lg border border-input bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <Button type="submit" size="lg" disabled={loading || !query.trim()}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Researching…
                </>
              ) : (
                <>
                  <Bot className="h-4 w-4" />
                  Generate Research
                </>
              )}
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Suggested:</span>
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                disabled={loading}
                onClick={() => {
                  setQuery(sq);
                  setSearchParams({ q: sq });
                  void executeResearch(sq);
                }}
                className="rounded-full border border-border bg-muted/40 px-3 py-1 text-xs text-foreground hover:border-primary hover:bg-primary/5 transition-colors"
              >
                {sq}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Multi-Stage Research Progress */}
      {loading && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Executing Multi-Source Research Pipeline</CardTitle>
            <CardDescription>Collecting verified exchange, fundamental, and news evidence…</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {RESEARCH_STAGES.map((stage, idx) => {
              const done = idx < stageIndex;
              const current = idx === stageIndex;
              return (
                <div key={stage} className="flex items-center gap-3 text-sm">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : current ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <div className="h-4 w-4 rounded-full border border-border" />
                  )}
                  <span className={current ? 'font-semibold text-foreground' : 'text-muted-foreground'}>
                    {stage}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {error && (
        <ErrorState
          title="AI Research Execution Failed"
          message={error}
          onRetry={() => void executeResearch(query)}
        />
      )}

      {/* Structured 11-Section Research Output */}
      {report && !loading && (
        <div className="space-y-5">
          {/* Report Meta Banner */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                {report.resolvedSymbols.map((sym) => (
                  <Link key={sym} to={`/stocks/${sym}`}>
                    <Badge variant="info" className="font-mono">
                      NSE: {sym}
                    </Badge>
                  </Link>
                ))}
                <Badge variant="muted" className="font-mono">
                  {report.modelUsed}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Generated {formatIsoTimeShort(report.createdAt)} · Bhavcopy:{' '}
                  {report.evidenceTimestamps.bhavcopyTradeDate ?? 'N/A'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowEvidenceDrawer((prev) => !prev)}
                >
                  {showEvidenceDrawer ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  Evidence Classification
                </Button>
                <Button variant="secondary" size="sm" onClick={handleDownloadMarkdown}>
                  <Download className="h-3.5 w-3.5" />
                  Export .MD
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Expandable Verified Facts vs Calculated Indicators vs AI Hypotheses */}
          {showEvidenceDrawer && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-emerald-700 dark:text-emerald-300">
                    Verified Facts ({report.verifiedFacts.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                  {report.verifiedFacts.map((f, i) => (
                    <p key={i}>• {f}</p>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-blue-700 dark:text-blue-300">
                    Calculated Indicators ({report.calculatedIndicators.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                  {report.calculatedIndicators.map((f, i) => (
                    <p key={i}>• {f}</p>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-amber-700 dark:text-amber-300">
                    AI Hypotheses ({report.aiHypotheses.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                  {report.aiHypotheses.map((f, i) => (
                    <p key={i}>• {f}</p>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Sections 1–8 */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              { title: '1. Executive Summary', body: report.sections.executiveSummary, span: true },
              { title: '2. Company Fundamentals', body: report.sections.companyFundamentals },
              { title: '3. Technical Analysis', body: report.sections.technicalAnalysis },
              { title: '4. Institutional & Smart Money Activity', body: report.sections.institutionalActivity },
              { title: '5. News Intelligence', body: report.sections.newsIntelligence },
              { title: '6. Social Sentiment', body: report.sections.socialSentiment },
              { title: '7. Business Developments', body: report.sections.businessDevelopments },
              { title: '8. Risk Assessment', body: report.sections.riskAssessment, isRisk: true, span: true },
            ].map((sec) => (
              <Card key={sec.title} className={sec.span ? 'lg:col-span-2' : ''}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {sec.isRisk && <ShieldAlert className="h-4 w-4 text-amber-600" />}
                    {sec.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                    {sec.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Sections 9 & 10: Bullish & Bearish */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-emerald-600/30">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-emerald-700 dark:text-emerald-300">
                  <TrendingUp className="h-4 w-4" />
                  9. Bullish Arguments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {report.sections.bullishArguments.map((arg, i) => (
                  <p key={i} className="leading-relaxed text-foreground/90">
                    • {arg}
                  </p>
                ))}
              </CardContent>
            </Card>

            <Card className="border-red-600/30">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-red-700 dark:text-red-300">
                  <TrendingDown className="h-4 w-4" />
                  10. Bearish Arguments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {report.sections.bearishArguments.map((arg, i) => (
                  <p key={i} className="leading-relaxed text-foreground/90">
                    • {arg}
                  </p>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Section 11: Sources */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">11. Sources &amp; References</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/60 p-0">
              {report.sections.sourcesAndReferences.map((src, i) => (
                <a
                  key={i}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-accent/40"
                >
                  <span className="font-medium text-foreground">{src.label}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-primary">
                    {src.timestamp} <ExternalLink className="h-3 w-3" />
                  </span>
                </a>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
