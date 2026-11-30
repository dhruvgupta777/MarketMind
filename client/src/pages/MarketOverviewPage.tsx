import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Bot,
  ExternalLink,
  Newspaper,
  Radar,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { TabsBar } from '@/components/ui/tabs';
import { extractApiErrorMessage } from '@/services/api';
import { fetchMarketOverview, fetchStocksList } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { MarketOverviewData, StockEquityQuote } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromInr,
  formatCroresFromLacs,
  formatInr,
  formatIsoTimeShort,
  formatSignedPrice,
} from '@/utils/formatters';

type MoverTab = 'gainers' | 'losers' | 'mostActive' | 'unusualDelivery';

export function MarketOverviewPage() {
  const navigate = useNavigate();
  const { watchlist, isWatchlisted, toggleWatchlist, preferences } = useWorkspace();

  const [data, setData] = useState<MarketOverviewData | null>(null);
  const [watchlistQuotes, setWatchlistQuotes] = useState<StockEquityQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedIndexId, setSelectedIndexId] = useState<string>('NIFTY_50');
  const [moverTab, setMoverTab] = useState<MoverTab>('gainers');
  const [aiPrompt, setAiPrompt] = useState('');

  const loadOverview = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const [overview, universe] = await Promise.all([
          fetchMarketOverview({
            refresh: forceRefresh,
            minTurnover: preferences.minMoverTurnoverLacs,
          }),
          fetchStocksList({ limit: 200 }),
        ]);

        setData(overview);
        if (overview.indices.length > 0 && !overview.indices.some((i) => i.id === selectedIndexId)) {
          setSelectedIndexId(overview.indices[0]!.id);
        }

        const watchSet = new Set(watchlist.map((w) => w.toUpperCase()));
        setWatchlistQuotes(universe.items.filter((item) => watchSet.has(item.symbol)));
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [preferences.minMoverTurnoverLacs, selectedIndexId, watchlist],
  );

  useEffect(() => {
    void loadOverview(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeIndex = useMemo(() => {
    if (!data?.indices.length) return null;
    return data.indices.find((i) => i.id === selectedIndexId) ?? data.indices[0]!;
  }, [data, selectedIndexId]);

  const activeMovers = useMemo(() => {
    if (!data) return [];
    return data.movers[moverTab] ?? [];
  }, [data, moverTab]);

  if (loading && !data) {
    return (
      <LoadingState
        title="Loading Indian Equities Market Overview…"
        subtitle="Retrieving live NIFTY/SENSEX indices, NSE daily Bhavcopy movers, bulk/block deals, and market headlines."
      />
    );
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Market Overview Data Unavailable"
        message={error}
        onRetry={() => void loadOverview(true)}
      />
    );
  }

  if (!data) return null;

  const isIndexUp = (activeIndex?.intradayChange ?? 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Top Market Header + Quick AI Research Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Indian Market Overview
            </h1>
            <Badge variant={data.marketStatus.isOpen ? 'success' : 'muted'}>
              <span
                className={`h-2 w-2 rounded-full ${
                  data.marketStatus.isOpen ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {data.marketStatus.label}
            </Badge>
            {data.bhavcopyMeta && (
              <Badge variant="info" className="font-mono">
                NSE Session: {data.bhavcopyMeta.tradeDate}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.marketStatus.istTimestamp} · {data.marketStatus.note}
            {data.bhavcopyMeta && (
              <span className="ml-2 font-mono text-xs tabular-nums">
                · Breadth: {data.bhavcopyMeta.advancing} Adv / {data.bhavcopyMeta.declining} Dec (
                {data.bhavcopyMeta.totalEquities.toLocaleString('en-IN')} EQ)
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (aiPrompt.trim()) {
                navigate(`/research?q=${encodeURIComponent(aiPrompt.trim())}`);
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ask AI Analyst (e.g. Analyse RELIANCE)..."
              className="h-9 w-64 rounded-md border border-input bg-card px-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
            />
            <Button type="submit" size="sm" disabled={!aiPrompt.trim()}>
              <Bot className="h-3.5 w-3.5" />
              Analyse
            </Button>
          </form>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadOverview(true)}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Market Indices Strip */}
      {data.indices.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.indices.map((idx) => {
            const up = (idx.intradayChange ?? 0) >= 0;
            const selected = activeIndex?.id === idx.id;
            return (
              <button
                key={idx.id}
                type="button"
                onClick={() => setSelectedIndexId(idx.id)}
                className={`rounded-lg border p-4 text-left transition-all ${
                  selected
                    ? 'border-primary bg-card ring-1 ring-primary/30 shadow-sm'
                    : 'border-border bg-card hover:border-primary/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {idx.name}
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {idx.exchange}
                  </span>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xl font-bold tabular-nums text-foreground">
                    {idx.formattedValue}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums ${
                      up
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {up ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    {formatSignedPrice(idx.intradayChange)} ({formatChangePct(idx.intradayChangePct)})
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Intraday vs session open · Updated {formatIsoTimeShort(idx.retrievedAt)}
                </p>
              </button>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="Market Indices Unavailable"
          description="Live Google Finance index data could not be loaded."
          integration="Google Finance (ScrapingDog)"
        />
      )}

      {/* Main Chart + Insights + Watchlist */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" />
                {activeIndex?.name ?? 'Index'} Intraday Trajectory
              </CardTitle>
              <CardDescription>
                Live session tick progression sourced from Google Finance ({activeIndex?.series.length ?? 0} data points)
              </CardDescription>
            </div>
            {data.indices.length > 1 && (
              <div className="flex flex-wrap gap-1">
                {data.indices.map((idx) => (
                  <button
                    key={idx.id}
                    type="button"
                    onClick={() => setSelectedIndexId(idx.id)}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      activeIndex?.id === idx.id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {idx.name}
                  </button>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent className="pt-4">
            {activeIndex && activeIndex.series.length > 0 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activeIndex.series} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="idxGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={isIndexUp ? '#059669' : '#dc2626'}
                          stopOpacity={0.22}
                        />
                        <stop
                          offset="95%"
                          stopColor={isIndexUp ? '#059669' : '#dc2626'}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      minTickGap={36}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                      width={72}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => v.toLocaleString('en-IN')}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => [
                        typeof val === 'number' ? val.toLocaleString('en-IN') : String(val),
                        activeIndex.name,
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke={isIndexUp ? '#059669' : '#dc2626'}
                      strokeWidth={2}
                      fill="url(#idxGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-72 items-center justify-center text-xs text-muted-foreground">
                Intraday series unavailable for selected index.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Column: Insights & Watchlist Preview */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Verified Market Signals</CardTitle>
              <CardDescription>Computed directly from today&apos;s Bhavcopy & NSE deal logs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-3">
              {data.insights.length === 0 ? (
                <p className="text-xs text-muted-foreground">No unusual signals detected yet.</p>
              ) : (
                data.insights.map((ins, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-border/80 bg-muted/30 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">{ins.title}</span>
                      <Badge variant="info">{ins.badge}</Badge>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">{ins.detail}</p>
                    {ins.symbol && (
                      <Link
                        to={`/stocks/${ins.symbol}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Open {ins.symbol} Workspace <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="text-sm">Watchlist Preview</CardTitle>
                <CardDescription>{watchlist.length} tracked symbols</CardDescription>
              </div>
              <Link to="/watchlists" className="text-xs font-medium text-primary hover:underline">
                Manage
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {watchlistQuotes.length === 0 ? (
                <div className="p-4 text-xs text-muted-foreground">
                  Star any stock in Market Movers or Stock Explorer to track it here.
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {watchlistQuotes.slice(0, 5).map((q) => {
                    const up = q.changePct >= 0;
                    return (
                      <Link
                        key={q.symbol}
                        to={`/stocks/${q.symbol}`}
                        className="flex items-center justify-between px-4 py-2.5 hover:bg-accent/50 transition-colors"
                      >
                        <div>
                          <div className="font-mono text-xs font-semibold text-foreground">
                            {q.symbol}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate max-w-[150px]">
                            {q.companyName}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xs font-semibold">{formatInr(q.close)}</div>
                          <div
                            className={`text-[11px] font-medium ${
                              up
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {formatChangePct(q.changePct)}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Market Movers Table + Sector Intelligence */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">NSE Market Movers</CardTitle>
                <CardDescription>
                  Filtered to EQ equities with ≥ ₹{preferences.minMoverTurnoverLacs} Lacs daily turnover
                </CardDescription>
              </div>
              <Link to="/screener" className="text-xs font-medium text-primary hover:underline">
                Full Screener →
              </Link>
            </div>
            <TabsBar
              activeTab={moverTab}
              onChange={setMoverTab}
              tabs={[
                { id: 'gainers', label: 'Top Gainers', count: data.movers.gainers.length },
                { id: 'losers', label: 'Top Losers', count: data.movers.losers.length },
                { id: 'mostActive', label: 'Most Active', count: data.movers.mostActive.length },
                {
                  id: 'unusualDelivery',
                  label: 'High Delivery %',
                  count: data.movers.unusualDelivery.length,
                },
              ]}
            />
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">Symbol</th>
                    <th className="px-4 py-2.5 text-right">Close</th>
                    <th className="px-4 py-2.5 text-right">Change %</th>
                    <th className="px-4 py-2.5 text-right">Volume</th>
                    <th className="px-4 py-2.5 text-right">Turnover</th>
                    <th className="px-4 py-2.5 text-right">Delivery %</th>
                    <th className="px-4 py-2.5 text-center">Watch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {activeMovers.map((row) => {
                    const up = row.changePct >= 0;
                    const starred = isWatchlisted(row.symbol);
                    return (
                      <tr key={row.symbol} className="hover:bg-accent/40 transition-colors">
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/stocks/${row.symbol}`}
                            className="font-mono font-semibold text-primary hover:underline"
                          >
                            {row.symbol}
                          </Link>
                          <div className="text-xs text-muted-foreground truncate max-w-[190px]">
                            {row.companyName}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                          {formatInr(row.close)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                            up
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {formatChangePct(row.changePct)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatCompactNumber(row.volume)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {formatCroresFromLacs(row.turnoverLacs)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {row.deliveryPct !== null ? (
                            <Badge variant={row.deliveryPct >= 60 ? 'success' : 'muted'}>
                              {row.deliveryPct.toFixed(1)}%
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(row.symbol)}
                            aria-label={`Toggle ${row.symbol} watchlist`}
                            className={`rounded p-1 transition-colors ${
                              starred
                                ? 'text-primary bg-primary/10'
                                : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                            }`}
                          >
                            <Bookmark className="h-3.5 w-3.5" fill={starred ? 'currentColor' : 'none'} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Sector Intelligence */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Sector Intelligence</CardTitle>
            <CardDescription>Average daily return across tracked NIFTY universe sectors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {data.sectors.map((sec) => {
              const up = sec.avgChangePct >= 0;
              const widthPct = Math.min(100, Math.max(8, Math.abs(sec.avgChangePct) * 25));
              return (
                <div key={sec.sector} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">{sec.sector}</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        up
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatChangePct(sec.avgChangePct)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${
                        up ? 'bg-emerald-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>
                      {sec.advancing}↑ / {sec.declining}↓ ({sec.stockCount} stocks)
                    </span>
                    <span className="font-mono">
                      Top: {sec.topMoverSymbol} ({formatChangePct(sec.topMoverChangePct)})
                    </span>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Smart Money Activity + Financial News Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Radar className="h-4 w-4 text-primary" />
                Recent Bulk &amp; Block Deals
              </CardTitle>
              <CardDescription>Live disclosures from NSE Bulk &amp; Block archives</CardDescription>
            </div>
            <Link to="/smart-money" className="text-xs font-medium text-primary hover:underline">
              Explore Smart Money →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.smartMoneyPreview.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">
                No recent NSE bulk or block deals found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                      <th className="px-4 py-2 font-medium">Stock / Date</th>
                      <th className="px-4 py-2 font-medium">Client</th>
                      <th className="px-4 py-2 font-medium">Side</th>
                      <th className="px-4 py-2 font-medium text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {data.smartMoneyPreview.slice(0, 6).map((deal, idx) => (
                      <tr key={`${deal.symbol}_${idx}`} className="hover:bg-accent/40">
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/stocks/${deal.symbol}`}
                            className="font-mono font-semibold text-primary hover:underline"
                          >
                            {deal.symbol}
                          </Link>
                          <div className="text-[11px] text-muted-foreground">
                            {deal.category} · {deal.date}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 max-w-[180px] truncate text-foreground">
                          {deal.clientName}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge variant={deal.dealType === 'BUY' ? 'success' : 'danger'}>
                            {deal.dealType}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                          {formatCroresFromInr(deal.valueInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Newspaper className="h-4 w-4 text-primary" />
                Financial News Timeline
              </CardTitle>
              <CardDescription>Live Indian equity headlines via Google News</CardDescription>
            </div>
            <Link to="/news" className="text-xs font-medium text-primary hover:underline">
              News Desk →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 p-0">
            {data.newsPreview.length === 0 ? (
              <div className="p-6 text-xs text-muted-foreground">No headlines returned.</div>
            ) : (
              data.newsPreview.slice(0, 6).map((article) => (
                <a
                  key={article.id}
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block px-4 py-3 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-xs font-semibold leading-snug text-foreground">
                      {article.title}
                    </h4>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">{article.source}</span>
                    <span>·</span>
                    <span>{article.publishedLabel}</span>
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
                </a>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
