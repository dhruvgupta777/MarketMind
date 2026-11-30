import { Bookmark, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStocksList } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { StockEquityQuote } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromLacs,
  formatInr,
} from '@/utils/formatters';

export function WatchlistsPage() {
  const { watchlist, toggleWatchlist } = useWorkspace();
  const [newSymbol, setNewSymbol] = useState('');
  const [quotesMap, setQuotesMap] = useState<Map<string, StockEquityQuote>>(new Map());
  const [tradeDate, setTradeDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadQuotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStocksList({ limit: 200 });
      const map = new Map<string, StockEquityQuote>();
      for (const item of res.items) {
        map.set(item.symbol, item);
      }
      // Also fetch individual symbols not in top 200 by turnover
      const missing = watchlist.filter((s) => !map.has(s));
      for (const sym of missing) {
        const single = await fetchStocksList({ q: sym, limit: 5 });
        const exact = single.items.find((i) => i.symbol === sym);
        if (exact) map.set(sym, exact);
      }
      setQuotesMap(map);
      setTradeDate(res.tradeDate);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [watchlist]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const clean = newSymbol.trim().toUpperCase();
    if (!clean) return;
    if (!watchlist.includes(clean)) {
      toggleWatchlist(clean);
    }
    setNewSymbol('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Bookmark className="h-6 w-6 text-primary" />
            Watchlists
          </h1>
          <p className="text-sm text-muted-foreground">
            Track priority NSE stocks with live Bhavcopy quotes, turnover, and delivery percentages.
          </p>
        </div>

        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <Input
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value.toUpperCase())}
            placeholder="Add NSE symbol (e.g. LT)"
            className="h-9 w-44 font-mono uppercase"
          />
          <Button type="submit" size="sm">
            <Plus className="h-3.5 w-3.5" />
            Add Symbol
          </Button>
        </form>
      </div>

      {loading && quotesMap.size === 0 ? (
        <LoadingState title="Loading Watchlist Quotes…" />
      ) : error && quotesMap.size === 0 ? (
        <ErrorState message={error} onRetry={() => void loadQuotes()} />
      ) : watchlist.length === 0 ? (
        <EmptyState
          title="Your Watchlist Is Empty"
          description="Add any NSE symbol above or click the bookmark button on any stock row to track it here."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tracked Equities ({watchlist.length})</CardTitle>
            <CardDescription>
              Saved locally in browser workspace · Latest NSE session: {tradeDate || '—'}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">Symbol</th>
                    <th className="px-4 py-2.5 text-right">Close</th>
                    <th className="px-4 py-2.5 text-right">Day %</th>
                    <th className="px-4 py-2.5 text-right">Volume</th>
                    <th className="px-4 py-2.5 text-right">Turnover</th>
                    <th className="px-4 py-2.5 text-right">Delivery %</th>
                    <th className="px-4 py-2.5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {watchlist.map((sym) => {
                    const q = quotesMap.get(sym);
                    const up = (q?.changePct ?? 0) >= 0;
                    return (
                      <tr key={sym} className="hover:bg-accent/40">
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/stocks/${sym}`}
                            className="font-mono font-semibold text-primary hover:underline"
                          >
                            {sym}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {q?.companyName ?? 'NSE Listed Equity'}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {q ? formatInr(q.close) : '—'}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                            up
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {q ? formatChangePct(q.changePct) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {q ? formatCompactNumber(q.volume) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                          {q ? formatCroresFromLacs(q.turnoverLacs) : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                          {q?.deliveryPct !== null && q?.deliveryPct !== undefined ? (
                            <Badge variant={q.deliveryPct >= 60 ? 'success' : 'muted'}>
                              {q.deliveryPct.toFixed(1)}%
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(sym)}
                            aria-label={`Remove ${sym}`}
                            className="rounded p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      )}
    </div>
  );
}
