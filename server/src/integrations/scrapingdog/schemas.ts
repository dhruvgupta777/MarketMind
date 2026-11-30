import { z } from 'zod';
import { ValidationError } from '../../utils/errors.js';

const nonEmptyText = z.string().trim().min(1);
const httpUrl = z
  .string()
  .trim()
  .url()
  .refine((val) => val.startsWith('http://') || val.startsWith('https://'), {
    message: 'URL must use http or https protocol',
  });

export const emptyParamsSchema = z.object({}).strict();

export const generalScraperSchema = z.object({
  url: httpUrl,
  dynamic: z.boolean().optional(),
  wait: z.number().int().min(0).max(35000).optional(),
  premium: z.boolean().optional(),
  country: z.string().trim().length(2).optional(),
  markdown: z.boolean().optional(),
  ai_query: nonEmptyText.optional(),
});

export const googleFinanceSchema = z.object({
  query: nonEmptyText,
  language: z.string().trim().min(2).max(10).optional(),
  window: z.string().trim().min(1).optional(),
  html: z.boolean().optional(),
});

export const googleSearchSchema = z.object({
  query: nonEmptyText,
  results: z.number().int().min(1).max(100).optional(),
  country: z.string().trim().min(2).max(5).optional(),
  page: z.number().int().min(0).optional(),
  domain: z.string().trim().min(3).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  lr: nonEmptyText.optional(),
  tbs: nonEmptyText.optional(),
  uule: nonEmptyText.optional(),
});

export const googleSearchAdvanceSchema = googleSearchSchema.extend({
  advance_search: z.literal(true).default(true),
});

export const googleNewsV2Schema = z
  .object({
    query: nonEmptyText.optional(),
    topic_token: nonEmptyText.optional(),
    publication_token: nonEmptyText.optional(),
    section_token: nonEmptyText.optional(),
    country: z.string().trim().min(2).max(5).optional(),
    language: z.string().trim().min(2).max(10).optional(),
    results: z.number().int().min(1).max(100).optional(),
    page: z.number().int().min(0).optional(),
    domain: z.string().trim().min(3).optional(),
    lr: nonEmptyText.optional(),
    uule: nonEmptyText.optional(),
  })
  .refine(
    (data) =>
      Boolean(data.query || data.topic_token || data.publication_token || data.section_token),
    {
      message:
        'At least one of query, topic_token, publication_token, or section_token must be provided',
    },
  );

export const googleNewsSearchSchema = z.object({
  query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  results: z.number().int().min(1).max(100).optional(),
  page: z.number().int().min(0).optional(),
  domain: z.string().trim().min(3).optional(),
  lr: nonEmptyText.optional(),
  uule: nonEmptyText.optional(),
});

export const googleNewsLightSchema = z.object({
  query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  results: z.number().int().min(1).max(100).optional(),
  page: z.number().int().min(0).optional(),
});

export const googleTrendsSchema = z.object({
  query: nonEmptyText,
  data_type: z
    .enum(['TIMESERIES', 'GEO_MAP', 'GEO_MAP_0', 'RELATED_QUERIES', 'RELATED_TOPICS'])
    .optional(),
  geo: z.string().trim().min(2).max(10).optional(),
  region: z.string().trim().min(2).max(10).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  tz: z.string().trim().min(1).optional(),
  date: z.string().trim().min(1).optional(),
  cat: z.string().trim().min(1).optional(),
});

export const googleAiOverviewSchema = z.object({
  url: httpUrl,
});

export const googleAiModeSchema = z.object({
  query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  location: nonEmptyText.optional(),
  uule: nonEmptyText.optional(),
});

export const xPostSchema = z
  .object({
    tweetId: nonEmptyText.optional(),
    url: httpUrl.optional(),
  })
  .refine((data) => Boolean(data.tweetId || data.url), {
    message: 'Either tweetId or url is required for X Post lookup',
  });

export const xProfileSchema = z
  .object({
    profileId: nonEmptyText.optional(),
    username: nonEmptyText.optional(),
  })
  .refine((data) => Boolean(data.profileId || data.username), {
    message: 'Either profileId or username is required for X Profile lookup',
  });

export const youtubeSearchSchema = z.object({
  search_query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  sp: nonEmptyText.optional(),
});

export const youtubeVideoSchema = z.object({
  v: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
});

export const youtubeChannelSchema = z.object({
  channel_id: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
});

export const youtubeCommentsSchema = z.object({
  v: nonEmptyText,
  next_page_token: nonEmptyText.optional(),
});

export const youtubeTranscriptsSchema = z.object({
  v: nonEmptyText,
  language: z.string().trim().min(2).max(10).optional(),
});

export const linkedInJobsSchema = z
  .object({
    field: nonEmptyText.optional(),
    geoid: nonEmptyText.optional(),
    location: nonEmptyText.optional(),
    page: z.number().int().min(1).optional(),
    sort_by: nonEmptyText.optional(),
    job_type: nonEmptyText.optional(),
    exp_level: nonEmptyText.optional(),
  })
  .refine((data) => Boolean(data.field || data.location || data.geoid), {
    message: 'Provide at least field, location, or geoid for LinkedIn Jobs search',
  });

export const linkedInCompanySchema = z.object({
  linkId: nonEmptyText,
  type: z.literal('company').default('company'),
  premium: z.boolean().optional(),
});

export const googleJobsSchema = z.object({
  query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  uule: nonEmptyText.optional(),
  chips: nonEmptyText.optional(),
  lrad: nonEmptyText.optional(),
  ltype: nonEmptyText.optional(),
});

export const googlePatentsSchema = z.object({
  query: nonEmptyText,
  page: z.number().int().min(0).optional(),
  num: z.number().int().min(1).max(100).optional(),
  sort: z.enum(['new', 'old']).optional(),
  clustered: z.boolean().optional(),
  dups: nonEmptyText.optional(),
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
});

export const googlePatentDetailsSchema = z.object({
  patent_id: nonEmptyText,
});

export const bingSearchSchema = z.object({
  query: nonEmptyText,
  cc: z.string().trim().min(2).max(5).optional(),
  mkt: z.string().trim().min(2).max(10).optional(),
  first: z.number().int().min(0).optional(),
  count: z.number().int().min(1).max(50).optional(),
  safeSearch: z.enum(['Off', 'Moderate', 'Strict']).optional(),
});

export const braveSearchSchema = z.object({
  query: nonEmptyText,
  country: z.string().trim().min(2).max(5).optional(),
  language: z.string().trim().min(2).max(10).optional(),
  page: z.number().int().min(0).optional(),
});

export function validateWithSchema<T>(schema: z.ZodType<T>, input: unknown, label: string): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ValidationError(`Invalid ScrapingDog parameters for ${label}`, result.error.issues);
  }
  return result.data;
}

export function cleanQueryParams(
  params: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const cleaned: Record<string, string | number | boolean> = {};
  const keys = Object.keys(params).sort();
  for (const key of keys) {
    const value = params[key];
    if (value !== undefined && value !== null && value !== '') {
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        cleaned[key] = value;
      }
    }
  }
  return cleaned;
}
