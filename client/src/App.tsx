import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { RequireAuth } from '@/components/RequireAuth';
import { AiResearchAnalystPage } from '@/pages/AiResearchAnalystPage';
import { AlertsPage } from '@/pages/AlertsPage';
import { AuthPage } from '@/pages/AuthPage';
import { CompanyResearchPage } from '@/pages/CompanyResearchPage';
import { FinfluencerPage } from '@/pages/FinfluencerPage';
import { LandingPage } from '@/pages/LandingPage';
import { MarketOverviewPage } from '@/pages/MarketOverviewPage';
import { NewsIntelligencePage } from '@/pages/NewsIntelligencePage';
import { PortfolioPage } from '@/pages/PortfolioPage';
import { ResearchReportsPage } from '@/pages/ResearchReportsPage';
import { RiskIntelligencePage } from '@/pages/RiskIntelligencePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SmartMoneyPage } from '@/pages/SmartMoneyPage';
import { SocialSentimentPage } from '@/pages/SocialSentimentPage';
import { StockComparisonPage } from '@/pages/StockComparisonPage';
import { StockExplorerPage } from '@/pages/StockExplorerPage';
import { StockScreenerPage } from '@/pages/StockScreenerPage';
import { SystemStatusPage } from '@/pages/SystemStatusPage';
import { TechnicalTerminalPage } from '@/pages/TechnicalTerminalPage';
import { WatchlistsPage } from '@/pages/WatchlistsPage';
import { WorkspaceProvider } from '@/store/WorkspaceContext';
import { AuthProvider } from '@/store/AuthContext';

export function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppLayout><Outlet /></AppLayout>}>
                <Route path="/dashboard" element={<MarketOverviewPage />} />
                <Route path="/stocks" element={<StockExplorerPage />} />
                <Route path="/stocks/:symbol" element={<CompanyResearchPage />} />
                <Route path="/screener" element={<StockScreenerPage />} />
                <Route path="/research" element={<AiResearchAnalystPage />} />
                <Route path="/compare" element={<StockComparisonPage />} />
                <Route path="/technical" element={<TechnicalTerminalPage />} />
                <Route path="/smart-money" element={<SmartMoneyPage />} />
                <Route path="/news" element={<NewsIntelligencePage />} />
                <Route path="/social" element={<SocialSentimentPage />} />
                <Route path="/finfluencers" element={<FinfluencerPage />} />
                <Route path="/risk" element={<RiskIntelligencePage />} />
                <Route path="/watchlists" element={<WatchlistsPage />} />
                <Route path="/portfolio" element={<PortfolioPage />} />
                <Route path="/alerts" element={<AlertsPage />} />
                <Route path="/reports" element={<ResearchReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/status" element={<SystemStatusPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
