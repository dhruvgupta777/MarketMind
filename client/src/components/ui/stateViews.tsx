import { AlertCircle, Database, RefreshCw } from 'lucide-react';
import { Badge } from './badge';
import { Button } from './button';
import { Card, CardContent } from './card';

export function LoadingState({
  title = 'Loading live market data…',
  subtitle = 'Fetching and normalizing records from MarketMind backend services.',
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
        <p className="mt-1 max-w-md text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

export function ErrorState({
  title = 'Unable to retrieve data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="border-red-500/30">
      <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="text-sm font-semibold text-foreground">{title}</p>
            <p className="mt-1 text-xs text-muted-foreground">{message}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  integration,
  missingCredential,
}: {
  title: string;
  description: string;
  integration?: string;
  missingCredential?: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center py-10 text-center">
        <Database className="h-7 w-7 text-muted-foreground/60" />
        <p className="mt-2.5 text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-1 max-w-lg text-xs text-muted-foreground">{description}</p>
        {(integration || missingCredential) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {integration && <Badge variant="muted">Source: {integration}</Badge>}
            {missingCredential && <Badge variant="warning">Requires: {missingCredential}</Badge>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SampleDataBanner({ label = 'SAMPLE DATA — NOT LIVE' }: { label?: string }) {
  return (
    <Badge variant="warning" className="font-mono">
      {label}
    </Badge>
  );
}
