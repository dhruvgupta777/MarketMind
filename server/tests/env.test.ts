import { describe, expect, it } from 'vitest';
import { getCredentialReadiness, parseEnv } from '../src/config/env.js';

describe('Environment configuration validation', () => {
  it('parses defaults and treats blank credential strings as undefined in development', () => {
    const parsed = parseEnv({
      NODE_ENV: 'development',
      PORT: '5050',
      SCRAPINGDOG_API_KEY: '',
      MONGODB_URI: '   ',
      REDIS_URL: '',
      JWT_SECRET: '',
      GEMINI_API_KEY: '',
    });

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(5050);
    expect(parsed.SCRAPINGDOG_API_KEY).toBeUndefined();
    expect(parsed.MONGODB_URI).toBeUndefined();
    expect(parsed.REDIS_URL).toBeUndefined();
    expect(parsed.GEMINI_MODEL).toBe('gemini-4-hydrogen');

    const readiness = getCredentialReadiness(parsed);
    expect(readiness.every((item) => item.configured === false)).toBe(true);
  });

  it('requires MONGODB_URI, JWT_SECRET, and SCRAPINGDOG_API_KEY in production', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
      }),
    ).toThrow(/MONGODB_URI is required when NODE_ENV=production/);
  });

  it('rejects invalid SCRAPINGDOG_TIMEOUT_MS values', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'test',
        SCRAPINGDOG_TIMEOUT_MS: '10',
      }),
    ).toThrow(/Invalid environment configuration/);
  });
});
