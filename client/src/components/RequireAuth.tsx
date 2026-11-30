import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { extractApiErrorMessage } from '@/services/api';
import { useAuth } from '@/store/AuthContext';

export function RequireAuth() {
  const { status, sessionError, refreshSession } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
          Restoring your secure session…
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-7 text-center shadow-sm">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">Session unavailable</p>
          <h1 className="mt-3 text-xl font-semibold tracking-tight">We couldn’t verify your account.</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {extractApiErrorMessage(sessionError)}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button onClick={() => void refreshSession()} variant="outline">
              <RefreshCw className="h-4 w-4" /> Try again
            </Button>
            <Link to="/" className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              Home <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}
