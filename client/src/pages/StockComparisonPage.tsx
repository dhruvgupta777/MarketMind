import { GitCompare, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStockComparison } from '@/services/marketService';
import type { CompanyDossierData } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromInr,
  formatCroresFromLacs,
  formatInr,
} from '@/utils/formatters';

export function StockComparisonPage() {
  const [symbolsInput, setSymbolsInput] = useState('TCS, INFY, WIPRO');
  const [dossiers, setDossiers] = useState<CompanyDossierData[]>([]);
  const [failures, setFailures] = useState<Array<{ symbol: string; message: string }>>([]);
  const [selectedSymbols, setSelectedSymbols] = useState(['TCS', 'INFY', 'WIPRO']);
  const [symbolDraft, setSymbolDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadComparison = useCallback(async (raw: string) => {
    const symbols = Array.from(
      new Set(
        raw
          .split(',')
          .map((s) => s.replace(/[^A-Za-z0-9._&-]/g, ''))
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean),
      ),
    ).slice(0, 4);

    if (symbols.length === 0) {
      setDossiers([]);
      setFailures([]);
      setSelectedSymbols([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await fetchStockComparison(symbols);
      setDossiers(result.items);
      setFailures(result.failures);
      setSelectedSymbols(result.symbols);
      setSymbolsInput(result.symbols.join(', '));
      if (result.items.length === 0) {
        setError('No comparison data was returned for the selected symbols.');
      }
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadComparison('TCS, INFY, WIPRO');
  }, [loadComparison]);

  const handleCompare = (e: FormEvent) => {
    e.preventDefault();
    void loadComparison(symbolsInput);
  };

  const removeSymbol = (symbol: string) => {
    const next = selectedSymbols.filter((item) => item !== symbol);
    setSelectedSymbols(next);
    setSymbolsInput(next.join(', '));
    void loadComparison(next.join(','));
  };

  const addSymbol = (e: FormEvent) => {
    e.preventDefault();
    const symbol = symbolDraft.replace(/[^A-Za-z0-9._&-]/g, '').trim().toUpperCase();
    if (!symbol || selectedSymbols.includes(symbol)) {
      setSymbolDraft('');
      return;
    }
    if (selectedSymbols.length >= 4) {
      setError('You can compare up to 4 NSE symbols at once.');
      setSymbolDraft('');
      return;
    }
    const next = [...selectedSymbols, symbol];
    setSelectedSymbols(next);
    setSymbolsInput(next.join(', '));
    setSymbolDraft('');
    void loadComparison(next.join(','));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stock Comparison</h1>
          <p className="text-sm text-muted-foreground">
            Compare up to 4 NSE equities side-by-side across price action, delivery concentration, financials, and technical momentum.
          </p>
        </div>
        <form onSubmit={handleCompare} className="flex items-center gap-2">
          <Input
            value={symbolsInput}
            onChange={(e) => setSymbolsInput(e.target.value)}
            placeholder="Comma-separated symbols (e.g. TCS, INFY)"
            className="h-9 w-64 font-mono uppercase"
          />
          <Button type="submit" size="sm">
            <GitCompare className="h-3.5 w-3.5" />
            Compare
          </Button>
        </form>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          {selectedSymbols.map((symbol) => (
            <Badge key={symbol} variant="muted" className="gap-1 pr-1 font-mono">
              {symbol}
              <button
                type="button"
                onClick={() => removeSymbol(symbol)}
                className="rounded p-0.5 hover:bg-accent"
                aria-label={`Remove ${symbol}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          {selectedSymbols.length < 4 && (
            <form onSubmit={addSymbol} className="flex items-center gap-2">
              <Input
                value={symbolDraft}
                onChange={(e) => setSymbolDraft(e.target.value)}
                placeholder="Add symbol"
                className="h-8 w-28 font-mono uppercase"
                aria-label="Add stock symbol"
              />
              <Button type="submit" variant="secondary" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      {loading && dossiers.length === 0 ? (
        <LoadingState title="Comparing selected NSE equities…" />
      ) : error && dossiers.length === 0 ? (
        <ErrorState message={error} onRetry={() => void loadComparison(symbolsInput)} />
      ) : (
        <>
          {failures.length > 0 && (
            <Card>
              <CardContent className="space-y-1 p-3 text-xs text-red-600 dark:text-red-400">
                {failures.map((failure) => (
                  <div key={failure.symbol}>
                    {failure.symbol}: {failure.message}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          {error && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
          <Card>
          <CardHeader>
            <CardTitle className="text-base">Side-by-Side Equity Matrix</CardTitle>
            <CardDescription>Live NSE Bhavcopy + Google Finance + Technical Metrics</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-3">Metric</th>
                    {dossiers.map((d) => (
                      <th key={d.symbol} className="px-4 py-3 text-right">
                        <Link
                          to={`/stocks/${d.symbol}`}
                          className="font-mono text-sm font-bold text-primary hover:underline"
                        >
                          {d.symbol}
                        </Link>
                        <div className="text-[11px] font-normal text-muted-foreground truncate max-w-[160px] ml-auto">
                          {d.companyName}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                  {[
                    {
                      label: 'Sector',
                      render: (d: CompanyDossierData) => (
                        <span className="font-sans text-xs">{d.sector}</span>
                      ),
                    },
                    {
                      label: 'Current / Close Price',
                      render: (d: CompanyDossierData) => formatInr(d.quote.currentPrice),
                    },
                    {
                      label: 'Daily Change %',
                      render: (d: CompanyDossierData) => (
                        <span
                          className={
                            (d.quote.changePct ?? 0) >= 0
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-red-600 dark:text-red-400 font-semibold'
                          }
                        >
                          {formatChangePct(d.quote.changePct)}
                        </span>
                      ),
                    },
                    {
                      label: 'Turnover',
                      render: (d: CompanyDossierData) => formatCroresFromLacs(d.quote.turnoverLacs),
                    },
                    {
                      label: 'Traded Volume',
                      render: (d: CompanyDossierData) => formatCompactNumber(d.quote.volume),
                    },
                    {
                      label: 'Delivery %',
                      render: (d: CompanyDossierData) =>
                        d.quote.deliveryPct !== null ? `${d.quote.deliveryPct}%` : '—',
                    },
                    {
                      label: 'Latest Quarterly Revenue',
                      render: (d: CompanyDossierData) =>
                        formatCroresFromInr(d.financials.quarterly[0]?.revenue?.value),
                    },
                    {
                      label: 'Latest Quarterly Net Profit',
                      render: (d: CompanyDossierData) =>
                        formatCroresFromInr(d.financials.quarterly[0]?.netIncome?.value),
                    },
                    {
                      label: 'Net Profit Margin',
                      render: (d: CompanyDossierData) => {
                        const m = d.financials.quarterly[0]?.netProfitMargin?.value;
                        return m !== null && m !== undefined ? `${m.toFixed(2)}%` : '—';
                      },
                    },
                    {
                      label: 'RSI (14)',
                      render: (d: CompanyDossierData) =>
                        d.technical?.latestIndicators.rsi14 ?? '—',
                    },
                    {
                      label: 'Trend vs SMA(20)',
                      render: (d: CompanyDossierData) => (
                        <Badge variant="muted" className="font-sans">
                          {d.technical?.latestIndicators.trendSignal ?? '—'}
                        </Badge>
                      ),
                    },
                    {
                      label: 'Risk Flags',
                      render: (d: CompanyDossierData) => d.riskFlags.length,
                    },
                  ].map((row) => (
                    <tr key={row.label} className="hover:bg-accent/40">
                      <td className="px-4 py-2.5 font-sans text-xs font-medium text-muted-foreground">
                        {row.label}
                      </td>
                      {dossiers.map((d) => (
                        <td key={`${row.label}_${d.symbol}`} className="px-4 py-2.5 text-right">
                          {row.render(d)}
                        </td>
                      ))}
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
  );
}
