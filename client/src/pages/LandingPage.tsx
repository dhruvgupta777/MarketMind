import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Building2,
  Check,
  ChevronRight,
  Filter,
  GitCompare,
  Moon,
  Newspaper,
  Radar,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/store/AuthContext';
import { useWorkspace } from '@/store/WorkspaceContext';

const PLATFORM_FEATURES = [
  {
    icon: Building2,
    title: 'Company research',
    description:
      'Bring price, financial statements, company news and risk context into one research view.',
    to: '/stocks/RELIANCE',
    label: 'COMPANY WORKSPACE',
  },
  {
    icon: Filter,
    title: 'Stock screener',
    description:
      'Narrow the NSE universe with practical filters for price action, turnover and delivery.',
    to: '/screener',
    label: 'DISCOVER OPPORTUNITIES',
  },
  {
    icon: BarChart3,
    title: 'Technical analysis',
    description:
      'Explore full-range candlestick charts, indicators, support and resistance, and event markers.',
    to: '/technical',
    label: 'PRICE ACTION',
  },
  {
    icon: Radar,
    title: 'Smart money',
    description:
      'Review reported bulk and block deals alongside delivery and other market activity.',
    to: '/smart-money',
    label: 'MARKET ACTIVITY',
  },
  {
    icon: Users,
    title: 'Social intelligence',
    description:
      'See public YouTube coverage and indexed X discussions without invented sentiment scores.',
    to: '/social',
    label: 'PUBLIC DISCUSSION',
  },
  {
    icon: Bot,
    title: 'AI research analyst',
    description:
      'Turn a market question into a structured report grounded in the platform’s research data.',
    to: '/research',
    label: 'GROUNDED RESEARCH',
  },
];

function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[660px]">
      <div className="absolute -inset-8 rounded-[2.5rem] bg-primary/[0.055] blur-2xl" />
      <div className="absolute -right-3 top-14 h-24 w-24 rounded-full border border-primary/10 bg-card/70" />
      <div className="absolute -bottom-5 left-8 h-20 w-20 rounded-full border border-emerald-700/10 bg-emerald-600/[0.04]" />

      <div className="relative rounded-[1.65rem] border border-border/80 bg-card p-3 shadow-[0_28px_90px_rgba(27,54,43,0.13)] sm:p-4">
        <div className="flex items-center justify-between gap-3 border-b border-border/70 px-2 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-tight text-foreground">MarketMind</p>
              <p className="text-[10px] text-muted-foreground">Equity research workspace</p>
            </div>
          </div>
          <span className="rounded-full border border-border bg-background px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Platform preview
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 py-3 sm:gap-3">
          {[
            { label: 'MARKET VIEW', value: 'Price & breadth', icon: Activity },
            { label: 'COMPANY LENS', value: 'Financials & news', icon: Building2 },
            { label: 'RISK CONTEXT', value: 'Signals & activity', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="min-w-0 rounded-xl border border-border/70 bg-background/70 p-2.5 sm:p-3"
              >
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Icon className="h-3 w-3 shrink-0 text-primary" />
                  <span className="truncate text-[8px] font-semibold tracking-[0.08em] sm:text-[9px]">
                    {item.label}
                  </span>
                </div>
                <p className="mt-2 truncate text-[10px] font-semibold text-foreground sm:text-xs">
                  {item.value}
                </p>
              </div>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-xl border border-border/70 bg-card">
          <div className="flex items-center justify-between px-3.5 py-3">
            <div>
              <p className="text-xs font-semibold text-foreground">A clearer view of the market</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">
                Price action, company context and signals
              </p>
            </div>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700/[0.08] text-primary">
              <BarChart3 className="h-3.5 w-3.5" />
            </div>
          </div>
          <div className="border-t border-border/60 bg-background/45 px-2 pt-2">
            <svg
              viewBox="0 0 620 210"
              role="img"
              aria-label="Illustrative market chart showing a rising and falling price line"
              className="h-auto w-full"
            >
              <defs>
                <linearGradient id="landingChartFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="hsl(157 58% 30%)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="hsl(157 58% 30%)" stopOpacity="0.005" />
                </linearGradient>
              </defs>
              {[30, 70, 110, 150, 190].map((y) => (
                <line
                  key={y}
                  x1="24"
                  x2="604"
                  y1={y}
                  y2={y}
                  stroke="hsl(var(--border))"
                  strokeDasharray="3 6"
                  strokeWidth="1"
                />
              ))}
              <path
                d="M24 153 C48 147 51 115 77 124 S108 157 133 138 S164 115 187 126 S221 159 245 133 S275 108 299 117 S327 139 350 108 S382 83 402 100 S433 124 453 88 S489 62 506 82 S536 103 554 70 S583 51 604 37 L604 196 L24 196 Z"
                fill="url(#landingChartFill)"
              />
              <path
                d="M24 153 C48 147 51 115 77 124 S108 157 133 138 S164 115 187 126 S221 159 245 133 S275 108 299 117 S327 139 350 108 S382 83 402 100 S433 124 453 88 S489 62 506 82 S536 103 554 70 S583 51 604 37"
                fill="none"
                stroke="hsl(var(--primary))"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
              />
              <circle cx="604" cy="37" r="5" fill="hsl(var(--primary))" />
              <circle cx="604" cy="37" r="10" fill="hsl(var(--primary))" fillOpacity="0.12" />
            </svg>
            <div className="flex justify-between px-3 pb-3 pt-1 text-[9px] font-medium text-muted-foreground">
              <span>Price action</span>
              <span>Company research</span>
              <span>Market signals</span>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            One connected research workflow
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-medium text-foreground">
            Explore the workspace <ArrowRight className="h-3 w-3 text-primary" />
          </div>
        </div>
      </div>

      <div className="absolute -left-4 top-[38%] hidden rounded-xl border border-border/80 bg-card px-3.5 py-3 shadow-[0_12px_35px_rgba(27,54,43,0.12)] sm:block lg:-left-10">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700/[0.08] text-primary">
            <Newspaper className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[10px] font-semibold text-foreground">Company context</p>
            <p className="text-[9px] text-muted-foreground">Financials · news · risk</p>
          </div>
        </div>
      </div>

      <div className="absolute -right-2 bottom-[18%] hidden rounded-xl border border-border/80 bg-card px-3.5 py-3 shadow-[0_12px_35px_rgba(27,54,43,0.12)] sm:block lg:-right-8">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/[0.12] text-amber-700">
            <Radar className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[10px] font-semibold text-foreground">Market signals</p>
            <p className="text-[9px] text-muted-foreground">Multiple lenses, one view</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { theme, toggleTheme } = useWorkspace();
  const { status } = useAuth();
  const isAuthenticated = status === 'authenticated';

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-[1320px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-mono text-xs font-bold tracking-tight text-primary-foreground shadow-sm shadow-primary/20">
              MM
            </span>
            <span className="text-[13px] font-bold tracking-[0.09em]">MARKETMIND</span>
          </Link>

          <nav className="hidden items-center gap-8 text-xs font-medium text-muted-foreground md:flex">
            <a href="#platform" className="transition-colors hover:text-foreground">
              Platform
            </a>
            <a href="#workflow" className="transition-colors hover:text-foreground">
              How it works
            </a>
            <a href="#about" className="transition-colors hover:text-foreground">
              About MarketMind
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="rounded-lg border border-border/80 bg-card p-2 text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition-[background-color,box-shadow] hover:bg-primary/90 hover:shadow-md"
              >
                Open workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center rounded-lg px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition-[background-color,box-shadow] hover:bg-primary/90 hover:shadow-md"
                >
                  Create account <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:pt-24">
          <div className="pointer-events-none absolute -right-48 -top-56 h-[600px] w-[600px] rounded-full bg-primary/[0.045] blur-3xl" />
          <div className="mx-auto grid max-w-[1320px] items-center gap-14 lg:grid-cols-[0.92fr_1.08fr] lg:gap-12">
            <div className="relative z-10 max-w-[600px]">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.055] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Indian equity intelligence
              </div>
              <h1 className="mt-6 max-w-[620px] text-[clamp(2.8rem,5.4vw,5rem)] font-semibold leading-[1.04] tracking-[-0.055em] text-foreground">
                See the market
                <span className="block text-primary">in full context.</span>
              </h1>
              <p className="mt-6 max-w-[520px] text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                Research Indian equities with connected company data, price action, market activity
                and public discussion — all in one thoughtful workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={isAuthenticated ? '/dashboard' : '/signup'}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_rgba(32,121,87,0.2)] transition-[background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-[0_12px_30px_rgba(32,121,87,0.24)]"
                >
                  {isAuthenticated ? 'Explore the workspace' : 'Create your account'} <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#platform"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-border/80 bg-card px-5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:bg-accent"
                >
                  Discover the platform <ChevronRight className="h-4 w-4 text-primary" />
                </a>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border/70 pt-5 text-[11px] font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  Built around NSE equities
                </span>
                <span className="inline-flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  Research, not just quotes
                </span>
              </div>
            </div>

            <ProductPreview />
          </div>
        </section>

        <section className="border-y border-border/70 bg-card/65 px-5 py-6 sm:px-8">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              A connected view of the market
            </p>
            <div className="flex flex-wrap gap-x-7 gap-y-3 text-xs font-semibold text-foreground/75">
              <span className="inline-flex items-center gap-2"><Activity className="h-3.5 w-3.5 text-primary" /> Market overview</span>
              <span className="inline-flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-primary" /> Company fundamentals</span>
              <span className="inline-flex items-center gap-2"><BarChart3 className="h-3.5 w-3.5 text-primary" /> Technical analysis</span>
              <span className="inline-flex items-center gap-2"><Radar className="h-3.5 w-3.5 text-primary" /> Market signals</span>
            </div>
          </div>
        </section>

        <section id="platform" className="scroll-mt-24 px-5 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="max-w-[620px]">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                  One platform, connected perspectives
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                  From a market move to the reason behind it.
                </h2>
              </div>
              <p className="max-w-[430px] text-sm leading-6 text-muted-foreground">
                Move between the data, the chart and the broader conversation without losing the
                thread of your research.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {PLATFORM_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Link
                    key={feature.title}
                    to={feature.to}
                    className="group rounded-2xl border border-border/75 bg-card p-6 shadow-[0_1px_3px_rgba(27,54,43,0.035)] transition-[transform,border-color,box-shadow] hover:-translate-y-1 hover:border-primary/25 hover:shadow-[0_16px_38px_rgba(27,54,43,0.08)]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/10 bg-primary/[0.06] text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[9px] font-semibold tracking-[0.12em] text-muted-foreground">
                        {feature.label}
                      </span>
                    </div>
                    <h3 className="mt-7 text-base font-semibold tracking-tight text-foreground">
                      {feature.title}
                    </h3>
                    <p className="mt-2 min-h-[48px] text-sm leading-6 text-muted-foreground">
                      {feature.description}
                    </p>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                      Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-border/70 bg-card/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="shrink-0 text-[9px] font-semibold tracking-[0.13em] text-muted-foreground">
                ALSO IN YOUR WORKSPACE
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2.5">
                {[
                  { label: 'Stock comparison', to: '/compare', icon: GitCompare },
                  { label: 'News intelligence', to: '/news', icon: Newspaper },
                  { label: 'Finfluencer insights', to: '/finfluencers', icon: Users },
                  { label: 'Risk analysis', to: '/risk', icon: ShieldCheck },
                ].map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.to}
                      to={tool.to}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-primary"
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {tool.label}
                      <ArrowUpRight className="h-3 w-3 opacity-60" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="scroll-mt-24 bg-[#173b30] px-5 py-20 text-white sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-[1320px] gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-200/80">
                A more considered workflow
              </p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">
                Better questions.
                <span className="block text-emerald-200">More useful context.</span>
              </h2>
              <p className="mt-5 max-w-[440px] text-sm leading-7 text-white/70">
                MarketMind brings complementary signals together, so you can move from discovery to
                deeper research with less friction.
              </p>
              <Link
                to={isAuthenticated ? '/dashboard' : '/signup'}
                className="mt-7 inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-semibold text-[#173b30] transition-colors hover:bg-emerald-50"
              >
                {isAuthenticated ? 'Enter MarketMind' : 'Get started'} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  number: '01',
                  title: 'Find a signal',
                  detail: 'Start with the market, a screener or a company.',
                  icon: Filter,
                },
                {
                  number: '02',
                  title: 'Add context',
                  detail: 'Compare fundamentals, price action and activity.',
                  icon: GitCompare,
                },
                {
                  number: '03',
                  title: 'Follow through',
                  detail: 'Save names and continue your research over time.',
                  icon: ArrowUpRight,
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.number}
                    className="rounded-2xl border border-white/10 bg-white/[0.055] p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold text-emerald-200">
                        {step.number}
                      </span>
                      <Icon className="h-4 w-4 text-emerald-200/80" />
                    </div>
                    <h3 className="mt-8 text-sm font-semibold">{step.title}</h3>
                    <p className="mt-2 text-xs leading-5 text-white/65">{step.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="about" className="px-5 py-20 sm:px-8 sm:py-24">
          <div className="mx-auto flex max-w-[1320px] flex-col gap-8 rounded-[1.75rem] border border-primary/10 bg-primary/[0.045] p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-[650px]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
                Your research workspace starts here
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
                Bring the pieces together.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Explore Indian equities through a single, connected research experience.
              </p>
            </div>
            <Link
              to={isAuthenticated ? '/dashboard' : '/signup'}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition-colors hover:bg-primary/90"
            >
              {isAuthenticated ? 'Open the workspace' : 'Create your account'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 px-5 py-7 sm:px-8">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary font-mono text-[9px] font-bold text-primary-foreground">
              MM
            </span>
            <span className="text-[11px] font-bold tracking-[0.08em]">MARKETMIND</span>
          </Link>
          <p className="text-[11px] text-muted-foreground">
            Research tools for India’s equity markets. Data is informational, not investment advice.
          </p>
          <Link
            to={isAuthenticated ? '/dashboard' : '/login'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            {isAuthenticated ? 'Go to dashboard' : 'Log in'} <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
