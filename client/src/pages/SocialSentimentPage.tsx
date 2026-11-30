import { ExternalLink, MessageSquare, RefreshCw, Search, Youtube } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchSocialSentiment } from '@/services/marketService';
import type { SocialIntelligenceData } from '@/types/market';

export function SocialSentimentPage() {
  const [query, setQuery] = useState('Reliance Industries');
  const [submittedQuery, setSubmittedQuery] = useState('Reliance Industries');
  const [data, setData] = useState<SocialIntelligenceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSocial = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchSocialSentiment({ q: submittedQuery, refresh });
        setData(res);
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [submittedQuery],
  );

  useEffect(() => {
    void loadSocial(false);
  }, [loadSocial]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setSubmittedQuery(query.trim());
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <MessageSquare className="h-6 w-6 text-primary" />
            Social &amp; Media Sentiment
          </h1>
          <p className="text-sm text-muted-foreground">
            Live YouTube financial coverage and public X discussion threads via ScrapingDog.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadSocial(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stock or market topic (e.g., TCS, Nifty Bank, Tata Motors)..."
                className="h-9 pl-9 text-sm"
              />
            </div>
            <Button type="submit" size="sm">
              Search Social Media
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading && !data ? (
        <LoadingState title="Querying YouTube Financial Videos & Public X Discussions…" />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void loadSocial(true)} />
      ) : data ? (
        <>
          <p className="rounded-md border border-border bg-muted/40 px-3.5 py-2 text-xs text-muted-foreground">
            {data.methodologyNote}
          </p>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Youtube className="h-4 w-4 text-red-600" />
                  YouTube Financial Discussions ({data.youtubeVideos.length})
                </CardTitle>
                <CardDescription>Real view counts &amp; channels from YouTube Search</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 p-0">
                {data.youtubeVideos.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No YouTube Videos Returned"
                      description="Try another company name or NSE symbol."
                      integration="YouTube Search (ScrapingDog)"
                    />
                  </div>
                ) : (
                  data.youtubeVideos.map((v) => (
                    <a
                      key={v.url}
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex gap-3 p-4 hover:bg-accent/40 transition-colors"
                    >
                      {v.thumbnail && (
                        <img
                          src={v.thumbnail}
                          alt={v.title}
                          className="h-16 w-28 shrink-0 rounded border border-border object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-semibold text-foreground line-clamp-2">
                            {v.title}
                          </h4>
                          <Badge variant="muted">{v.kind}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {v.channelName} · {v.viewsLabel} views · {v.publishedTime}
                        </p>
                      </div>
                    </a>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Public X (Twitter) Threads ({data.xDiscussions.length})
                </CardTitle>
                <CardDescription>Indexed public posts matching &ldquo;{data.query}&rdquo;</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border/60 p-0">
                {data.xDiscussions.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      title="No Public X Threads Indexed"
                      description="No recent X posts surfaced for this query."
                      integration="Google Search site:x.com (ScrapingDog)"
                    />
                  </div>
                ) : (
                  data.xDiscussions.map((post, idx) => (
                    <a
                      key={idx}
                      href={post.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block p-4 hover:bg-accent/40 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-semibold text-primary">{post.title}</h4>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {post.snippet}
                      </p>
                      <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                        {post.displayedLink}
                      </p>
                    </a>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
