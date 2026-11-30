import { ExternalLink, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchNewsFeed, fetchSmartMoney } from '@/services/marketService';
import type { NormalizedNewsArticle, SmartMoneyData } from '@/types/market';
import { formatChangePct, formatCroresFromLacs, formatInr } from '@/utils/formatters';

export function RiskIntelligencePage() {
  const [smartMoney, setSmartMoney] = useState<SmartMoneyData | null>(null);
  const [governanceNews, setGovernanceNews] = useState<NormalizedNewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRisks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sm, news] = await Promise.all([
        fetchSmartMoney({ minDelivery: 20, minTurnover: 500 }),
        fetchNewsFeed({
          q: 'SEBI penalty OR auditor resignation OR promoter pledge India stock',
          results: 10,
        }),
      ]);
      setSmartMoney(sm);
      setGovernanceNews(news.articles);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRisks();
  }, [loadRisks]);

  if (loading && !smartMoney) {
    return <LoadingState title="Scanning Market & Governance Risk Signals…" />;
  }

  if (error && !smartMoney) {
    return <ErrorState message={error} onRetry={() => void loadRisks()} />;
  }

  const churnAlerts = (smartMoney?.unusualActivity ?? []).filter((u) =>
    u.patternLabel.includes('Low Delivery'),
  );
  const heavySellingMoves = (smartMoney?.unusualActivity ?? []).filter(
    (u) => u.changePct < -1.5 && (u.deliveryPct ?? 0) >= 60,
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <ShieldAlert className="h-6 w-6 text-primary" />
          Risk &amp; Red-Flag Intelligence
        </h1>
        <p className="text-sm text-muted-foreground">
          Evidence-backed market churn anomalies, high-delivery selloffs, and regulatory/governance news alerts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quantitative Trading &amp; Delivery Flags</CardTitle>
            <CardDescription>Derived from live NSE Bhavcopy delivery &amp; turnover thresholds</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {[...heavySellingMoves, ...churnAlerts].length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No extreme single-day turnover/delivery anomalies detected in today&apos;s session.
              </p>
            ) : (
              [...heavySellingMoves, ...churnAlerts].map((item) => (
                <div key={item.symbol} className="rounded-md border border-border p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/stocks/${item.symbol}`}
                      className="font-mono text-sm font-bold text-primary hover:underline"
                    >
                      {item.symbol} · {item.companyName}
                    </Link>
                    <Badge variant="warning">{item.patternLabel}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{item.evidence}</p>
                  <div className="flex flex-wrap gap-3 font-mono text-xs tabular-nums">
                    <span>Close: {formatInr(item.close)}</span>
                    <span>Day: {formatChangePct(item.changePct)}</span>
                    <span>Turnover: {formatCroresFromLacs(item.turnoverLacs)}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Regulatory, Promoter &amp; Governance Headlines
            </CardTitle>
            <CardDescription>Live Google News scan for SEBI actions, pledges, and audit events</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 p-0">
            {governanceNews.length === 0 ? (
              <div className="p-5 text-xs text-muted-foreground">No headlines returned.</div>
            ) : (
              governanceNews.map((n) => (
                <a
                  key={n.id}
                  href={n.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block p-4 hover:bg-accent/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-foreground">{n.title}</p>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{n.source}</span>
                    <span>·</span>
                    <span>{n.publishedLabel}</span>
                    <Badge variant={n.sentiment === 'Negative' ? 'danger' : 'muted'}>
                      {n.sentiment}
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
