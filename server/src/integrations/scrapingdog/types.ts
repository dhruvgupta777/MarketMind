export type ScrapingDogEndpointId =
  | 'account'
  // Financial and search (10)
  | 'general_scraper'
  | 'google_finance'
  | 'google_search'
  | 'google_search_advance'
  | 'google_news'
  | 'google_news_light'
  | 'google_news_search'
  | 'google_trends'
  | 'google_ai_overview'
  | 'google_ai_mode'
  // Social intelligence (7)
  | 'x_post'
  | 'x_profile'
  | 'youtube_search'
  | 'youtube_transcripts'
  | 'youtube_comments'
  | 'youtube_channel'
  | 'youtube_video'
  // Additional company research (7)
  | 'linkedin_jobs'
  | 'linkedin_company'
  | 'google_jobs'
  | 'google_patents'
  | 'google_patent_details'
  | 'bing_search'
  | 'brave_search';

export type ScrapingDogCategory =
  | 'account'
  | 'financial_search'
  | 'social_intelligence'
  | 'company_research';

export type EndpointValidationStatus =
  | 'tested_via_scraper'
  | 'awaiting_live_validation'
  | 'requires_endpoint_verification';

export interface ScrapingDogEndpointSpec {
  id: ScrapingDogEndpointId;
  name: string;
  category: ScrapingDogCategory;
  path: string;
  httpMethod: 'GET' | 'POST';
  validationStatus: EndpointValidationStatus;
  baselineTested: boolean;
  baselineFailed?: boolean;
  baselineError?: string;
  integratedInFeatures: string[];
  documentedCreditCost: number | null;
  cacheTtlSeconds: number;
  requiredParams: string[];
  optionalParams: string[];
  docsReference: string;
  notes: string;
}

export interface ScrapingDogRequestOptions {
  cacheTtlSeconds?: number;
  bypassCache?: boolean;
  timeoutMs?: number;
  maxRetries?: number;
  sourceUrlOverride?: string;
}

export interface ScrapingDogResponse<TData = unknown> {
  provider: 'scrapingdog';
  endpointId: ScrapingDogEndpointId;
  data: TData;
  httpStatus: number;
  sourceUrl: string;
  retrievedAt: string;
  cached: boolean;
  latencyMs: number;
  estimatedCredits: number;
  validationStatus: EndpointValidationStatus;
  warnings?: string[];
}

export interface ApiLogEntryInput {
  provider: 'scrapingdog';
  endpointId: ScrapingDogEndpointId;
  httpMethod: 'GET' | 'POST';
  requestUrlSanitized: string;
  queryParamsSanitized: Record<string, unknown>;
  statusCode: number | null;
  success: boolean;
  cached: boolean;
  latencyMs: number;
  estimatedCredits: number;
  errorCode: string | null;
  errorMessage: string | null;
  requestedAt: Date;
}

export interface ApiLogSink {
  record(entry: ApiLogEntryInput): Promise<void>;
}

// --- Parameter Interfaces ---

export interface GeneralScraperParams {
  url: string;
  dynamic?: boolean;
  wait?: number;
  premium?: boolean;
  country?: string;
  markdown?: boolean;
  ai_query?: string;
}

export interface GoogleFinanceParams {
  query: string;
  language?: string;
  window?: string;
  html?: boolean;
}

export interface GoogleSearchParams {
  query: string;
  results?: number;
  country?: string;
  page?: number;
  domain?: string;
  language?: string;
  lr?: string;
  tbs?: string;
  uule?: string;
}

export interface GoogleSearchAdvanceParams extends GoogleSearchParams {
  advance_search?: true;
}

export interface GoogleNewsParams {
  query?: string;
  topic_token?: string;
  publication_token?: string;
  section_token?: string;
  country?: string;
  language?: string;
  results?: number;
  page?: number;
  domain?: string;
  lr?: string;
  uule?: string;
}

export interface GoogleNewsLightParams {
  query: string;
  country?: string;
  language?: string;
  results?: number;
  page?: number;
}

export interface GoogleTrendsParams {
  query: string;
  data_type?: 'TIMESERIES' | 'GEO_MAP' | 'GEO_MAP_0' | 'RELATED_QUERIES' | 'RELATED_TOPICS';
  geo?: string;
  region?: string;
  language?: string;
  tz?: string;
  date?: string;
  cat?: string;
}

export interface GoogleAiOverviewParams {
  url: string;
}

export interface GoogleAiModeParams {
  query: string;
  country?: string;
  language?: string;
  location?: string;
  uule?: string;
}

export interface XPostParams {
  tweetId?: string;
  url?: string;
}

export interface XProfileParams {
  profileId?: string;
  username?: string;
}

export interface YouTubeSearchParams {
  search_query: string;
  country?: string;
  language?: string;
  sp?: string;
}

export interface YouTubeVideoParams {
  v: string;
  country?: string;
  language?: string;
}

export interface YouTubeChannelParams {
  channel_id: string;
  country?: string;
  language?: string;
}

export interface YouTubeCommentsParams {
  v: string;
  next_page_token?: string;
}

export interface YouTubeTranscriptsParams {
  v: string;
  language?: string;
}

export interface LinkedInJobsParams {
  field?: string;
  geoid?: string;
  location?: string;
  page?: number;
  sort_by?: string;
  job_type?: string;
  exp_level?: string;
}

export interface LinkedInCompanyParams {
  linkId: string;
  type?: 'company';
  premium?: boolean;
}

export interface GoogleJobsParams {
  query: string;
  country?: string;
  language?: string;
  uule?: string;
  chips?: string;
  lrad?: string;
  ltype?: string;
}

export interface GooglePatentsParams {
  query: string;
  page?: number;
  num?: number;
  sort?: 'new' | 'old';
  clustered?: boolean;
  dups?: string;
  country?: string;
  language?: string;
}

export interface GooglePatentDetailsParams {
  patent_id: string;
}

export interface BingSearchParams {
  query: string;
  cc?: string;
  mkt?: string;
  first?: number;
  count?: number;
  safeSearch?: 'Off' | 'Moderate' | 'Strict';
}

export interface BraveSearchParams {
  query: string;
  country?: string;
  language?: string;
  page?: number;
}
