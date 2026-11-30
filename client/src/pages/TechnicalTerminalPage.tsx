import { ExternalLink, Search } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { KLineTechnicalChart } from '@/components/KLineTechnicalChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchTechnicalAnalysis } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { TechnicalAnalysisData } from '@/types/market';
import { formatInr, formatIsoTimeShort } from '@/utils/formatters';

const QUICK_TICKERS = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'SBIN', 'ITC', 'LT'];

export function TechnicalTerminalPage() {
  const { preferences } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSymbol = (searchParams.get('symbol') || 'RELIANCE').toUpperCase();

  const [symbol, setSymbol] = useState(initialSymbol);
  const [inputSymbol, setInputSymbol] = useState(initialSymbol);
  const [timeframe, setTimeframe] = useState<'1D' | '1M' | '3M'>(preferences.defaultTimeframe);
  const [data, setData] = useState<TechnicalAnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTechnical = useCallback(async (sym: string, tf: '1D' | '1M' | '3M') => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchTechnicalAnalysis(sym, tf);
      setData(res);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTechnical(symbol, timeframe);
  }, [symbol, timeframe, loadTechnical]);

  const selectSymbol = (next: string) => {
    const clean = next.trim().toUpperCase();
    if (!clean) return;
    setSymbol(clean);
    setInputSymbol(clean);
    setSearchParams({ symbol: clean });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    selectSymbol(inputSymbol);
  };

  return (
    <div className="space-y-5">
      {/* Header + Quick Ticker Switcher */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Technical Analysis Terminal</h1>
          <p className="text-sm text-muted-foreground">
            Interactive candlesticks, indicators, algorithmic support/resistance, drawing tools, and event markers.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={inputSymbol}
              onChange={(e) => setInputSymbol(e.target.value.toUpperCase())}
              placeholder="NSE Symbol (e.g. TCS)"
              className="h-9 w-44 pl-8 font-mono uppercase"
            />
          </div>
          <Button type="submit" size="sm">
            Load Chart
          </Button>
          <Link to={`/stocks/${symbol}`}>
            <Button variant="secondary" size="sm">
              Company Dossier →
            </Button>
          </Link>
        </form>
      </div>

      {/* Quick Symbol Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_TICKERS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => selectSymbol(t)}
            className={`rounded-md border px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
              symbol === t
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <LoadingState
          title={`Loading ${symbol} (${timeframe}) OHLCV Bars & Indicators…`}
          subtitle="Fetching real NSE Bhavcopy daily bars / Google Finance intraday ticks and computing technical levels."
        />
      ) : error && !data ? (
        <ErrorState
          title={`Unable to load chart for ${symbol}`}
          message={error}
          onRetry={() => void loadTechnical(symbol, timeframe)}
        />
      ) : data ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">{data.companyName}</span>
              <Badge variant="info" className="font-mono">
                {data.symbol}
              </Badge>
              <span>{data.meta.source}</span>
            </div>
            <span className="font-mono">Updated {formatIsoTimeShort(data.meta.retrievedAt)}</span>
          </div>

          <KLineTechnicalChart
            symbol={data.symbol}
            timeframe={timeframe}
            bars={data.bars}
            supportResistance={data.supportResistance}
            markers={data.markers}
            onTimeframeChange={(tf) => setTimeframe(tf)}
            height={520}
          />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* Calculated Technical Readings */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Calculated Indicator Snapshot</CardTitle>
                <CardDescription>Computed server-side from real retrieved OHLCV bars</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <dl className="divide-y divide-border/70 text-[13px]">
                  {[
                    ['Last Close', formatInr(data.latestIndicators.close)],
                    ['SMA (10) / SMA (20)', `${formatInr(data.latestIndicators.sma10)} / ${formatInr(data.latestIndicators.sma20)}`],
                    ['EMA (12) / EMA (26)', `${formatInr(data.latestIndicators.ema12)} / ${formatInr(data.latestIndicators.ema26)}`],
                    [
                      'RSI (14)',
                      data.latestIndicators.rsi14 !== null
                        ? `${data.latestIndicators.rsi14} · ${data.latestIndicators.rsiSignal}`
                        : data.latestIndicators.rsiSignal,
                    ],
                    [
                      'MACD / Signal',
                      data.latestIndicators.macd !== null
                        ? `${data.latestIndicators.macd} / ${data.latestIndicators.macdSignal ?? '—'}`
                        : 'Requires >26 bars (try 3M)',
                    ],
                    [
                      'Bollinger (20, 2)',
                      data.latestIndicators.bollingerUpper !== null
                        ? `${formatInr(data.latestIndicators.bollingerLower)} – ${formatInr(data.latestIndicators.bollingerUpper)}`
                        : 'Requires ≥20 bars',
                    ],
                    ['Trend State', data.latestIndicators.trendSignal],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-2 px-4 py-2.5">
                      <dt className="text-xs text-muted-foreground">{k}</dt>
                      <dd className="text-right font-mono text-xs font-semibold tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>

            {/* Support & Resistance Levels */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Support &amp; Resistance Levels</CardTitle>
                <CardDescription>Pivot highs &amp; lows clustered within 1.2% tolerance</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {data.supportResistance.length === 0 ? (
                  <div className="p-5 text-xs text-muted-foreground">
                    Insufficient bars to compute pivot zones.
                  </div>
                ) : (
                  <div className="divide-y divide-border/70">
                    {data.supportResistance.map((lvl, idx) => (
                      <div key={idx} className="flex items-center justify-between px-4 py-2.5">
                        <Badge variant={lvl.type === 'Support' ? 'success' : 'danger'}>
                          {lvl.type}
                        </Badge>
                        <span className="font-mono text-sm font-semibold tabular-nums">
                          {formatInr(lvl.price)}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {lvl.touches} touch{lvl.touches > 1 ? 'es' : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Chart Event Markers */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Chart Event Markers</CardTitle>
                <CardDescription>Bulk deals, block deals, and dated news plotted on canvas</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border/70 p-0">
                {data.markers.length === 0 ? (
                  <div className="p-5 text-xs text-muted-foreground">
                    No bulk deals, block deals, or headline events matched for {data.symbol}.
                  </div>
                ) : (
                  data.markers.map((m) => (
                    <div key={m.id} className="p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            m.type === 'BLOCK_DEAL'
                              ? 'info'
                              : m.type === 'BULK_DEAL'
                                ? 'warning'
                                : 'muted'
                          }
                        >
                          {m.type.replace('_', ' ')}
                        </Badge>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {m.dateLabel}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-foreground">{m.title}</p>
                      <p className="text-xs text-muted-foreground">{m.detail}</p>
                      {m.url && (
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                        >
                          Read source <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
