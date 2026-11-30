import { CheckCircle2, RefreshCw, Search, ServerCog, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import {
  fetchIntegrationRegistry,
  fetchSystemHealth,
  testScrapingDogConnection,
} from '@/services/systemService';
import type {
  PrimaryIntegrationStatus,
  RegistryResponse,
  SystemHealthResponse,
} from '@/types/system';
import {
  formatDurationSeconds,
  formatIntegrationStatusLabel,
  formatProviderLabel,
  formatUptime,
} from '@/utils/formatters';

function getStatusBadgeVariant(status: PrimaryIntegrationStatus) {
  switch (status) {
    case 'integrated':
      return 'success' as const;
    case 'tested':
      return 'info' as const;
    case 'failed':
      return 'danger' as const;
    case 'implemented':
    case 'configured':
      return 'warning' as const;
    default:
      return 'muted' as const;
  }
}

export function SystemStatusPage() {
  const [health, setHealth] = useState<SystemHealthResponse | null>(null);
  const [registry, setRegistry] = useState<RegistryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [testingSd, setTestingSd] = useState(false);
  const [sdProbeResult, setSdProbeResult] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PrimaryIntegrationStatus | 'all'>('all');

  const loadDiagnostics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, r] = await Promise.all([fetchSystemHealth(), fetchIntegrationRegistry()]);
      setHealth(h);
      setRegistry(r);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  const handleTestScrapingDog = async () => {
    setTestingSd(true);
    setSdProbeResult(null);
    try {
      const res = await testScrapingDogConnection();
      setSdProbeResult(
        `Reachable (${res.latencyMs}ms) · Pack: ${res.account.pack} · Used: ${res.account.requestUsed ?? 0} / ${res.account.requestLimit ?? '—'} · Concurrency: ${res.account.concurrencyLimit ?? '—'}`,
      );
      await loadDiagnostics();
    } catch (err) {
      setSdProbeResult(`Failed: ${extractApiErrorMessage(err)}`);
    } finally {
      setTestingSd(false);
    }
  };

  const filteredItems = useMemo(() => {
    const items = registry?.items ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.name} ${item.endpointOrTarget} ${item.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [registry, search, statusFilter]);

  if (loading && !health) return <LoadingState title="Running System Diagnostics…" />;
  if (error && !health) return <ErrorState message={error} onRetry={() => void loadDiagnostics()} />;
  if (!health) return null;

  const sd = health.integrations.scrapingdog;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link to="/settings" className="hover:underline">
              Settings
            </Link>
            <span>/</span>
            <span>System Status</span>
          </div>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold tracking-tight">
            <ServerCog className="h-6 w-6 text-primary" />
            Developer System Status &amp; Diagnostics
          </h1>
          <p className="text-sm text-muted-foreground">
            Truthful backend checks distinguishing configured credentials, tested endpoints, and active feature integrations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleTestScrapingDog()}
            disabled={testingSd}
          >
            {testingSd ? 'Testing ScrapingDog…' : 'Test ScrapingDog Account'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void loadDiagnostics()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {sdProbeResult && (
        <div className="rounded-md border border-border bg-card px-4 py-2.5 text-xs font-mono text-foreground">
          {sdProbeResult}
        </div>
      )}

      {/* Honest Diagnostics Checklist */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Infrastructure &amp; Persistence Checks</CardTitle>
            <CardDescription>
              Express uptime {formatUptime(health.uptimeSeconds)} · Environment: {health.environment}
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/60 p-0">
            {[
              { label: health.diagnostics.backend, ok: true },
              { label: health.diagnostics.mongodb, ok: health.database.connected },
              { label: health.diagnostics.redis, ok: health.redis.connected },
              { label: health.diagnostics.scrapingdog, ok: sd.configured },
              { label: health.diagnostics.gemini, ok: health.gemini.configured },
            ].map((row, idx) => (
              <div key={idx} className="flex items-center gap-2.5 px-4 py-3 text-xs">
                {row.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 shrink-0 text-amber-600" />
                )}
                <span className="text-foreground">{row.label}</span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">ScrapingDog Cache, Credits &amp; Errors</CardTitle>
            <CardDescription>Session telemetry &amp; recent integration errors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Live / Cached / Failed Calls</span>
              <span className="font-mono tabular-nums font-semibold">
                {sd.credits.liveCalls} / {sd.credits.cachedCalls} / {sd.credits.failedCalls}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Estimated Session Credits</span>
              <span className="font-mono tabular-nums font-semibold">
                {sd.credits.totalEstimatedCredits}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">In-Memory Cache</span>
              <span className="font-mono tabular-nums">
                {sd.cache.entries} / {sd.cache.maxEntries} (Hit rate {(sd.cache.hitRate * 100).toFixed(0)}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Rate Limit / Concurrency</span>
              <span className="font-mono tabular-nums">
                {sd.rateLimiter.requestsPerSecond}/s · max {sd.rateLimiter.maxConcurrent}
              </span>
            </div>

            {sd.credits.recentErrors.length > 0 && (
              <div className="mt-3 rounded border border-red-500/30 bg-red-500/5 p-2.5 space-y-1">
                <p className="font-semibold text-red-700 dark:text-red-300">
                  Recent Integration Errors ({sd.credits.recentErrors.length})
                </p>
                {sd.credits.recentErrors.slice(0, 3).map((e, i) => (
                  <p key={i} className="font-mono text-[11px] text-muted-foreground">
                    [{e.endpointId}] {e.statusCode ?? e.errorCode}: {e.errorMessage}
                  </p>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Audited API Registry */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Audited API Registry ({registry?.summary.totalIntegrations ?? 0} Integrations)
              </CardTitle>
              <CardDescription>
                Integrated: {registry?.summary.integratedCount ?? 0} · Tested:{' '}
                {registry?.summary.testedCount ?? 0} · Failed: {registry?.summary.failedCount ?? 0}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter registry..."
                  className="h-8 w-52 pl-8 text-xs"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as PrimaryIntegrationStatus | 'all')
                }
                aria-label="Filter registry by status"
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="integrated">Integrated</option>
                <option value="tested">Tested</option>
                <option value="implemented">Implemented</option>
                <option value="failed">Failed</option>
                <option value="registered">Registered</option>
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Integration</th>
                  <th className="px-4 py-2.5 font-medium">Provider</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Stage Flags</th>
                  <th className="px-4 py-2.5 font-medium">Consumed By</th>
                  <th className="px-4 py-2.5 font-medium">Cache TTL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-accent/40 align-top">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-foreground">{item.name}</div>
                      <div className="font-mono text-[11px] text-primary">{item.id}</div>
                      <p className="mt-1 max-w-md text-[11px] text-muted-foreground">{item.notes}</p>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge variant="default">{formatProviderLabel(item.provider)}</Badge>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge variant={getStatusBadgeVariant(item.status)}>
                        {formatIntegrationStatusLabel(item.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      <div>
                        Reg:{item.flags.registered ? 'Y' : 'N'} · Cfg:{item.flags.configured ? 'Y' : 'N'} · Imp:{item.flags.implemented ? 'Y' : 'N'}
                      </div>
                      <div>
                        Tst:{item.flags.tested ? 'Y' : 'N'} · Int:{item.flags.integrated ? 'Y' : 'N'} · Fail:{item.flags.failed ? 'Y' : 'N'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-muted-foreground">
                      {item.integratedInFeatures.length > 0
                        ? item.integratedInFeatures.join(', ')
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      {formatDurationSeconds(item.cacheTtlSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
