import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  Bot,
  Briefcase,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileText,
  Filter,
  GitCompare,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Newspaper,
  Radar,
  Settings,
  ShieldAlert,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { GlobalSearchBar } from '@/components/GlobalSearchBar';
import { cn } from '@/lib/utils';
import { extractApiErrorMessage } from '@/services/api';
import { useAuth } from '@/store/AuthContext';
import { useWorkspace } from '@/store/WorkspaceContext';

interface NavItem {
  label: string;
  to: string;
  icon: typeof Activity;
  end?: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'MARKET',
    items: [
      { label: 'Market Overview', to: '/dashboard', icon: Activity, end: true },
      { label: 'Stock Explorer', to: '/stocks', icon: Compass, end: true },
      { label: 'Stock Screener', to: '/screener', icon: Filter },
    ],
  },
  {
    title: 'RESEARCH',
    items: [
      { label: 'AI Research Analyst', to: '/research', icon: Bot },
      { label: 'Company Research', to: '/stocks/RELIANCE', icon: Building2 },
      { label: 'Stock Comparison', to: '/compare', icon: GitCompare },
    ],
  },
  {
    title: 'INTELLIGENCE',
    items: [
      { label: 'Technical Terminal', to: '/technical', icon: BarChart3 },
      { label: 'Smart Money', to: '/smart-money', icon: Radar },
      { label: 'News Intelligence', to: '/news', icon: Newspaper },
      { label: 'Social Sentiment', to: '/social', icon: MessageSquare },
      { label: 'Finfluencer Intelligence', to: '/finfluencers', icon: Users },
      { label: 'Risk Intelligence', to: '/risk', icon: ShieldAlert },
    ],
  },
  {
    title: 'PORTFOLIO',
    items: [
      { label: 'Watchlists', to: '/watchlists', icon: Bookmark },
      { label: 'Portfolio', to: '/portfolio', icon: Briefcase },
      { label: 'Alerts', to: '/alerts', icon: Bell },
    ],
  },
  {
    title: 'WORKSPACE',
    items: [
      { label: 'Research Reports', to: '/reports', icon: FileText },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme, sidebarCollapsed, setSidebarCollapsed, watchlist } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLogoutError('');
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/', { replace: true });
    } catch (error) {
      setLogoutError(extractApiErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  };

  const isNavItemActive = (item: NavItem): boolean => {
    if (item.to === '/dashboard') return pathname === '/dashboard';
    if (item.to === '/stocks') return pathname === '/stocks';
    if (item.to === '/stocks/RELIANCE') return pathname.startsWith('/stocks/');
    if (item.to === '/settings') return pathname === '/settings';
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  };

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between py-4">
      <div className="space-y-5 overflow-y-auto px-2.5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed ? (
              <p className="px-3 pb-1.5 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground/75">
                {group.title}
              </p>
            ) : (
              <div className="mx-2 my-2 h-px bg-border/80" />
            )}
            <nav className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      'group relative flex min-h-10 items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-[13px] font-medium transition-[background-color,color,border-color]',
                      collapsed && 'justify-center px-2',
                      active
                        ? 'border-primary/10 bg-primary/[0.07] font-semibold text-primary before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full before:bg-primary'
                        : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-[17px] w-[17px] shrink-0',
                        active ? 'text-primary' : 'text-muted-foreground/80',
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="border-t border-border/80 px-2.5 pt-3">
        {!collapsed ? (
          <Link
            to="/settings/status"
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
              pathname === '/settings/status'
                ? 'border-primary/20 bg-primary/[0.06] text-primary'
                : 'border-border/80 bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            <span>System Status</span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </Link>
        ) : (
          <Link
            to="/settings/status"
            title="System Status"
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center justify-center rounded-lg border p-2 transition-colors',
              pathname === '/settings/status'
                ? 'border-primary/20 bg-primary/[0.06] text-primary'
                : 'border-border/80 bg-background text-muted-foreground hover:bg-accent',
            )}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border/80 bg-card transition-[width] duration-200 lg:flex',
          sidebarCollapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border/80 px-4">
          <Link to="/dashboard" className="flex min-w-0 items-center gap-3 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary font-mono text-xs font-bold tracking-tight text-primary-foreground shadow-sm shadow-primary/20">
              MM
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="block text-[13px] font-bold tracking-[0.08em] text-foreground">
                  MARKETMIND
                </span>
                <span className="mt-0.5 block truncate text-[10px] font-medium tracking-wide text-muted-foreground">
                  Equity Intelligence
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className="flex-1 overflow-hidden">{renderNavContent(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-border bg-card">
            <div className="flex h-16 items-center justify-between border-b border-border/80 px-4">
              <Link to="/dashboard" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary font-mono text-xs font-bold text-primary-foreground shadow-sm shadow-primary/20">
                  MM
                </div>
                <span className="text-[13px] font-bold tracking-[0.08em]">MARKETMIND</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavContent(false)}</div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/80 bg-card/95 px-5 shadow-[0_1px_2px_rgba(15,23,42,0.025)] backdrop-blur-sm sm:px-7">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <GlobalSearchBar />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <>
                <span className="hidden max-w-36 truncate text-[11px] font-medium text-muted-foreground xl:block">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={isLoggingOut}
                  aria-label={isLoggingOut ? 'Signing out' : `Sign out ${user.name}`}
                  title="Sign out"
                  className="rounded-lg border border-border/80 bg-background p-2 text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            )}
            <Link
              to="/watchlists"
              className="hidden items-center gap-2 rounded-lg border border-border/80 bg-background px-3 py-2 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-accent sm:inline-flex"
            >
              <Bookmark className="h-3.5 w-3.5 text-primary" />
              <span>Watchlist</span>
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                {watchlist.length}
              </span>
            </Link>

            <Link
              to="/research"
              className="hidden items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-sm shadow-primary/15 transition-[background-color,box-shadow] hover:bg-primary/90 hover:shadow-md md:inline-flex"
            >
              <Bot className="h-3.5 w-3.5" />
              <span>AI Analyst</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="rounded-lg border border-border/80 bg-background p-2 text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            {logoutError && (
              <span role="alert" className="absolute right-5 top-14 max-w-[280px] rounded-lg border border-destructive/20 bg-card px-3 py-2 text-[11px] text-destructive shadow-lg">
                Sign out failed: {logoutError}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-7 xl:p-8">
          <div className="mx-auto max-w-[1600px] space-y-7">{children}</div>
        </main>
      </div>
    </div>
  );
}
