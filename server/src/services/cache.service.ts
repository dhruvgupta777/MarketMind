export interface CacheStats {
  entries: number;
  maxEntries: number;
  hits: number;
  misses: number;
  evictions: number;
  hitRate: number;
}

export interface ICacheProvider {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T, ttlSeconds?: number): void;
  delete(key: string): boolean;
  has(key: string): boolean;
  clear(): void;
  getStats(): CacheStats;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number | null;
}

/**
 * Bounded in-memory LRU + TTL cache implementing ICacheProvider.
 * Phase 3 can swap in a Redis-backed implementation of ICacheProvider without changing callers.
 */
export class InMemoryTTLCache implements ICacheProvider {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;
  private readonly defaultTtlSeconds: number;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(options: { maxEntries?: number; defaultTtlSeconds?: number } = {}) {
    this.maxEntries = Math.max(1, options.maxEntries ?? 500);
    this.defaultTtlSeconds = Math.max(0, options.defaultTtlSeconds ?? 900);
  }

  public get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses += 1;
      return undefined;
    }

    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }

    // Refresh insertion order for LRU eviction.
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits += 1;
    return entry.value as T;
  }

  public set<T>(key: string, value: T, ttlSeconds?: number): void {
    const effectiveTtl = ttlSeconds ?? this.defaultTtlSeconds;
    if (effectiveTtl <= 0) {
      this.store.delete(key);
      return;
    }

    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      this.evictExpiredOrOldest();
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + effectiveTtl * 1000,
    });
  }

  public delete(key: string): boolean {
    return this.store.delete(key);
  }

  public has(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) {
      return false;
    }
    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  public clear(): void {
    this.store.clear();
  }

  public getStats(): CacheStats {
    this.pruneExpired();
    const total = this.hits + this.misses;
    return {
      entries: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      hitRate: total === 0 ? 0 : Number((this.hits / total).toFixed(4)),
    };
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt !== null && now >= entry.expiresAt) {
        this.store.delete(key);
      }
    }
  }

  private evictExpiredOrOldest(): void {
    this.pruneExpired();
    if (this.store.size < this.maxEntries) {
      return;
    }
    const oldestKey = this.store.keys().next().value;
    if (oldestKey !== undefined) {
      this.store.delete(oldestKey);
      this.evictions += 1;
    }
  }
}
