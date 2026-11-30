import { describe, expect, it } from 'vitest';
import { ScrapingDogRateLimiter } from '../src/integrations/scrapingdog/rateLimiter.js';

describe('ScrapingDogRateLimiter', () => {
  it('caps concurrent execution to maxConcurrent', async () => {
    const limiter = new ScrapingDogRateLimiter({
      requestsPerSecond: 100,
      maxConcurrent: 2,
    });

    let active = 0;
    let peakActive = 0;

    const tasks = Array.from({ length: 6 }, (_, index) =>
      limiter.schedule(async () => {
        active += 1;
        peakActive = Math.max(peakActive, active);
        await new Promise((resolve) => setTimeout(resolve, 25));
        active -= 1;
        return index;
      }),
    );

    const results = await Promise.all(tasks);
    expect(results).toEqual([0, 1, 2, 3, 4, 5]);
    expect(peakActive).toBeLessThanOrEqual(2);
    expect(limiter.getStats().totalExecuted).toBe(6);
  });
});
