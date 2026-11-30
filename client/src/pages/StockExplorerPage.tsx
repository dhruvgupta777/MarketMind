import { ArrowDownUp, Bookmark, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStocksList } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { StockListData } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromLacs,
  formatInr,
} from '@/utils/formatters';

type SortField = 'turnover' | 'changePct' | 'deliveryPct' | 'close' | 'symbol';

export function StockExplorerPage() {
  const { isWatchlisted, toggleWatchlist } = useWorkspace();
  const [data, setData] = useState<StockListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [sector, setSector] = useState('ALL');
  const [sort, setSort] = useState<SortField>('turnover');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  const loadStocks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStocksList({
        q: q.trim() || undefined,
        sector: sector !== 'ALL' ? sector : undefined,
        sort,
        order,
        limit: 100,
      });
      setData(res);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [q, sector, sort, order]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadStocks();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadStocks]);

  const handleSortToggle = (field: SortField) => {
    if (sort === field) {
      setOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSort(field);
      setOrder(field === 'symbol' ? 'asc' : 'desc');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Stock Explorer</h1>
          <p className="text-sm text-muted-foreground">
            Browse and search {data?.totalUniverse.toLocaleString('en-IN') ?? 'all'} NSE EQ equities
            {data?.tradeDate ? ` (Session: ${data.tradeDate})` : ''}.
          </p>
        </div>
        <Link to="/screener">
          <Button variant="secondary" size="sm">
            Open Quantitative Screener →
          </Button>
        </Link>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by NSE symbol (e.g., RELIANCE, TCS) or company name..."
              className="h-9 pl-9 text-sm"
            />
          </div>

          <select
            value={sector}
            onChange={(e) => setSector(e.target.value)}
            aria-label="Filter by sector"
            className="h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground"
          >
            <option value="ALL">All Sectors</option>
            {data?.sectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          <div className="font-mono text-xs text-muted-foreground tabular-nums">
            Showing {data?.items.length ?? 0} of {data?.matchedCount ?? 0} matched
          </div>
        </CardContent>
      </Card>

      {loading && !data ? (
        <LoadingState title="Loading NSE Equity Universe…" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void loadStocks()} />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Equities Directory</CardTitle>
            <CardDescription>Click any symbol to open its full Company Research workspace</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('symbol')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Symbol / Company <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5">Sector</th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('close')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Close <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('changePct')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Day % <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">Volume</th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('turnover')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Turnover <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortToggle('deliveryPct')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Delivery % <ArrowDownUp className="h-3 w-3" />
                      </button>
                    </th>
                    <th className="px-4 py-2.5 text-center">Watch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data?.items.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs text-muted-foreground">
                        No equities match your search criteria.
                      </td>
                    </tr>
                  ) : (
                    data?.items.map((item) => {
                      const up = item.changePct >= 0;
                      const starred = isWatchlisted(item.symbol);
                      return (
                        <tr key={item.symbol} className="hover:bg-accent/40 transition-colors">
                          <td className="px-4 py-2.5">
                            <Link
                              to={`/stocks/${item.symbol}`}
                              className="font-mono font-semibold text-primary hover:underline"
                            >
                              {item.symbol}
                            </Link>
                            <div className="text-xs text-muted-foreground truncate max-w-[240px]">
                              {item.companyName}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {item.sector !== 'Unclassified' ? item.sector : 'NSE EQ'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                            {formatInr(item.close)}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                              up
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {formatChangePct(item.changePct)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                            {formatCompactNumber(item.volume)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                            {formatCroresFromLacs(item.turnoverLacs)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {item.deliveryPct !== null ? (
                              <Badge variant={item.deliveryPct >= 60 ? 'success' : 'muted'}>
                                {item.deliveryPct.toFixed(1)}%
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => toggleWatchlist(item.symbol)}
                              aria-label={`Toggle ${item.symbol} watchlist`}
                              className={`rounded p-1.5 transition-colors ${
                                starred
                                  ? 'text-primary bg-primary/10'
                                  : 'text-muted-foreground hover:bg-accent'
                              }`}
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                fill={starred ? 'currentColor' : 'none'}
                              />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
