import { Download, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStocksList } from '@/services/marketService';
import type { StockListData } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromLacs,
  formatInr,
} from '@/utils/formatters';

export function StockScreenerPage() {
  const [data, setData] = useState<StockListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sector, setSector] = useState('ALL');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minChange, setMinChange] = useState('');
  const [minDelivery, setMinDelivery] = useState('50');
  const [minTurnover, setMinTurnover] = useState('500');
  const [sort, setSort] = useState<'turnover' | 'changePct' | 'deliveryPct' | 'close'>('deliveryPct');

  const runScreen = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStocksList({
        sector: sector !== 'ALL' ? sector : undefined,
        minPrice: minPrice ? Number(minPrice) : undefined,
        maxPrice: maxPrice ? Number(maxPrice) : undefined,
        minChange: minChange ? Number(minChange) : undefined,
        minDelivery: minDelivery ? Number(minDelivery) : undefined,
        minTurnover: minTurnover ? Number(minTurnover) : undefined,
        sort,
        order: 'desc',
        limit: 100,
      });
      setData(res);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [sector, minPrice, maxPrice, minChange, minDelivery, minTurnover, sort]);

  useEffect(() => {
    void runScreen();
  }, [runScreen]);

  const applyPreset = (preset: 'delivery_accumulation' | 'momentum' | 'liquidity') => {
    setSector('ALL');
    setMinPrice('');
    setMaxPrice('');
    if (preset === 'delivery_accumulation') {
      setMinDelivery('65');
      setMinTurnover('500');
      setMinChange('1');
      setSort('deliveryPct');
    } else if (preset === 'momentum') {
      setMinDelivery('40');
      setMinTurnover('1000');
      setMinChange('3');
      setSort('changePct');
    } else {
      setMinDelivery('');
      setMinTurnover('10000');
      setMinChange('');
      setSort('turnover');
    }
  };

  const resetFilters = () => {
    setSector('ALL');
    setMinPrice('');
    setMaxPrice('');
    setMinChange('');
    setMinDelivery('');
    setMinTurnover('100');
    setSort('turnover');
  };

  const exportCsv = () => {
    if (!data?.items.length) return;
    const header = 'Symbol,Company,Sector,Close,Change%,Volume,TurnoverLacs,Delivery%\n';
    const body = data.items
      .map(
        (i) =>
          `${i.symbol},"${i.companyName}","${i.sector}",${i.close},${i.changePct},${i.volume},${i.turnoverLacs},${i.deliveryPct ?? ''}`,
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `MarketMind-Screener-${data.tradeDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Quantitative Stock Screener</h1>
          <p className="text-sm text-muted-foreground">
            Screen NSE equities across price action, cash turnover, and delivery concentration.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button variant="secondary" size="sm" onClick={exportCsv} disabled={!data?.items.length}>
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Preset Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Screens:</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => applyPreset('delivery_accumulation')}
        >
          High Delivery + Positive Move (≥65%)
        </Button>
        <Button variant="outline" size="sm" onClick={() => applyPreset('momentum')}>
          Strong Momentum (≥+3%, ₹10Cr+)
        </Button>
        <Button variant="outline" size="sm" onClick={() => applyPreset('liquidity')}>
          Institutional Cash Liquidity (₹100Cr+)
        </Button>
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">Sector</label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">All Sectors</option>
              {data?.sectors.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Min Price (₹)
            </label>
            <Input
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="e.g. 100"
              className="h-9"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Max Price (₹)
            </label>
            <Input
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="e.g. 5000"
              className="h-9"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Min Change (%)
            </label>
            <Input
              type="number"
              step="0.5"
              value={minChange}
              onChange={(e) => setMinChange(e.target.value)}
              placeholder="e.g. 1.5"
              className="h-9"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Min Delivery (%)
            </label>
            <Input
              type="number"
              value={minDelivery}
              onChange={(e) => setMinDelivery(e.target.value)}
              placeholder="e.g. 50"
              className="h-9"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Min Turnover (₹ Lacs)
            </label>
            <Input
              type="number"
              value={minTurnover}
              onChange={(e) => setMinTurnover(e.target.value)}
              placeholder="e.g. 500"
              className="h-9"
            />
          </div>
        </CardContent>
      </Card>

      {loading && !data ? (
        <LoadingState title="Running Screener…" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void runScreen()} />
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">
                Screener Results ({data?.matchedCount ?? 0} stocks matched)
              </CardTitle>
              <CardDescription>NSE Bhavcopy session: {data?.tradeDate}</CardDescription>
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label="Sort results by"
              className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="deliveryPct">Sort: Delivery %</option>
              <option value="turnover">Sort: Turnover</option>
              <option value="changePct">Sort: Day Change %</option>
              <option value="close">Sort: Price</option>
            </select>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                    <th className="px-4 py-2.5">Symbol</th>
                    <th className="px-4 py-2.5">Sector</th>
                    <th className="px-4 py-2.5 text-right">Close</th>
                    <th className="px-4 py-2.5 text-right">Day %</th>
                    <th className="px-4 py-2.5 text-right">Volume</th>
                    <th className="px-4 py-2.5 text-right">Turnover</th>
                    <th className="px-4 py-2.5 text-right">Delivery %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data?.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-muted-foreground">
                        No equities match your screener thresholds. Loosen your filters and retry.
                      </td>
                    </tr>
                  ) : (
                    data?.items.map((item) => {
                      const up = item.changePct >= 0;
                      return (
                        <tr key={item.symbol} className="hover:bg-accent/40">
                          <td className="px-4 py-2.5">
                            <Link
                              to={`/stocks/${item.symbol}`}
                              className="font-mono font-semibold text-primary hover:underline"
                            >
                              {item.symbol}
                            </Link>
                            <div className="text-xs text-muted-foreground truncate max-w-[220px]">
                              {item.companyName}
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">
                            {item.sector !== 'Unclassified' ? item.sector : 'NSE EQ'}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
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
