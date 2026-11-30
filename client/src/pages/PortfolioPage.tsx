import { Briefcase, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStocksList } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { StockEquityQuote } from '@/types/market';
import { formatChangePct, formatInr } from '@/utils/formatters';

export function PortfolioPage() {
  const { portfolio, addPortfolioHolding, removePortfolioHolding } = useWorkspace();
  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState('');
  const [avgPrice, setAvgPrice] = useState('');
  const [quotesMap, setQuotesMap] = useState<Map<string, StockEquityQuote>>(new Map());
  const [error, setError] = useState<string | null>(null);

  const loadPrices = useCallback(async () => {
    if (portfolio.length === 0) return;
    setError(null);
    try {
      const res = await fetchStocksList({ limit: 200 });
      const map = new Map<string, StockEquityQuote>();
      for (const item of res.items) map.set(item.symbol, item);

      const missing = portfolio.map((p) => p.symbol).filter((s) => !map.has(s));
      for (const sym of new Set(missing)) {
        const single = await fetchStocksList({ q: sym, limit: 5 });
        const exact = single.items.find((i) => i.symbol === sym);
        if (exact) map.set(sym, exact);
      }
      setQuotesMap(map);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    }
  }, [portfolio]);

  useEffect(() => {
    void loadPrices();
  }, [loadPrices]);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const q = Number(quantity);
    const p = Number(avgPrice);
    if (!symbol.trim() || !Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p <= 0) return;
    addPortfolioHolding(symbol.trim().toUpperCase(), q, p);
    setSymbol('');
    setQuantity('');
    setAvgPrice('');
  };

  let totalCost = 0;
  let totalMarketValue = 0;

  const rows = portfolio.map((h) => {
    const live = quotesMap.get(h.symbol);
    const ltp = live?.close ?? h.avgBuyPrice;
    const cost = h.quantity * h.avgBuyPrice;
    const value = h.quantity * ltp;
    const pnl = value - cost;
    const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
    totalCost += cost;
    totalMarketValue += value;
    return { ...h, ltp, cost, value, pnl, pnlPct, hasLivePrice: Boolean(live) };
  });

  const totalPnl = totalMarketValue - totalCost;
  const totalPnlPct = totalCost > 0 ? (totalPnl / totalCost) * 100 : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Briefcase className="h-6 w-6 text-primary" />
          Portfolio Tracker
        </h1>
        <p className="text-sm text-muted-foreground">
          Track NSE holdings marked-to-market against latest Bhavcopy close prices.
        </p>
      </div>

      {/* Add Position Form */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Add Equity Position</CardTitle>
          <CardDescription>Stored locally in browser storage until MongoDB persistence is enabled</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="NSE Symbol (e.g. RELIANCE)"
              className="h-9 font-mono uppercase"
              required
            />
            <Input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Quantity"
              className="h-9 font-mono"
              required
            />
            <Input
              type="number"
              min="0.01"
              step="0.05"
              value={avgPrice}
              onChange={(e) => setAvgPrice(e.target.value)}
              placeholder="Avg Buy Price (₹)"
              className="h-9 font-mono"
              required
            />
            <Button type="submit" size="sm" className="h-9">
              <Plus className="h-3.5 w-3.5" />
              Add Position
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && <ErrorState message={error} onRetry={() => void loadPrices()} />}

      {rows.length === 0 ? (
        <EmptyState
          title="No Portfolio Holdings Yet"
          description="Add your NSE positions above to calculate live portfolio value and unrealized P&L."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Invested Capital</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatInr(totalCost)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Current Value</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {formatInr(totalMarketValue)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Total Unrealized P&amp;L</p>
                <p
                  className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                    totalPnl >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {formatInr(totalPnl)} ({formatChangePct(totalPnlPct)})
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                      <th className="px-4 py-2.5">Symbol</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Avg Buy</th>
                      <th className="px-4 py-2.5 text-right">NSE Close</th>
                      <th className="px-4 py-2.5 text-right">Market Value</th>
                      <th className="px-4 py-2.5 text-right">Unrealized P&amp;L</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-mono tabular-nums">
                    {rows.map((r) => (
                      <tr key={r.id} className="hover:bg-accent/40">
                        <td className="px-4 py-2.5">
                          <Link
                            to={`/stocks/${r.symbol}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {r.symbol}
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-right">{r.quantity}</td>
                        <td className="px-4 py-2.5 text-right">{formatInr(r.avgBuyPrice)}</td>
                        <td className="px-4 py-2.5 text-right">
                          {r.hasLivePrice ? formatInr(r.ltp) : 'Pending'}
                        </td>
                        <td className="px-4 py-2.5 text-right">{formatInr(r.value)}</td>
                        <td
                          className={`px-4 py-2.5 text-right font-semibold ${
                            r.pnl >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {formatInr(r.pnl)} ({formatChangePct(r.pnlPct)})
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => removePortfolioHolding(r.id)}
                            aria-label={`Remove ${r.symbol} holding`}
                            className="rounded p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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
  );
}
