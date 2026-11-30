import { useState, type FormEvent } from 'react';
import { Activity, ArrowLeft, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { extractApiErrorMessage } from '@/services/api';
import { useAuth } from '@/store/AuthContext';
import { useWorkspace } from '@/store/WorkspaceContext';

type AuthMode = 'login' | 'signup';

function getReturnPath(state: unknown): string {
  if (!state || typeof state !== 'object' || !('from' in state)) return '/dashboard';
  const from = (state as { from?: { pathname?: unknown } }).from;
  const pathname = from?.pathname;
  return typeof pathname === 'string' && pathname.startsWith('/') && !pathname.startsWith('//')
    ? pathname
    : '/dashboard';
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const isSignup = mode === 'signup';
  const { status, user, login, signup } = useAuth();
  const { theme, toggleTheme } = useWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (status === 'authenticated' && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage('');
    if (isSignup && password !== confirmPassword) {
      setErrorMessage('Your passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isSignup) {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
      navigate(getReturnPath(location.state), { replace: true });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#123b2d] px-10 py-10 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <div className="absolute -right-36 -top-40 h-[520px] w-[520px] rounded-full border border-white/[0.08]" />
        <div className="absolute -bottom-48 -left-36 h-[560px] w-[560px] rounded-full border border-white/[0.08]" />
        <div className="absolute right-16 top-1/3 h-72 w-72 rounded-full bg-emerald-300/[0.08] blur-3xl" />

        <Link to="/" className="relative z-10 inline-flex w-fit items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 font-mono text-xs font-bold">
            MM
          </span>
          <span className="text-xs font-bold tracking-[0.16em]">MARKETMIND</span>
        </Link>

        <div className="relative z-10 my-14 max-w-[560px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-emerald-100">
            <Activity className="h-3.5 w-3.5" />
            Indian equity intelligence
          </div>
          <h1 className="max-w-[530px] text-5xl font-semibold leading-[1.06] tracking-[-0.05em] xl:text-6xl">
            A clearer view of every market move.
          </h1>
          <p className="mt-6 max-w-[440px] text-sm leading-7 text-emerald-50/75">
            Connect company fundamentals, price action and market activity in one focused research
            workspace.
          </p>

          <div className="mt-12 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-50/65">
              <span>Market context</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                Research, connected
              </span>
            </div>
            <svg viewBox="0 0 520 132" className="mt-5 h-32 w-full" role="img" aria-label="Illustrative market trend chart">
              <defs>
                <linearGradient id="authChartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#a7f3d0" stopOpacity="0.28" />
                  <stop offset="1" stopColor="#a7f3d0" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[25, 60, 95, 130].map((y) => (
                <line key={y} x1="0" x2="520" y1={y} y2={y} stroke="white" strokeOpacity="0.12" strokeDasharray="3 7" />
              ))}
              <path d="M0 105 C38 99 45 77 82 84 S124 104 158 72 S202 59 236 68 S278 83 309 54 S352 46 384 60 S430 25 462 36 S498 28 520 11 L520 132 L0 132Z" fill="url(#authChartFill)" />
              <path d="M0 105 C38 99 45 77 82 84 S124 104 158 72 S202 59 236 68 S278 83 309 54 S352 46 384 60 S430 25 462 36 S498 28 520 11" fill="none" stroke="#a7f3d0" strokeWidth="2.5" />
              <circle cx="520" cy="11" r="4" fill="#d1fae5" />
            </svg>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-emerald-50/60">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-200" />
              Your workspace is protected by a secure account session.
            </div>
          </div>
        </div>

        <p className="relative z-10 text-[10px] text-emerald-50/50">
          Market research for informed decisions. Not investment advice.
        </p>
      </section>

      <section className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-12 xl:px-20">
        <header className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.12em] lg:invisible">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-mono text-[10px] text-primary-foreground">MM</span>
            MARKETMIND
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="ml-auto rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            Use {theme === 'light' ? 'dark' : 'light'} theme
          </button>
        </header>

        <div className="mx-auto flex w-full max-w-[410px] flex-1 flex-col justify-center py-12">
          <Link to="/" className="mb-9 inline-flex w-fit items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to MarketMind
          </Link>
          <p className="text-[10px] font-semibold uppercase tracking-[0.17em] text-primary">
            {isSignup ? 'Start your research workspace' : 'Welcome back'}
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground">
            {isSignup ? 'Create your account' : 'Sign in to MarketMind'}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {isSignup
              ? 'Set up your account and explore Indian equities with more context.'
              : 'Pick up where your market research left off.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            {isSignup && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-semibold text-foreground">Full name</label>
                <Input
                  id="auth-name"
                  name="name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  className="h-11 bg-card"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-semibold text-foreground">Email address</label>
              <Input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                className="h-11 bg-card"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-semibold text-foreground">Password</label>
              <div className="relative">
                <Input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  required
                  minLength={isSignup ? 10 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isSignup ? 'At least 10 characters' : 'Enter your password'}
                  className="h-11 bg-card pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {isSignup && (
              <div className="space-y-1.5">
                <label htmlFor="auth-confirm-password" className="text-xs font-semibold text-foreground">Confirm password</label>
                <Input
                  id="auth-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter your password again"
                  className="h-11 bg-card"
                />
              </div>
            )}

            {errorMessage && (
              <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-xs leading-5 text-destructive">
                {errorMessage}
              </div>
            )}

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full rounded-xl text-sm">
              {isSubmitting
                ? (isSignup ? 'Creating your account…' : 'Signing you in…')
                : (isSignup ? 'Create account' : 'Sign in')}
              {!isSubmitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            {isSignup ? 'Already have an account?' : 'New to MarketMind?'}{' '}
            <Link
              to={isSignup ? '/login' : '/signup'}
              state={location.state}
              className="font-semibold text-primary transition-colors hover:text-primary/80"
            >
              {isSignup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
          <p className="mt-8 border-t border-border/70 pt-5 text-center text-[10px] leading-5 text-muted-foreground">
            Your account session is stored securely. MarketMind provides research tools, not investment advice.
          </p>
        </div>
      </section>
    </main>
  );
}
