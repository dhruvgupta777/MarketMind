import { Bell, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/stateViews';
import { fetchStocksList } from '@/services/marketService';
import { useWorkspace, type PriceAlertRule } from '@/store/WorkspaceContext';
import type { StockEquityQuote } from '@/types/market';
import { formatInr } from '@/utils/formatters';

export function AlertsPage() {
  const { alerts, addAlert, toggleAlert, removeAlert } = useWorkspace();
  const [symbol, setSymbol] = useState('RELIANCE');
  const [condition, setCondition] = useState<PriceAlertRule['condition']>('PRICE_ABOVE');
  const [threshold, setThreshold] = useState('1400');
  const [quotesMap, setQuotesMap] = useState<Map<string, StockEquityQuote>>(new Map());

  const loadQuotes = useCallback(async () => {
    if (alerts.length === 0) return;
    try {
      const res = await fetchStocksList({ limit: 200 });
      const map = new Map<string, StockEquityQuote>();
      for (const item of res.items) map.set(item.symbol, item);
      setQuotesMap(map);
    } catch {
      // Non-blocking evaluation
    }
  }, [alerts.length]);

  useEffect(() => {
    void loadQuotes();
  }, [loadQuotes]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = Number(threshold);
    if (!symbol.trim() || !Number.isFinite(val) || val <= 0) return;
    addAlert(symbol.trim().toUpperCase(), condition, val);
    setThreshold('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Bell className="h-6 w-6 text-primary" />
          Price &amp; Unusual Activity Alerts
        </h1>
        <p className="text-sm text-muted-foreground">
          Define price breakout or high-delivery alerts evaluated against latest NSE Bhavcopy values.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Create Alert Rule</CardTitle>
          <CardDescription>Evaluated live when you open Alerts or Market Overview</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="Symbol (e.g. RELIANCE)"
              className="h-9 font-mono uppercase"
              required
            />
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as PriceAlertRule['condition'])}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="PRICE_ABOVE">Close Price ≥ ₹</option>
              <option value="PRICE_BELOW">Close Price ≤ ₹</option>
              <option value="DELIVERY_ABOVE">Delivery % ≥</option>
            </select>
            <Input
              type="number"
              step="0.1"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              placeholder="Threshold value"
              className="h-9 font-mono"
              required
            />
            <Button type="submit" size="sm" className="h-9">
              <Plus className="h-3.5 w-3.5" />
              Create Alert
            </Button>
          </form>
        </CardContent>
      </Card>

      {alerts.length === 0 ? (
        <EmptyState
          title="No Alerts Configured"
          description="Add a price or delivery concentration rule above to monitor NSE symbols."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border/70 p-0">
            {alerts.map((a) => {
              const live = quotesMap.get(a.symbol);
              let triggered = false;
              if (live && a.active) {
                if (a.condition === 'PRICE_ABOVE') triggered = live.close >= a.threshold;
                if (a.condition === 'PRICE_BELOW') triggered = live.close <= a.threshold;
                if (a.condition === 'DELIVERY_ABOVE') {
                  triggered = (live.deliveryPct ?? 0) >= a.threshold;
                }
              }

              return (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/stocks/${a.symbol}`}
                        className="font-mono text-sm font-bold text-primary hover:underline"
                      >
                        {a.symbol}
                      </Link>
                      <span className="text-xs text-foreground">
                        {a.condition === 'PRICE_ABOVE'
                          ? `Price ≥ ${formatInr(a.threshold)}`
                          : a.condition === 'PRICE_BELOW'
                            ? `Price ≤ ${formatInr(a.threshold)}`
                            : `Delivery ≥ ${a.threshold}%`}
                      </span>
                      {!a.active ? (
                        <Badge variant="muted">Paused</Badge>
                      ) : triggered ? (
                        <Badge variant="success">Triggered</Badge>
                      ) : (
                        <Badge variant="info">Watching</Badge>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Current: {live ? `${formatInr(live.close)} · Delivery ${live.deliveryPct ?? '—'}%` : 'Checking…'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => toggleAlert(a.id)}>
                      {a.active ? 'Pause' : 'Resume'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => removeAlert(a.id)}
                      aria-label="Delete alert"
                      className="rounded p-1.5 text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
