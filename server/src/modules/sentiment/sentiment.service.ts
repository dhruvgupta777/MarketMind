import { getScrapingDogClient } from '../../integrations/scrapingdog/index.js';
import { readDiskCache, writeDiskCache } from '../../services/diskCache.service.js';

export interface YouTubeDiscussionItem {
  videoId: string;
  title: string;
  channelName: string;
  channelLink: string;
  views: number | null;
  viewsLabel: string;
  publishedTime: string;
  duration: string;
  thumbnail: string;
  url: string;
  kind: 'video' | 'short';
}

export interface XDiscussionItem {
  title: string;
  url: string;
  snippet: string;
  displayedLink: string;
}

export interface SocialIntelligenceResult {
  query: string;
  youtubeVideos: YouTubeDiscussionItem[];
  xDiscussions: XDiscussionItem[];
  methodologyNote: string;
  retrievedAt: string;
  sources: {
    youtubeUrl: string | null;
    xSearchUrl: string | null;
  };
}

interface RawYouTubeSearchPayload {
  video_results?: Array<{
    title?: string;
    link?: string;
    video_id?: string;
    thumbnail?: string | string[] | null;
    channel?: { name?: string; link?: string };
    views?: number | string;
    views_original?: string;
    published_date?: string;
    length?: string;
  }>;
  shorts_results?: Array<{
    shorts?: Array<{
      title?: string;
      link?: string;
      video_id?: string;
      thumbnail?: string | string[] | null;
      views?: number;
      views_original?: string;
    }>;
  }>;
}

interface RawGoogleSearchPayload {
  organic_results?: Array<{
    title?: string;
    link?: string;
    snippet?: string;
    displayed_link?: string;
  }>;
}

function extractVideoIdFromUrl(url: string): string {
  const match = url.match(/(?:v=|\/shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  return match?.[1] ?? '';
}

function normalizeThumbnail(value: string | string[] | null | undefined): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.find((item) => typeof item === 'string' && item.trim().length > 0)?.trim() ?? '';
  }
  return '';
}

export async function getSocialIntelligence(
  rawQuery: string,
  options: { forceRefresh?: boolean } = {},
): Promise<SocialIntelligenceResult> {
  const query = rawQuery.trim();
  const cacheKey = query.toLowerCase();

  if (!options.forceRefresh) {
    const diskHit = await readDiskCache<SocialIntelligenceResult>('sentiment', cacheKey);
    if (diskHit) {
      return diskHit;
    }
  }

  const client = getScrapingDogClient();
  const [ytSettled, xSettled] = await Promise.allSettled([
    client.searchYouTube<RawYouTubeSearchPayload>(
      { search_query: `${query} stock analysis NSE`, country: 'in' },
      { bypassCache: options.forceRefresh, cacheTtlSeconds: 1800 },
    ),
    client.searchGoogle<RawGoogleSearchPayload>(
      { query: `site:x.com ${query} stock OR NSE`, country: 'in', results: 8 },
      { bypassCache: options.forceRefresh, cacheTtlSeconds: 1800 },
    ),
  ]);

  const youtubeVideos: YouTubeDiscussionItem[] = [];
  if (ytSettled.status === 'fulfilled') {
    const videos = Array.isArray(ytSettled.value.data?.video_results)
      ? ytSettled.value.data.video_results
      : [];
    for (const v of videos) {
      const link = (v.link ?? '').trim();
      const videoId = (v.video_id ?? '').trim() || extractVideoIdFromUrl(link);
      if (!v.title || !link) continue;
      youtubeVideos.push({
        videoId,
        title: v.title.trim(),
        channelName: v.channel?.name?.trim() || 'YouTube Creator',
        channelLink: v.channel?.link?.trim() || '',
        views: typeof v.views === 'number' ? v.views : null,
        viewsLabel: v.views_original?.trim() || (typeof v.views === 'number' ? v.views.toLocaleString('en-IN') : '—'),
        publishedTime: v.published_date?.trim() || 'Recent',
        duration: v.length?.trim() || '—',
        thumbnail: normalizeThumbnail(v.thumbnail),
        url: link,
        kind: 'video',
      });
    }

    const shortsGroups = Array.isArray(ytSettled.value.data?.shorts_results)
      ? ytSettled.value.data.shorts_results
      : [];
    for (const grp of shortsGroups) {
      for (const s of grp.shorts ?? []) {
        const link = (s.link ?? '').trim();
        const videoId = (s.video_id ?? '').trim() || extractVideoIdFromUrl(link);
        if (!s.title || !link) continue;
        youtubeVideos.push({
          videoId,
          title: s.title.trim(),
          channelName: 'YouTube Shorts',
          channelLink: '',
          views: typeof s.views === 'number' ? s.views : null,
          viewsLabel: s.views_original?.trim() || (typeof s.views === 'number' ? s.views.toLocaleString('en-IN') : '—'),
          publishedTime: 'Short',
          duration: 'Short',
          thumbnail: normalizeThumbnail(s.thumbnail),
          url: link,
          kind: 'short',
        });
      }
    }
  }

  const xDiscussions: XDiscussionItem[] = [];
  if (xSettled.status === 'fulfilled') {
    const organic = Array.isArray(xSettled.value.data?.organic_results)
      ? xSettled.value.data.organic_results
      : [];
    for (const r of organic) {
      if (!r.title || !r.link) continue;
      xDiscussions.push({
        title: r.title.trim(),
        url: r.link.trim(),
        snippet: (r.snippet ?? '').trim(),
        displayedLink: (r.displayed_link ?? 'x.com').trim(),
      });
    }
  }

  const result: SocialIntelligenceResult = {
    query,
    youtubeVideos: youtubeVideos.slice(0, 15),
    xDiscussions: xDiscussions.slice(0, 10),
    methodologyNote:
      'YouTube listings come directly from ScrapingDog YouTube Search; public X discussions are indexed via Google site:x.com search. No sentiment percentages are fabricated.',
    retrievedAt: new Date().toISOString(),
    sources: {
      youtubeUrl: ytSettled.status === 'fulfilled' ? ytSettled.value.sourceUrl : null,
      xSearchUrl: xSettled.status === 'fulfilled' ? xSettled.value.sourceUrl : null,
    },
  };

  await writeDiskCache('sentiment', cacheKey, result, 1800);
  return result;
}

export async function getYouTubeVideoTranscriptAnalysis(videoId: string) {
  const cleanId = videoId.trim();
  const res = await getScrapingDogClient().getYouTubeTranscripts<{
    transcripts?: Array<{ text?: string; start?: number; duration?: number }> | string;
    transcript?: string;
  }>({ v: cleanId });

  const rawSegments = Array.isArray(res.data?.transcripts)
    ? res.data.transcripts
    : typeof res.data?.transcripts === 'string'
      ? [{ text: res.data.transcripts }]
      : typeof res.data?.transcript === 'string'
        ? [{ text: res.data.transcript }]
        : [];
  const segments = rawSegments
    .map((segment) => ({
      text:
        typeof segment.text === 'string'
          ? segment.text
              .replace(/&amp;#/g, '&#')
              .replace(/&gt;/g, '>')
              .replace(/&lt;/g, '<')
              .replace(/&amp;/g, '&')
              .replace(/&quot;/g, '"')
              .replace(/&#39;/g, "'")
              .replace(/&nbsp;/g, ' ')
              .trim()
          : '',
      start: typeof segment.start === 'number' ? segment.start : undefined,
      duration: typeof segment.duration === 'number' ? segment.duration : undefined,
    }))
    .filter((segment) => segment.text.length > 0);
  const fullText = segments
    .map((segment) => segment.text)
    .join(' ');

  const sentenceMatches = fullText.match(/[^.!?]{8,220}[.!?]?/g) ?? [];
  const claimPattern =
    /\b(?:target(?:\s+price)?|buy|sell|hold|overweight|underweight|stop\s*loss|support|resistance|upside|downside|rating|bullish|bearish|rupees|rs\.?|₹)\b/i;
  const mentionMatches = Array.from(
    new Set(
      sentenceMatches
        .map((sentence) => sentence.trim())
        .filter((sentence) => claimPattern.test(sentence))
        .map((sentence) => sentence.replace(/\s+/g, ' '))
        .slice(0, 12),
    ),
  );

  return {
    videoId: cleanId,
    segmentCount: segments.length,
    segments: segments.slice(0, 80),
    extractedClaimSnippets: mentionMatches,
    sourceUrl: res.sourceUrl,
    retrievedAt: res.retrievedAt,
  };
}
