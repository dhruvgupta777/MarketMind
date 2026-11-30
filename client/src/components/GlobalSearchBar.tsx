import { Bot, Clock, Loader2, Search, TrendingUp, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { extractApiErrorMessage } from '@/services/api';
import { fetchStocksList } from '@/services/marketService';
import { useWorkspace } from '@/store/WorkspaceContext';
import type { StockEquityQuote } from '@/types/market';
import { formatChangePct, formatInr } from '@/utils/formatters';

function looksLikeAiQuestion(text: string): boolean {
  const lower = text.trim().toLowerCase();
  if (lower.split(/\s+/).length >= 3) return true;
  return /^(analy[sz]e|compare|why|find|identify|what|how|explain|risk|should)\b/.test(lower);
}

export function GlobalSearchBar({
  placeholder = 'Search NSE stocks (RELIANCE, TCS) or ask AI...',
}: {
  placeholder?: string;
}) {
  const navigate = useNavigate();
  const { searchHistory, recordSearch, clearSearchHistory } = useWorkspace();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<StockEquityQuote[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Cmd/Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click closes dropdown
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  // Debounced stock autocomplete lookup
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setError(null);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchStocksList({ q: trimmed, limit: 7 });
        setSuggestions(res.items);
        setActiveIndex(0);
      } catch (err) {
        setError(extractApiErrorMessage(err));
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query]);

  const trimmed = query.trim();
  const aiRecommended = looksLikeAiQuestion(trimmed);

  type DropdownAction =
    | { kind: 'stock'; item: StockEquityQuote }
    | { kind: 'ai'; text: string }
    | { kind: 'history'; text: string; historyKind: 'stock' | 'ai' };

  const actions: DropdownAction[] = [];
  if (trimmed) {
    if (aiRecommended) {
      actions.push({ kind: 'ai', text: trimmed });
      for (const s of suggestions) actions.push({ kind: 'stock', item: s });
    } else {
      for (const s of suggestions) actions.push({ kind: 'stock', item: s });
      actions.push({ kind: 'ai', text: trimmed });
    }
  } else {
    for (const h of searchHistory) {
      actions.push({ kind: 'history', text: h.query, historyKind: h.kind });
    }
  }

  const executeAction = (action: DropdownAction) => {
    setOpen(false);
    if (action.kind === 'stock') {
      recordSearch(action.item.symbol, 'stock');
      setQuery('');
      navigate(`/stocks/${encodeURIComponent(action.item.symbol)}`);
      return;
    }
    if (action.kind === 'ai') {
      recordSearch(action.text, 'ai');
      setQuery('');
      navigate(`/research?q=${encodeURIComponent(action.text)}`);
      return;
    }
    if (action.historyKind === 'stock') {
      setQuery('');
      navigate(`/stocks/${encodeURIComponent(action.text)}`);
    } else {
      setQuery('');
      navigate(`/research?q=${encodeURIComponent(action.text)}`);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (actions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % actions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (actions.length > 0) {
        setActiveIndex((prev) => (prev - 1 + actions.length) % actions.length);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = actions[activeIndex];
      if (target) {
        executeAction(target);
      } else if (trimmed) {
        if (aiRecommended) {
          recordSearch(trimmed, 'ai');
          navigate(`/research?q=${encodeURIComponent(trimmed)}`);
        } else {
          recordSearch(trimmed.toUpperCase(), 'stock');
          navigate(`/stocks/${encodeURIComponent(trimmed.toUpperCase())}`);
        }
        setOpen(false);
        setQuery('');
      }
    }
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Global stock and AI research search"
          className="h-10 w-full rounded-xl border border-input bg-background pl-10 pr-20 text-sm text-foreground shadow-sm shadow-slate-950/[0.025] transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
        />
        <div className="absolute right-2 flex items-center gap-1.5">
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden sm:inline-block rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            Ctrl K
          </kbd>
        </div>
      </div>

      {open && (trimmed || searchHistory.length > 0) && (
        <div className="absolute left-0 right-0 top-12 z-50 max-h-[420px] overflow-y-auto rounded-xl border border-border/80 bg-card shadow-[0_16px_40px_rgba(15,23,42,0.12)]">
          {error && (
            <div className="border-b border-border bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {!trimmed && searchHistory.length > 0 && (
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recent Searches
              </span>
              <button
                type="button"
                onClick={clearSearchHistory}
                className="text-[11px] text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          )}

          {actions.length === 0 && trimmed && !loading && (
            <div className="px-4 py-3 text-xs text-muted-foreground">
              No matching NSE equity symbols found. Press Enter to ask AI Research Analyst.
            </div>
          )}

          <div className="divide-y divide-border/50">
            {actions.map((action, idx) => {
              const isSelected = idx === activeIndex;
              if (action.kind === 'stock') {
                const pos = action.item.changePct >= 0;
                return (
                  <button
                    key={`stock_${action.item.symbol}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeAction(action)}
                    className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors ${
                      isSelected ? 'bg-accent' : 'hover:bg-accent/60'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {action.item.symbol}
                        </span>
                        <Badge variant="muted" className="text-[10px]">
                          NSE
                        </Badge>
                        {action.item.sector !== 'Unclassified' && (
                          <span className="truncate text-[11px] text-muted-foreground">
                            {action.item.sector}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate pl-5 text-xs text-muted-foreground">
                        {action.item.companyName}
                      </p>
                    </div>
                    <div className="ml-3 text-right font-mono tabular-nums">
                      <div className="text-xs font-semibold text-foreground">
                        {formatInr(action.item.close)}
                      </div>
                      <div
                        className={`text-[11px] font-medium ${
                          pos
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {formatChangePct(action.item.changePct)}
                      </div>
                    </div>
                  </button>
                );
              }

              if (action.kind === 'ai') {
                return (
                  <button
                    key={`ai_${action.text}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => executeAction(action)}
                    className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left transition-colors ${
                      isSelected ? 'bg-accent' : 'hover:bg-accent/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Bot className="h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground">
                          Ask AI Research Analyst
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          &ldquo;{action.text}&rdquo;
                        </p>
                      </div>
                    </div>
                    <Badge variant="info">AI Research</Badge>
                  </button>
                );
              }

              return (
                <button
                  key={`hist_${action.historyKind}_${action.text}`}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => executeAction(action)}
                  className={`flex w-full items-center justify-between px-3.5 py-2 text-left transition-colors ${
                    isSelected ? 'bg-accent' : 'hover:bg-accent/60'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-foreground">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{action.text}</span>
                  </div>
                  <Badge variant="muted">{action.historyKind === 'ai' ? 'AI' : 'Stock'}</Badge>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
