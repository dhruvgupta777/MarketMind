import { FileText, Search, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/stateViews';
import { extractApiErrorMessage } from '@/services/api';
import { fetchSocialSentiment, fetchYouTubeTranscript } from '@/services/marketService';
import type { SocialIntelligenceData } from '@/types/market';

export function FinfluencerPage() {
  const [topic, setTopic] = useState('Reliance stock target');
  const [videos, setVideos] = useState<SocialIntelligenceData['youtubeVideos']>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [transcriptData, setTranscriptData] = useState<{
    videoId: string;
    segmentCount: number;
    extractedClaimSnippets: string[];
    segments: Array<{ text?: string; start?: number }>;
  } | null>(null);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchSocialSentiment({ q: 'Reliance stock target' })
      .then((res) => {
        if (!cancelled) setVideos(res.youtubeVideos);
      })
      .catch((err) => {
        if (!cancelled) setError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSocialSentiment({ q: topic.trim() });
      setVideos(res.youtubeVideos);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const inspectTranscript = async (videoId: string) => {
    setSelectedVideoId(videoId);
    setTranscriptLoading(true);
    setTranscriptError(null);
    setTranscriptData(null);
    try {
      const res = await fetchYouTubeTranscript(videoId);
      setTranscriptData(res);
    } catch (err) {
      setTranscriptError(extractApiErrorMessage(err));
    } finally {
      setTranscriptLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Users className="h-6 w-6 text-primary" />
          Finfluencer Prediction Inspector
        </h1>
        <p className="text-sm text-muted-foreground">
          Discover YouTube financial videos and extract on-demand transcripts to inspect explicit target/price claims.
        </p>
      </div>

      <Card>
        <CardContent className="p-4 space-y-3">
          <form onSubmit={(e) => void handleSearch(e)} className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Search finfluencer stock calls (e.g., Reliance stock target, HDFC Bank analysis)..."
                className="h-9 pl-9 text-sm"
              />
            </div>
            <Button type="submit" size="sm" disabled={loading}>
              Find Videos
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            Note: Long-horizon accuracy leaderboards require MongoDB historical prediction tracking (`MONGODB_URI` is currently not configured). No fabricated accuracy percentages are shown.
          </p>
        </CardContent>
      </Card>

      {loading && <LoadingState title="Searching YouTube Financial Channels…" />}
      {error && <ErrorState message={error} />}

      {!loading && videos.length === 0 && !error && (
        <EmptyState
          title="Search a Stock or Creator Above"
          description="Submit a query to list public YouTube financial videos and inspect their real transcripts via ScrapingDog YouTube Transcripts API."
          integration="YouTube Search + YouTube Transcripts"
        />
      )}

      {videos.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Discovered Financial Videos</CardTitle>
              <CardDescription>Click &ldquo;Extract Transcript&rdquo; on any video with a valid ID</CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border/60 p-0">
              {videos.map((v) => (
                <div key={v.url} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-foreground hover:text-primary"
                    >
                      {v.title}
                    </a>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {v.channelName} · {v.viewsLabel} views · {v.publishedTime}
                    </p>
                  </div>
                  <Button
                    variant={selectedVideoId === v.videoId ? 'default' : 'secondary'}
                    size="sm"
                    disabled={!v.videoId}
                    onClick={() => void inspectTranscript(v.videoId)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Extract
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Transcript &amp; Price Mention Extraction</CardTitle>
              <CardDescription>
                {selectedVideoId ? `Video ID: ${selectedVideoId}` : 'Select a video to inspect transcript captions'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {transcriptLoading ? (
                <LoadingState title="Extracting Video Transcript…" />
              ) : transcriptError ? (
                <ErrorState message={transcriptError} />
              ) : transcriptData ? (
                <div className="space-y-4">
                  <div>
                    <p className="mb-1.5 text-xs font-semibold text-foreground">
                      Matched Target / Action Phrases ({transcriptData.extractedClaimSnippets.length})
                    </p>
                    {transcriptData.extractedClaimSnippets.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No explicit target/price keywords matched in caption text.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {transcriptData.extractedClaimSnippets.map((snippet, idx) => (
                          <div
                            key={idx}
                            className="rounded border border-border bg-muted/40 px-3 py-1.5 text-xs"
                          >
                            &ldquo;{snippet}&rdquo;
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">
                        Transcript Preview
                      </span>
                      <Badge variant="muted">{transcriptData.segmentCount} segments</Badge>
                    </div>
                    <div className="max-h-64 overflow-y-auto rounded border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
                      {transcriptData.segments.map((s) => s.text).join(' ')}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Choose any video on the left to extract live captions and target-price claims.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
