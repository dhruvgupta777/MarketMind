import { Radar, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { TabsBar } from '@/components/ui/tabs';
import { extractApiErrorMessage } from '@/services/api';
import { fetchSmartMoney } from '@/services/marketService';
import type { NseDealRecord, SmartMoneyData } from '@/types/market';
import {
  formatChangePct,
  formatCompactNumber,
  formatCroresFromInr,
  formatCroresFromLacs,
  formatInr,
} from '@/utils/formatters';

type SmartMoneyTab = 'bulk' | 'block' | 'delivery' | 'unusual';

export function SmartMoneyPage() {
  const [tab, setTab] = useState<SmartMoneyTab>('bulk');
  const [symbol, setSymbol] = useState('');
  const [dealType, setDealType] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
  const [minDelivery, setMinDelivery] = useState('55');

  const [data, setData] = useState<SmartMoneyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchSmartMoney({
          symbol: symbol.trim() || undefined,
          dealType,
          minDelivery: minDelivery ? Number(minDelivery) : 55,
          refresh,
        });
        setData(res);
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [symbol, dealType, minDelivery],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData(false);
    }, 200);
    return () => clearTimeout(t);
  }, [loadData]);

  const renderDealsTable = (deals: NseDealRecord[], emptyTitle: string) => {
    if (deals.length === 0) {
      return (
        <EmptyState
          title={emptyTitle}
          description="Try clearing your symbol or BUY/SELL filter to inspect all recent NSE reported transactions."
          integration="NSE Bulk & Block Deals CSV"
        />
      );
    }

    return (
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-medium text-muted-foreground">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Symbol / Security</th>
                  <th className="px-4 py-2.5">Client Name</th>
                  <th className="px-4 py-2.5">Side</th>
                  <th className="px-4 py-2.5 text-right">Quantity</th>
                  <th className="px-4 py-2.5 text-right">Price</th>
                  <th className="px-4 py-2.5 text-right">Est. Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {deals.map((deal, idx) => (
                  <tr key={`${deal.symbol}_${deal.clientName}_${idx}`} className="hover:bg-accent/40">
                    <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">{deal.date}</td>
                    <td className="px-4 py-2.5">
                      <Link
                        to={`/stocks/${deal.symbol}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {deal.symbol}
                      </Link>
                      <div className="text-xs text-muted-foreground truncate max-w-[180px]">
                        {deal.securityName}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 max-w-[260px] text-foreground">{deal.clientName}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={deal.dealType === 'BUY' ? 'success' : 'danger'}>
                        {deal.dealType}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {deal.quantity.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      {formatInr(deal.price)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                      {formatCroresFromInr(deal.valueInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Radar className="h-6 w-6 text-primary" />
            Smart Money &amp; Delivery Intelligence
          </h1>
          <p className="text-sm text-muted-foreground">
            NSE bulk deals, institutional block deals, delivery concentration, and unusual volume/delivery patterns.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh NSE Feeds
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Filter by NSE Symbol
            </label>
            <Input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="e.g., IGIL, RELIANCE..."
              className="h-9 font-mono uppercase"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Transaction Side
            </label>
            <select
              value={dealType}
              onChange={(e) => setDealType(e.target.value as 'ALL' | 'BUY' | 'SELL')}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="ALL">All Sides (Buy &amp; Sell)</option>
              <option value="BUY">BUY Only</option>
              <option value="SELL">SELL Only</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted-foreground">
              Min Delivery % (for Delivery Screener)
            </label>
            <Input
              type="number"
              value={minDelivery}
              onChange={(e) => setMinDelivery(e.target.value)}
              className="h-9 font-mono"
            />
          </div>
        </CardContent>
      </Card>

      {loading && !data ? (
        <LoadingState title="Loading NSE Bulk, Block & Delivery Intelligence…" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void loadData(true)} />
      ) : data ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Reported Bulk Deals</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {data.summary.bulkDealsCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Reported Block Deals</p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {data.summary.blockDealsCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Reported Buy vs Sell Value</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums">
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {formatCroresFromInr(data.summary.totalBuyValueInr)}
                  </span>
                  {' / '}
                  <span className="text-red-600 dark:text-red-400">
                    {formatCroresFromInr(data.summary.totalSellValueInr)}
                  </span>
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">
                  High Delivery Stocks (≥{minDelivery || 55}%)
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {data.summary.highDeliveryCount}
                </p>
              </CardContent>
            </Card>
          </div>

          <p className="rounded-md border border-border bg-muted/40 px-3.5 py-2 text-xs text-muted-foreground">
            {data.summary.methodologyNote}
          </p>

          <TabsBar
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: 'bulk', label: 'Bulk Deals', count: data.bulkDeals.length },
              { id: 'block', label: 'Block Deals', count: data.blockDeals.length },
              {
                id: 'delivery',
                label: 'Delivery Intelligence',
                count: data.deliveryIntelligence.length,
              },
              { id: 'unusual', label: 'Unusual Activity', count: data.unusualActivity.length },
            ]}
          />

          {tab === 'bulk' && renderDealsTable(data.bulkDeals, 'No Matching Bulk Deals')}
          {tab === 'block' && renderDealsTable(data.blockDeals, 'No Matching Block Deals')}

          {tab === 'delivery' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  High Delivery Ratio Equities ({data.summary.tradeDate})
                </CardTitle>
                <CardDescription>
                  Filtered to NSE EQ stocks with ≥₹2.5 Cr cash turnover and ≥{minDelivery || 55}% delivery
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                        <th className="px-4 py-2.5">Symbol</th>
                        <th className="px-4 py-2.5 text-right">Close</th>
                        <th className="px-4 py-2.5 text-right">Day %</th>
                        <th className="px-4 py-2.5 text-right">Total Volume</th>
                        <th className="px-4 py-2.5 text-right">Delivery Qty</th>
                        <th className="px-4 py-2.5 text-right">Delivery %</th>
                        <th className="px-4 py-2.5 text-right">Turnover</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {data.deliveryIntelligence.map((row) => (
                        <tr key={row.symbol} className="hover:bg-accent/40">
                          <td className="px-4 py-2.5">
                            <Link
                              to={`/stocks/${row.symbol}`}
                              className="font-mono font-semibold text-primary hover:underline"
                            >
                              {row.symbol}
                            </Link>
                            <div className="text-xs text-muted-foreground">{row.companyName}</div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatInr(row.close)}
                          </td>
                          <td
                            className={`px-4 py-2.5 text-right font-mono tabular-nums font-semibold ${
                              row.changePct >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {formatChangePct(row.changePct)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatCompactNumber(row.volume)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            {formatCompactNumber(row.deliveryQty)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                            <Badge variant="success">{row.deliveryPct?.toFixed(1)}%</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted-foreground">
                            {formatCroresFromLacs(row.turnoverLacs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {tab === 'unusual' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {data.unusualActivity.length === 0 ? (
                <div className="md:col-span-2">
                  <EmptyState
                    title="No Extreme Volume/Delivery Divergences Matched"
                    description="No stocks met the threshold for extreme delivery concentration + price move or heavy churn."
                  />
                </div>
              ) : (
                data.unusualActivity.map((obs) => (
                  <Card key={obs.symbol}>
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Link
                          to={`/stocks/${obs.symbol}`}
                          className="font-mono text-sm font-bold text-primary hover:underline"
                        >
                          {obs.symbol} · {obs.companyName}
                        </Link>
                        <Badge
                          variant={
                            obs.patternLabel.includes('Low Delivery') ? 'warning' : 'success'
                          }
                        >
                          {obs.patternLabel}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{obs.evidence}</p>
                      <div className="flex flex-wrap gap-3 pt-1 font-mono text-xs tabular-nums text-foreground">
                        <span>Close: {formatInr(obs.close)}</span>
                        <span>Move: {formatChangePct(obs.changePct)}</span>
                        <span>Delivery: {obs.deliveryPct}%</span>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
