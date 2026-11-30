import { Moon, ServerCog, Settings, Sun } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useWorkspace } from '@/store/WorkspaceContext';

export function SettingsPage() {
  const { theme, setTheme, preferences, updatePreferences } = useWorkspace();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Settings className="h-6 w-6 text-primary" />
            Workspace Settings
          </h1>
          <p className="text-sm text-muted-foreground">
            Customize terminal appearance, default chart timeframes, and market screening defaults.
          </p>
        </div>
        <Link to="/settings/status">
          <Button variant="secondary" size="sm">
            <ServerCog className="h-3.5 w-3.5" />
            Open System Status &amp; API Diagnostics →
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance &amp; Theme</CardTitle>
            <CardDescription>
              Light theme is the default fintech workspace; switch to dark financial terminal mode anytime.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button
              variant={theme === 'light' ? 'default' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              <Sun className="h-4 w-4" />
              Light Theme (Default)
            </Button>
            <Button
              variant={theme === 'dark' ? 'default' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              <Moon className="h-4 w-4" />
              Dark Terminal
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Market &amp; Chart Preferences</CardTitle>
            <CardDescription>Applied across Market Overview and Technical Terminal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-foreground">Default Chart Timeframe</p>
                <p className="text-xs text-muted-foreground">
                  Initial candlestick resolution when opening Technical Terminal
                </p>
              </div>
              <select
                value={preferences.defaultTimeframe}
                onChange={(e) =>
                  updatePreferences({
                    defaultTimeframe: e.target.value as '1D' | '1M' | '3M',
                  })
                }
                className="h-9 rounded-md border border-input bg-background px-3 text-xs font-mono"
              >
                <option value="1D">1D (Intraday)</option>
                <option value="1M">1M (Daily)</option>
                <option value="3M">3M (Daily)</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Minimum Mover Turnover (₹ Lacs)
                </p>
                <p className="text-xs text-muted-foreground">
                  Filters out illiquid penny stocks from Market Overview gainers/losers
                </p>
              </div>
              <select
                value={preferences.minMoverTurnoverLacs}
                onChange={(e) =>
                  updatePreferences({ minMoverTurnoverLacs: Number(e.target.value) })
                }
                className="h-9 rounded-md border border-input bg-background px-3 text-xs font-mono"
              >
                <option value={25}>₹25 Lacs</option>
                <option value={100}>₹100 Lacs (₹1 Cr)</option>
                <option value={500}>₹500 Lacs (₹5 Cr)</option>
                <option value={2500}>₹2500 Lacs (₹25 Cr)</option>
              </select>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Developer Diagnostics &amp; API Registry</CardTitle>
          <CardDescription>
            Inspect live backend connectivity, MongoDB/Redis readiness, ScrapingDog credit usage, and audited endpoint status flags.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link to="/settings/status">
            <Button variant="secondary">Inspect System Status</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
