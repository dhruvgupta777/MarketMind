import { describe, expect, it, vi } from 'vitest';
import { InMemoryTTLCache } from '../src/services/cache.service.js';

describe('InMemoryTTLCache', () => {
  it('stores and retrieves values until TTL expires', () => {
    vi.useFakeTimers();
    try {
      const cache = new InMemoryTTLCache({ maxEntries: 10, defaultTtlSeconds: 60 });
      cache.set('k1', { price: 2950 }, 5);

      expect(cache.get<{ price: number }>('k1')).toEqual({ price: 2950 });

      vi.advanceTimersByTime(5001);
      expect(cache.get('k1')).toBeUndefined();
      expect(cache.getStats().hits).toBe(1);
      expect(cache.getStats().misses).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('evicts the least-recently-used key when capacity is reached', () => {
    const cache = new InMemoryTTLCache({ maxEntries: 2, defaultTtlSeconds: 60 });
    cache.set('a', 1);
    cache.set('b', 2);

    // Touch 'a' so 'b' becomes least-recently-used.
    expect(cache.get('a')).toBe(1);

    cache.set('c', 3);

    expect(cache.has('a')).toBe(true);
    expect(cache.has('b')).toBe(false);
    expect(cache.has('c')).toBe(true);
    expect(cache.getStats().evictions).toBe(1);
  });
});
