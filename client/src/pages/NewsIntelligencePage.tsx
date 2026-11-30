import { ExternalLink, Newspaper, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchNewsFeed } from '@/services/marketService';
import type { NormalizedNewsArticle } from '@/types/market';

export function NewsIntelligencePage() {
  const [query, setQuery] = useState('Indian stock market Nifty Sensex');
  const [submittedQuery, setSubmittedQuery] = useState('Indian stock market Nifty Sensex');
  const [category, setCategory] = useState('ALL');
  const [sentiment, setSentiment] = useState('ALL');

  const [articles, setArticles] = useState<NormalizedNewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNews = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchNewsFeed({
          q: submittedQuery,
          category,
          sentiment,
          results: 20,
          refresh,
        });
        setArticles(res.articles);
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [submittedQuery, category, sentiment],
  );

  useEffect(() => {
    void loadNews(false);
  }, [loadNews]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setSubmittedQuery(query.trim());
    }
  };

  const posCount = articles.filter((a) => a.sentiment === 'Positive').length;
  const negCount = articles.filter((a) => a.sentiment === 'Negative').length;
  const neuCount = articles.filter((a) => a.sentiment === 'Neutral').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Newspaper className="h-6 w-6 text-primary" />
            News Intelligence
          </h1>
          <p className="text-sm text-muted-foreground">
            Deduplicated Indian equity and corporate news with keyword-grounded headline sentiment classification.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadNews(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh News
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <form onSubmit={handleSubmit} className="flex flex-1 gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company, sector, or macro topic (e.g., Reliance Industries, RBI policy)..."
                className="h-9 pl-9 text-sm"
              />
            </div>
            <Button type="submit" size="sm">
              Search
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">All Categories</option>
              <option value="Market">Market</option>
              <option value="Company">Company</option>
              <option value="Earnings">Earnings</option>
              <option value="Policy & Macro">Policy &amp; Macro</option>
            </select>

            <select
              value={sentiment}
              onChange={(e) => setSentiment(e.target.value)}
              aria-label="Filter by sentiment"
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs"
            >
              <option value="ALL">All Sentiments</option>
              <option value="Positive">Positive</option>
              <option value="Neutral">Neutral</option>
              <option value="Negative">Negative</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Badge variant="success">Positive: {posCount}</Badge>
        <Badge variant="muted">Neutral: {neuCount}</Badge>
        <Badge variant="danger">Negative: {negCount}</Badge>
      </div>

      {loading && articles.length === 0 ? (
        <LoadingState title="Fetching & Deduplicating Google News Feed…" />
      ) : error && articles.length === 0 ? (
        <ErrorState message={error} onRetry={() => void loadNews(true)} />
      ) : articles.length === 0 ? (
        <EmptyState
          title="No Matching Headlines"
          description="Try broadening your keyword query or clearing the category/sentiment filter."
          integration="Google News Search (ScrapingDog)"
        />
      ) : (
        <div className="space-y-3">
          {articles.map((article) => (
            <Card key={article.id}>
              <CardContent className="p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-semibold text-foreground hover:text-primary"
                  >
                    {article.title}
                  </a>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge variant="muted">{article.category}</Badge>
                    <Badge
                      variant={
                        article.sentiment === 'Positive'
                          ? 'success'
                          : article.sentiment === 'Negative'
                            ? 'danger'
                            : 'muted'
                      }
                    >
                      {article.sentiment}
                    </Badge>
                  </div>
                </div>
                {article.snippet && (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {article.snippet}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="font-semibold text-foreground/80">{article.source}</span>
                  <span>·</span>
                  <span>{article.publishedLabel}</span>
                  {article.sentimentSignals.length > 0 && (
                    <span className="font-mono">
                      Signals: {article.sentimentSignals.slice(0, 3).join(', ')}
                    </span>
                  )}
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Original Source <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
