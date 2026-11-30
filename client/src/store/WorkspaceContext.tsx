import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/store/AuthContext';

export type ThemeMode = 'light' | 'dark';

export interface PortfolioHolding {
  id: string;
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
  addedAt: string;
}

export interface PriceAlertRule {
  id: string;
  symbol: string;
  condition: 'PRICE_ABOVE' | 'PRICE_BELOW' | 'DELIVERY_ABOVE';
  threshold: number;
  active: boolean;
  createdAt: string;
}

export interface SearchHistoryItem {
  query: string;
  kind: 'stock' | 'ai';
  timestamp: string;
}

export interface SavedChartDrawing {
  id: string;
  toolName: string;
  points: Array<{ timestamp?: number; value?: number }>;
}

export interface WorkspacePreferences {
  defaultTimeframe: '1D' | '1M' | '3M';
  minMoverTurnoverLacs: number;
}

interface PersistedWorkspaceState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  watchlist: string[];
  portfolio: PortfolioHolding[];
  alerts: PriceAlertRule[];
  searchHistory: SearchHistoryItem[];
  chartDrawings: Record<string, SavedChartDrawing[]>;
  preferences: WorkspacePreferences;
}

const STORAGE_KEY = 'marketmind_workspace_v2';

const DEFAULT_STATE: PersistedWorkspaceState = {
  theme: 'light',
  sidebarCollapsed: false,
  watchlist: ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK'],
  portfolio: [],
  alerts: [],
  searchHistory: [],
  chartDrawings: {},
  preferences: {
    defaultTimeframe: '1M',
    minMoverTurnoverLacs: 100,
  },
};

function loadInitialState(storageKey = STORAGE_KEY): PersistedWorkspaceState {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      preferences: {
        ...DEFAULT_STATE.preferences,
        ...(parsed.preferences ?? {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface WorkspaceContextValue extends PersistedWorkspaceState {
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  isWatchlisted: (symbol: string) => boolean;
  toggleWatchlist: (symbol: string) => void;
  addPortfolioHolding: (symbol: string, quantity: number, avgBuyPrice: number) => void;
  removePortfolioHolding: (id: string) => void;
  addAlert: (
    symbol: string,
    condition: PriceAlertRule['condition'],
    threshold: number,
  ) => void;
  toggleAlert: (id: string) => void;
  removeAlert: (id: string) => void;
  recordSearch: (query: string, kind: 'stock' | 'ai') => void;
  clearSearchHistory: () => void;
  saveSymbolDrawings: (symbol: string, drawings: SavedChartDrawing[]) => void;
  updatePreferences: (patch: Partial<WorkspacePreferences>) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  const [state, setState] = useState<PersistedWorkspaceState>(loadInitialState);
  const [stateOwner, setStateOwner] = useState<string | null>(null);
  const storageKey = user ? `${STORAGE_KEY}_${user.id}` : STORAGE_KEY;

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (status === 'loading' || status === 'error' || stateOwner !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state, stateOwner, status, storageKey]);

  useEffect(() => {
    if (status === 'loading' || status === 'error') return;
    setState(loadInitialState(storageKey));
    setStateOwner(storageKey);
  }, [status, storageKey]);

  const setTheme = (theme: ThemeMode) => setState((prev) => ({ ...prev, theme }));
  const toggleTheme = () =>
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));

  const setSidebarCollapsed = (sidebarCollapsed: boolean) =>
    setState((prev) => ({ ...prev, sidebarCollapsed }));

  const isWatchlisted = (symbol: string) => state.watchlist.includes(symbol.toUpperCase());

  const toggleWatchlist = (symbol: string) => {
    const upper = symbol.trim().toUpperCase();
    if (!upper) return;
    setState((prev) => ({
      ...prev,
      watchlist: prev.watchlist.includes(upper)
        ? prev.watchlist.filter((s) => s !== upper)
        : [upper, ...prev.watchlist],
    }));
  };

  const addPortfolioHolding = (symbol: string, quantity: number, avgBuyPrice: number) => {
    const upper = symbol.trim().toUpperCase();
    if (!upper || quantity <= 0 || avgBuyPrice <= 0) return;
    setState((prev) => ({
      ...prev,
      portfolio: [
        {
          id: `pos_${Date.now().toString(36)}`,
          symbol: upper,
          quantity,
          avgBuyPrice,
          addedAt: new Date().toISOString(),
        },
        ...prev.portfolio,
      ],
    }));
  };

  const removePortfolioHolding = (id: string) =>
    setState((prev) => ({
      ...prev,
      portfolio: prev.portfolio.filter((item) => item.id !== id),
    }));

  const addAlert = (
    symbol: string,
    condition: PriceAlertRule['condition'],
    threshold: number,
  ) => {
    const upper = symbol.trim().toUpperCase();
    if (!upper || !Number.isFinite(threshold) || threshold <= 0) return;
    setState((prev) => ({
      ...prev,
      alerts: [
        {
          id: `alt_${Date.now().toString(36)}`,
          symbol: upper,
          condition,
          threshold,
          active: true,
          createdAt: new Date().toISOString(),
        },
        ...prev.alerts,
      ],
    }));
  };

  const toggleAlert = (id: string) =>
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));

  const removeAlert = (id: string) =>
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.filter((a) => a.id !== id),
    }));

  const recordSearch = (query: string, kind: 'stock' | 'ai') => {
    const clean = query.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      searchHistory: [
        { query: clean, kind, timestamp: new Date().toISOString() },
        ...prev.searchHistory.filter(
          (item) => !(item.query.toLowerCase() === clean.toLowerCase() && item.kind === kind),
        ),
      ].slice(0, 10),
    }));
  };

  const clearSearchHistory = () => setState((prev) => ({ ...prev, searchHistory: [] }));

  const saveSymbolDrawings = (symbol: string, drawings: SavedChartDrawing[]) => {
    const upper = symbol.trim().toUpperCase();
    setState((prev) => ({
      ...prev,
      chartDrawings: {
        ...prev.chartDrawings,
        [upper]: drawings,
      },
    }));
  };

  const updatePreferences = (patch: Partial<WorkspacePreferences>) =>
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));

  return (
    <WorkspaceContext.Provider
      value={{
        ...state,
        setTheme,
        toggleTheme,
        setSidebarCollapsed,
        isWatchlisted,
        toggleWatchlist,
        addPortfolioHolding,
        removePortfolioHolding,
        addAlert,
        toggleAlert,
        removeAlert,
        recordSearch,
        clearSearchHistory,
        saveSymbolDrawings,
        updatePreferences,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}
