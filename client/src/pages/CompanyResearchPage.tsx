import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bookmark,
  Bot,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KLineTechnicalChart } from '@/components/KLineTechnicalChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { TabsBar } from '@/components/ui/tabs';
import { extractApiErrorMessage } from '@/services/api';
import {
  fetchCompanyDossier,
  fetchScreenerCompany,
  fetchSocialSentiment,
  fetchTechnicalAnalysis,
} from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type {
  CompanyDossierData,
  ScreenerCompanyData,
  SocialIntelligenceData,
  TechnicalAnalysisData,
} from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromInr,
  formatCroresFromLacs,
  formatInr,
  formatIsoTimeShort,
  formatSignedPrice,
} from '@/utils/formatters';

type CompanyTab =
  | 'overview'
  | 'financials'
  | 'technical'
  | 'smart_money'
  | 'news'
  | 'social'
  | 'alternative'
  | 'risk'
  | 'ai';

export function CompanyResearchPage() {
  const { symbol = 'RELIANCE' } = useParams<{ symbol: string }>();
  const navigate = useNavigate();
  const { isWatchlisted, toggleWatchlist } = useWorkspace();

  const upperSymbol = symbol.toUpperCase();
  const [activeTab, setActiveTab] = useState<CompanyTab>('overview');
  const [dossier, setDossier] = useState<CompanyDossierData | null>(null);
  const dossierSymbol = dossier?.symbol;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [techTf, setTechTf] = useState<'1D' | '1M' | '3M'>('1M');
  const [techData, setTechData] = useState<TechnicalAnalysisData | null>(null);
  const [techLoading, setTechLoading] = useState(false);
  const [techError, setTechError] = useState<string | null>(null);
  const [techRetryKey, setTechRetryKey] = useState(0);

  const [finView, setFinView] = useState<'quarterly' | 'annually'>('quarterly');

  const [socialData, setSocialData] = useState<SocialIntelligenceData | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [screenerData, setScreenerData] = useState<ScreenerCompanyData | null>(null);
  const [screenerLoading, setScreenerLoading] = useState(false);
  const [screenerError, setScreenerError] = useState<string | null>(null);

  const loadDossier = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSocialData(null);
    setSocialError(null);
    setTechData(null);
    setTechError(null);
    setTechLoading(false);
    setScreenerData(null);
    setScreenerError(null);
    try {
      const data = await fetchCompanyDossier(upperSymbol);
      setDossier(data);
      setTechData(data.technical);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [upperSymbol]);

  useEffect(() => {
    setActiveTab('overview');
    void loadDossier();
  }, [loadDossier]);

  useEffect(() => {
    if (dossierSymbol !== upperSymbol) return;
    let cancelled = false;
    setTechLoading(true);
    setTechError(null);

    fetchTechnicalAnalysis(upperSymbol, techTf)
      .then((res) => {
        if (!cancelled) setTechData(res);
      })
      .catch((err) => {
        if (!cancelled) setTechError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setTechLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [dossierSymbol, upperSymbol, techTf, techRetryKey]);

  // Load social intelligence lazily when Social tab opened
  useEffect(() => {
    if (activeTab !== 'social' || socialData) return;
    let cancelled = false;
    setSocialLoading(true);
    setSocialError(null);

    fetchSocialSentiment({ q: dossier?.companyName ?? upperSymbol })
      .then((res) => {
        if (!cancelled) setSocialData(res);
      })
      .catch((err) => {
        if (!cancelled) setSocialError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setSocialLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, socialData, dossier?.companyName, upperSymbol]);

  useEffect(() => {
    if (activeTab !== 'alternative' || screenerData) return;
    let cancelled = false;
    setScreenerLoading(true);
    setScreenerError(null);

    fetchScreenerCompany(upperSymbol)
      .then((res) => {
        if (!cancelled) setScreenerData(res);
      })
      .catch((err) => {
        if (!cancelled) setScreenerError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setScreenerLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, screenerData, upperSymbol]);

  const handleTechTimeframeChange = (tf: '1D' | '1M' | '3M') => {
    setTechTf(tf);
  };

  if (loading && !dossier) {
    return (
      <LoadingState
        title={`Loading ${upperSymbol} Research Workspace…`}
        subtitle="Loading NSE prices, company statements, deals, and news. Technical history loads separately."
      />
    );
  }

  if (error && !dossier) {
    return (
      <ErrorState
        title={`Could not load research for ${upperSymbol}`}
        message={error}
        onRetry={() => void loadDossier()}
      />
    );
  }

  if (!dossier) return null;

  const isUp = (dossier.quote.changePct ?? 0) >= 0;
  const starred = isWatchlisted(dossier.symbol);
  const finRows =
    finView === 'quarterly' ? dossier.financials.quarterly : dossier.financials.annually;

  const chartFinData = [...finRows]
    .reverse()
    .slice(-8)
    .map((r) => ({
      period: r.periodLabel,
      revenueCr: r.revenue?.value ? Number((r.revenue.value / 1e7).toFixed(0)) : 0,
      netIncomeCr: r.netIncome?.value ? Number((r.netIncome.value / 1e7).toFixed(0)) : 0,
    }));

  return (
    <div className="space-y-5">
      {/* Company Header */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {dossier.companyName}
              </h1>
              <Badge variant="info" className="font-mono">
                {dossier.exchange}: {dossier.symbol}
              </Badge>
              {dossier.sector !== 'Unclassified' && (
                <Badge variant="muted">{dossier.sector}</Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {dossier.industry} · Series {dossier.series} · Updated{' '}
              {formatIsoTimeShort(dossier.quote.lastUpdated)}
              {dossier.quote.tradeDate ? ` (Bhavcopy: ${dossier.quote.tradeDate})` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-left lg:text-right font-mono tabular-nums">
              <div className="text-2xl font-bold text-foreground">
                {formatInr(dossier.quote.currentPrice)}
              </div>
              <div
                className={`inline-flex items-center gap-0.5 text-sm font-semibold ${
                  isUp
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {isUp ? (
                  <ArrowUpRight className="h-4 w-4" />
                ) : (
                  <ArrowDownRight className="h-4 w-4" />
                )}
                {formatSignedPrice(dossier.quote.change)} ({formatChangePct(dossier.quote.changePct)})
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={starred ? 'default' : 'secondary'}
                size="sm"
                onClick={() => toggleWatchlist(dossier.symbol)}
              >
                <Bookmark className="h-3.5 w-3.5" fill={starred ? 'currentColor' : 'none'} />
                {starred ? 'Watchlisted' : 'Add to Watchlist'}
              </Button>
              <Link to={`/technical?symbol=${encodeURIComponent(dossier.symbol)}`}>
                <Button variant="secondary" size="sm">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Terminal
                </Button>
              </Link>
              <Button
                size="sm"
                onClick={() =>
                  navigate(`/research?q=${encodeURIComponent(`Analyse ${dossier.symbol}`)}`)
                }
              >
                <Bot className="h-3.5 w-3.5" />
                AI Research
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void loadDossier()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 9-Tab Company Navigation */}
      <TabsBar
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'financials', label: 'Financials', count: dossier.financials.quarterly.length },
          { id: 'technical', label: 'Technical Analysis' },
          {
            id: 'smart_money',
            label: 'Smart Money',
            count: dossier.smartMoney.bulkDeals.length + dossier.smartMoney.blockDeals.length,
          },
          { id: 'news', label: 'News', count: dossier.news.length },
          { id: 'social', label: 'Social Intelligence' },
          { id: 'alternative', label: 'Alternative Data' },
          { id: 'risk', label: 'Risk Analysis', count: dossier.riskFlags.length },
          { id: 'ai', label: 'AI Research' },
        ]}
      />

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Performance Chart */}
            <Card className="xl:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Price Performance</CardTitle>
                  <CardDescription>
                    {techData && techData.bars.length > 1
                      ? `${techData.bars.length}-day NSE Bhavcopy daily close trajectory`
                      : 'Google Finance intraday session trajectory'}
                  </CardDescription>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setActiveTab('technical')}>
                  Open Candlestick Chart →
                </Button>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={
                        techData && techData.bars.length > 1
                          ? techData.bars.map((b) => ({ label: b.dateLabel, price: b.close }))
                          : dossier.intradaySeries.map((pt) => ({
                              label: pt.date.replace(/^.*?,\s*\d{4},\s*/, '').replace(/\s*UTC.*$/, ''),
                              price: pt.price,
                            }))
                      }
                    >
                      <defs>
                        <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop
                            offset="5%"
                            stopColor={isUp ? '#059669' : '#dc2626'}
                            stopOpacity={0.2}
                          />
                          <stop
                            offset="95%"
                            stopColor={isUp ? '#059669' : '#dc2626'}
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                        minTickGap={24}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                        width={68}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="price"
                        stroke={isUp ? '#059669' : '#dc2626'}
                        strokeWidth={2}
                        fill="url(#compGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Compact Key Session & Delivery Metrics Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Key Session &amp; Valuation Facts</CardTitle>
                <CardDescription>NSE Bhavcopy &amp; Google Finance verified fields</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="divide-y divide-border/70 text-[13px]">
                  {[
                    ['Previous Close', formatInr(dossier.quote.prevClose)],
                    ['Open / High / Low', `${formatInr(dossier.quote.open)} / ${formatInr(dossier.quote.high)} / ${formatInr(dossier.quote.low)}`],
                    ['VWAP (Avg Price)', formatInr(dossier.quote.avgPrice)],
                    ['Traded Volume', formatCompactNumber(dossier.quote.volume)],
                    ['Cash Turnover', formatCroresFromLacs(dossier.quote.turnoverLacs)],
                    ['Delivery Quantity', formatCompactNumber(dossier.quote.deliveryQty)],
                    [
                      'Delivery Percentage',
                      dossier.quote.deliveryPct !== null ? `${dossier.quote.deliveryPct}%` : '—',
                    ],
                    [
                      'RSI (14)',
                      techData?.latestIndicators.rsi14 !== null && techData?.latestIndicators.rsi14 !== undefined
                        ? `${techData.latestIndicators.rsi14} (${techData.latestIndicators.rsiSignal})`
                        : '—',
                    ],
                    ['Market Cap', 'Unavailable (share count feed pending)'],
                  ].map(([label, val]) => (
                    <div key={label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="text-right font-mono text-xs font-semibold tabular-nums text-foreground">
                        {val}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Latest Company News */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Latest Company News</CardTitle>
                <button
                  type="button"
                  onClick={() => setActiveTab('news')}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  All News →
                </button>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 p-0">
                {dossier.news.length === 0 ? (
                  <div className="p-5 text-xs text-muted-foreground">No recent news found.</div>
                ) : (
                  dossier.news.slice(0, 4).map((n) => (
                    <a
                      key={n.id}
                      href={n.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block px-4 py-3 hover:bg-accent/40"
                    >
                      <p className="text-xs font-semibold text-foreground">{n.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{n.source}</span>
                        <span>·</span>
                        <span>{n.publishedLabel}</span>
                        <Badge
                          variant={
                            n.sentiment === 'Positive'
                              ? 'success'
                              : n.sentiment === 'Negative'
                                ? 'danger'
                                : 'muted'
                          }
                        >
                          {n.sentiment}
                        </Badge>
                      </div>
                    </a>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Institutional Deals & Risk Summary */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">Deals &amp; Risk Signals</CardTitle>
                <button
                  type="button"
                  onClick={() => setActiveTab('risk')}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Risk Assessment →
                </button>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {dossier.riskFlags.length > 0 ? (
                  dossier.riskFlags.map((flag, i) => (
                    <div key={i} className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">{flag.title}</span>
                        <Badge variant={flag.severity === 'High' ? 'danger' : 'warning'}>
                          {flag.severity}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{flag.evidence}</p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                    No immediate quantitative or headline risk flags triggered in current Bhavcopy/news window.
                  </div>
                )}

                <div className="rounded-md border border-border p-3 text-xs">
                  <span className="font-semibold text-foreground">Reported Bulk/Block Deals: </span>
                  <span className="font-mono">
                    {dossier.smartMoney.bulkDeals.length} Bulk / {dossier.smartMoney.blockDeals.length} Block
                  </span>
                  <span className="text-muted-foreground"> in latest NSE archive.</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: FINANCIALS */}
      {activeTab === 'financials' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Financial Statements</h2>
              <p className="text-xs text-muted-foreground">
                Sourced from Google Finance (`{dossier.symbol}:NSE`). Ratios requiring unprovided debt/share counts are omitted rather than estimated.
              </p>
            </div>
            <div className="flex items-center rounded-md border border-border bg-card p-0.5">
              {(['quarterly', 'annually'] as const).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setFinView(period)}
                  className={`rounded px-3 py-1 text-xs font-medium capitalize ${
                    finView === period
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          {finRows.length === 0 ? (
            <EmptyState
              title="No Financial Statements Returned"
              description="Google Finance did not return quarterly or annual financial tables for this symbol."
              integration="Google Finance (ScrapingDog)"
            />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Revenue vs. Net Profit (₹ Crores, {finView})
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartFinData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis dataKey="period" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                        <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            borderColor: 'hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="revenueCr" name="Revenue (₹ Cr)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="netIncomeCr" name="Net Income (₹ Cr)" fill="#059669" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                          <th className="px-4 py-2.5">Period</th>
                          <th className="px-4 py-2.5 text-right">Revenue</th>
                          <th className="px-4 py-2.5 text-right">YoY %</th>
                          <th className="px-4 py-2.5 text-right">Operating Exp</th>
                          <th className="px-4 py-2.5 text-right">Net Profit</th>
                          <th className="px-4 py-2.5 text-right">YoY %</th>
                          <th className="px-4 py-2.5 text-right">Net Margin %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {finRows.slice(0, 12).map((row) => (
                          <tr key={row.periodLabel} className="hover:bg-accent/40">
                            <td className="px-4 py-2.5 font-mono font-semibold">
                              {row.periodLabel}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {formatCroresFromInr(row.revenue?.value)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {formatChangePct(row.revenue?.changePct)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                              {formatCroresFromInr(row.operatingExpense?.value)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                              {formatCroresFromInr(row.netIncome?.value)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {formatChangePct(row.netIncome?.changePct)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {row.netProfitMargin?.value !== null &&
                              row.netProfitMargin?.value !== undefined
                                ? `${row.netProfitMargin.value.toFixed(2)}%`
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* TAB 3: TECHNICAL ANALYSIS */}
      {activeTab === 'technical' && (
        <div className="space-y-4">
          {techLoading ? (
            <LoadingState title={`Updating ${upperSymbol} ${techTf} chart…`} />
          ) : techError ? (
            <ErrorState
              message={techError}
              onRetry={() => setTechRetryKey((current) => current + 1)}
            />
          ) : (
            <KLineTechnicalChart
              symbol={upperSymbol}
              timeframe={techTf}
              bars={techData?.bars ?? []}
              supportResistance={techData?.supportResistance ?? []}
              markers={techData?.markers ?? []}
              onTimeframeChange={(tf) => void handleTechTimeframeChange(tf)}
              height={480}
            />
          )}
        </div>
      )}

      {/* TAB 4: SMART MONEY */}
      {activeTab === 'smart_money' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Latest Delivery %</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {dossier.quote.deliveryPct !== null ? `${dossier.quote.deliveryPct}%` : '—'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Delivery Quantity</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatCompactNumber(dossier.quote.deliveryQty)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Reported Bulk / Block Deals</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {dossier.smartMoney.bulkDeals.length} / {dossier.smartMoney.blockDeals.length}
                </p>
              </CardContent>
            </Card>
          </div>

          {dossier.smartMoney.bulkDeals.length === 0 &&
          dossier.smartMoney.blockDeals.length === 0 ? (
            <EmptyState
              title={`No Recent Bulk or Block Deals for ${dossier.symbol}`}
              description="No bulk or block deal entries matched this symbol in the latest NSE Bulk/Block archives."
              integration="NSE Bulk & Block Deals"
            />
          ) : (
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Client Name</th>
                        <th className="px-4 py-2.5">Side</th>
                        <th className="px-4 py-2.5 text-right">Qty</th>
                        <th className="px-4 py-2.5 text-right">Price</th>
                        <th className="px-4 py-2.5 text-right">Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {[...dossier.smartMoney.blockDeals, ...dossier.smartMoney.bulkDeals].map(
                        (d, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2.5">
                              <Badge variant="info">{d.category}</Badge>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-xs">{d.date}</td>
                            <td className="px-4 py-2.5">{d.clientName}</td>
                            <td className="px-4 py-2.5">
                              <Badge variant={d.dealType === 'BUY' ? 'success' : 'danger'}>
                                {d.dealType}
                              </Badge>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {d.quantity.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {formatInr(d.price)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                              {formatCroresFromInr(d.valueInr)}
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 5: NEWS */}
      {activeTab === 'news' && (
        <div className="space-y-3">
          {dossier.news.length === 0 ? (
            <EmptyState
              title="No News Articles Returned"
              description="No matching articles were found via Google News Search."
              integration="Google News Search (ScrapingDog)"
            />
          ) : (
            dossier.news.map((article) => (
              <Card key={article.id}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {article.title}
                    </a>
                    <Badge
                      variant={
                        article.sentiment === 'Positive'
                          ? 'success'
                          : article.sentiment === 'Negative'
                            ? 'danger'
                            : 'muted'
                      }
                    >
                      {article.sentiment}
                    </Badge>
                  </div>
                  {article.snippet && (
                    <p className="mt-1.5 text-xs text-muted-foreground">{article.snippet}</p>
                  )}
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="font-medium">{article.source}</span>
                    <span>·</span>
                    <span>{article.publishedLabel}</span>
                    <span>·</span>
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 6: SOCIAL INTELLIGENCE */}
      {activeTab === 'social' && (
        <div className="space-y-4">
          {socialLoading ? (
            <LoadingState title="Fetching YouTube & X discussions…" />
          ) : socialError ? (
            <ErrorState message={socialError} />
          ) : socialData ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">YouTube Financial Coverage</CardTitle>
                  <CardDescription>Live YouTube Search results for {dossier.symbol}</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border/60 p-0">
                  {socialData.youtubeVideos.length === 0 ? (
                    <div className="p-5 text-xs text-muted-foreground">No videos returned.</div>
                  ) : (
                    socialData.youtubeVideos.slice(0, 6).map((v) => (
                      <a
                        key={v.url}
                        href={v.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex gap-3 p-3.5 hover:bg-accent/40"
                      >
                        {v.thumbnail && (
                          <img
                            src={v.thumbnail}
                            alt={v.title}
                            className="h-14 w-24 shrink-0 rounded object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground line-clamp-2">
                            {v.title}
                          </p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {v.channelName} · {v.viewsLabel} views · {v.publishedTime}
                          </p>
                        </div>
                      </a>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Public X Discussions</CardTitle>
                  <CardDescription>Indexed public X threads via Google Search</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border/60 p-0">
                  {socialData.xDiscussions.length === 0 ? (
                    <div className="p-5 text-xs text-muted-foreground">No X threads indexed.</div>
                  ) : (
                    socialData.xDiscussions.map((x, idx) => (
                      <a
                        key={idx}
                        href={x.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block p-3.5 hover:bg-accent/40"
                      >
                        <p className="text-xs font-semibold text-primary">{x.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{x.snippet}</p>
                      </a>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 7: ALTERNATIVE DATA */}
      {activeTab === 'alternative' && (
        <div className="space-y-5">
          {screenerLoading ? (
            <LoadingState
              title="Loading Screener.in Company Data"
              subtitle="Retrieving consolidated fundamentals, ratios, statements, peers, and insights."
            />
          ) : screenerError ? (
            <ErrorState
              title="Screener.in Data Unavailable"
              message={screenerError}
              onRetry={() => {
                setScreenerData(null);
                setScreenerError(null);
              }}
            />
          ) : screenerData ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Screener.in Fundamentals</h2>
                  <p className="text-xs text-muted-foreground">
                    Consolidated view · Retrieved {formatIsoTimeShort(screenerData.retrievedAt)}
                  </p>
                </div>
                <a
                  href={screenerData.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                >
                  View source <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                {[
                  ['Market Cap', screenerData.summary.marketCapCr, '₹ Cr'],
                  ['Current Price', screenerData.summary.currentPrice, '₹'],
                  ['P/E', screenerData.summary.stockPE, 'x'],
                  ['ROCE', screenerData.summary.rocePct, '%'],
                  ['ROE', screenerData.summary.roePct, '%'],
                  ['Book Value', screenerData.summary.bookValue, '₹'],
                  ['Dividend Yield', screenerData.summary.dividendYieldPct, '%'],
                  ['52W High', screenerData.summary.high52Week, '₹'],
                  ['52W Low', screenerData.summary.low52Week, '₹'],
                  ['Face Value', screenerData.summary.faceValue, '₹'],
                ].map(([label, value, unit]) => (
                  <Card key={String(label)}>
                    <CardContent className="p-3">
                      <p className="text-[11px] text-muted-foreground">{label}</p>
                      <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                        {typeof value === 'number'
                          ? `${unit === '₹' ? '₹' : ''}${value.toLocaleString('en-IN')}${unit === '%' ? '%' : unit === 'x' ? 'x' : unit === '₹ Cr' ? ' Cr' : ''}`
                          : 'Not available'}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {screenerData.about && (
                <Card>
                  <CardHeader><CardTitle className="text-base">About</CardTitle></CardHeader>
                  <CardContent className="text-sm leading-6 text-muted-foreground">
                    {screenerData.about}
                  </CardContent>
                </Card>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-base text-emerald-600">Pros</CardTitle></CardHeader>
                  <CardContent>
                    {screenerData.pros.length ? (
                      <ul className="space-y-2 text-sm">
                        {screenerData.pros.map((item) => <li key={item}>• {item}</li>)}
                      </ul>
                    ) : <p className="text-sm text-muted-foreground">No pro signals extracted.</p>}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base text-red-600">Cons / Risks</CardTitle></CardHeader>
                  <CardContent>
                    {screenerData.cons.length ? (
                      <ul className="space-y-2 text-sm">
                        {screenerData.cons.map((item) => <li key={item}>• {item}</li>)}
                      </ul>
                    ) : <p className="text-sm text-muted-foreground">No con signals extracted.</p>}
                  </CardContent>
                </Card>
              </div>

              {screenerData.keyPoints.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Key Points</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      {screenerData.keyPoints.slice(0, 12).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {Object.entries(screenerData.sections).some(([, lines]) => lines.length > 0) && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Financial Statement Highlights</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    {Object.entries(screenerData.sections).map(([name, lines]) =>
                      lines.length > 0 ? (
                        <div key={name}>
                          <p className="mb-1 font-semibold capitalize">
                            {name.replace(/([A-Z])/g, ' $1')}
                          </p>
                          <p className="max-h-24 overflow-hidden text-muted-foreground">
                            {lines.slice(0, 8).join(' · ')}
                          </p>
                        </div>
                      ) : null,
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* TAB 8: RISK ANALYSIS */}
      {activeTab === 'risk' && (
        <div className="space-y-4">
          {dossier.riskFlags.length === 0 ? (
            <Card>
              <CardContent className="flex items-center gap-3 p-5 text-sm text-muted-foreground">
                <ShieldAlert className="h-5 w-5 text-emerald-600" />
                No quantitative or headline risk flags were triggered across currently retrieved statements, delivery ratio, and recent headlines.
              </CardContent>
            </Card>
          ) : (
            dossier.riskFlags.map((flag, i) => (
              <Card key={i}>
                <CardContent className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{flag.title}</span>
                    <Badge variant={flag.severity === 'High' ? 'danger' : 'warning'}>
                      {flag.severity} Risk
                    </Badge>
                  </div>
                  <p className="text-xs text-foreground/90">{flag.evidence}</p>
                  <p className="text-[11px] text-muted-foreground">Source: {flag.source}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 9: AI RESEARCH */}
      {activeTab === 'ai' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bot className="h-4 w-4 text-primary" />
              Run Full Grounded AI Research on {dossier.symbol}
            </CardTitle>
            <CardDescription>
              Synthesizes live NSE Bhavcopy, Google Finance statements, technical levels, bulk/block deals, news, and social signals into an 11-section institutional report using Gemini.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() =>
                navigate(`/research?q=${encodeURIComponent(`Analyse ${dossier.companyName} (${dossier.symbol}) comprehensively`)}`)
              }
            >
              <Bot className="h-4 w-4" />
              Generate {dossier.symbol} Research Report
            </Button>
            <Link to="/reports">
              <Button variant="secondary">View Saved Reports</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
