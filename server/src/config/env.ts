import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRootEnvPath = path.resolve(currentDir, '../../../.env');
const localCwdEnvPath = path.resolve(process.cwd(), '.env');

dotenv.config({ path: repoRootEnvPath });
if (localCwdEnvPath !== repoRootEnvPath) {
  dotenv.config({ path: localCwdEnvPath });
}

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const optionalUrlString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().url().optional(),
);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_ORIGIN: z.string().trim().default('http://localhost:5173'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

    MONGODB_URI: optionalNonEmptyString,
    REDIS_URL: optionalUrlString,

    JWT_SECRET: optionalNonEmptyString,
    JWT_EXPIRES_IN: z
      .string()
      .trim()
      .regex(/^\d+[smhd]$/i, 'JWT_EXPIRES_IN must be a duration such as 15m, 12h, or 7d')
      .refine((value) => Number(value.slice(0, -1)) > 0, 'JWT_EXPIRES_IN must be greater than zero')
      .default('7d'),

    SCRAPINGDOG_API_KEY: optionalNonEmptyString,
    SCRAPINGDOG_BASE_URL: z
      .string()
      .trim()
      .url()
      .default('https://api.scrapingdog.com'),
    SCRAPINGDOG_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
    SCRAPINGDOG_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
    SCRAPINGDOG_RETRY_BASE_DELAY_MS: z.coerce.number().int().min(100).max(10000).default(750),
    SCRAPINGDOG_RATE_LIMIT_PER_SEC: z.coerce.number().min(0.5).max(100).default(5),
    SCRAPINGDOG_MAX_CONCURRENT: z.coerce.number().int().min(1).max(50).default(3),
    SCRAPINGDOG_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).max(86400).default(900),
    SCRAPINGDOG_CACHE_MAX_ENTRIES: z.coerce.number().int().min(10).max(10000).default(500),

    LLM_PROVIDER: z.enum(['gemini', 'openai', 'anthropic', 'custom']).default('gemini'),
    GEMINI_API_KEY: optionalNonEmptyString,
    GEMINI_MODEL: z.string().trim().min(1).default('gemini-4-hydrogen'),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      const productionRequired: Array<keyof typeof data> = [
        'MONGODB_URI',
        'JWT_SECRET',
        'SCRAPINGDOG_API_KEY',
      ];
      for (const key of productionRequired) {
        if (!data[key]) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [key],
            message: `${key} is required when NODE_ENV=production`,
          });
        }
      }
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

export interface CredentialReadinessItem {
  key: string;
  label: string;
  configured: boolean;
  requiredNow: boolean;
  targetPhase: string;
  purpose: string;
}

export function parseEnv(rawEnv: Record<string, unknown> = process.env): AppEnv {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return Object.freeze(parsed.data);
}

export function getCredentialReadiness(config: AppEnv): CredentialReadinessItem[] {
  return [
    {
      key: 'SCRAPINGDOG_API_KEY',
      label: 'ScrapingDog API Key',
      configured: Boolean(config.SCRAPINGDOG_API_KEY),
      requiredNow: false,
      targetPhase: 'Phase 2 (Live Validation)',
      purpose: 'Centralized Google Finance, News, Search, Trends, Social, Alternative Data & NSE/BSE scraping',
    },
    {
      key: 'MONGODB_URI',
      label: 'MongoDB Connection URI',
      configured: Boolean(config.MONGODB_URI),
      requiredNow: false,
      targetPhase: 'Phase 1 / Phase 3',
      purpose: 'Persistence for normalized Bhavcopy, bulk deals, historical prices, reports, and api_logs',
    },
    {
      key: 'REDIS_URL',
      label: 'Redis URL',
      configured: Boolean(config.REDIS_URL),
      requiredNow: false,
      targetPhase: 'Phase 3 (Background Jobs)',
      purpose: 'Distributed cache and BullMQ job queues for Bhavcopy ingestion & scheduled scrapers',
    },
    {
      key: 'JWT_SECRET',
      label: 'JWT Signing Secret',
      configured: Boolean(config.JWT_SECRET),
      requiredNow: false,
      targetPhase: 'Phase 9 (Authentication)',
      purpose: 'Signing and verifying user authentication tokens',
    },
    {
      key: 'GEMINI_API_KEY',
      label: 'Gemini API Key',
      configured: Boolean(config.GEMINI_API_KEY),
      requiredNow: false,
      targetPhase: 'Phase 8 (AI Research Analyst)',
      purpose: 'Server-side AI research orchestration, risk synthesis, and structured reports',
    },
  ];
}

export const env: AppEnv = parseEnv();
