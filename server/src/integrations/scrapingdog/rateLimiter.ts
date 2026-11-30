export interface RateLimiterStats {
  requestsPerSecond: number;
  maxConcurrent: number;
  activeCount: number;
  queuedCount: number;
  totalExecuted: number;
  totalThrottled: number;
}

interface QueuedTask {
  run: () => void;
}

/**
 * Token-bucket + bounded-concurrency scheduler for outbound ScrapingDog requests.
 */
export class ScrapingDogRateLimiter {
  private readonly maxConcurrent: number;
  private readonly minIntervalMs: number;
  private activeCount = 0;
  private nextAvailableSlotAt = 0;
  private totalExecuted = 0;
  private totalThrottled = 0;
  private readonly queue: QueuedTask[] = [];
  private drainScheduled = false;

  constructor(options: { requestsPerSecond?: number; maxConcurrent?: number } = {}) {
    const rps = Math.max(0.5, options.requestsPerSecond ?? 5);
    this.maxConcurrent = Math.max(1, options.maxConcurrent ?? 3);
    this.minIntervalMs = Math.floor(1000 / rps);
  }

  public async schedule<T>(task: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const execute = () => {
        this.activeCount += 1;
        this.totalExecuted += 1;

        Promise.resolve()
          .then(task)
          .then(resolve, reject)
          .finally(() => {
            this.activeCount = Math.max(0, this.activeCount - 1);
            this.scheduleDrain();
          });
      };

      if (this.activeCount >= this.maxConcurrent || Date.now() < this.nextAvailableSlotAt || this.queue.length > 0) {
        this.totalThrottled += 1;
      }

      this.queue.push({ run: execute });
      this.scheduleDrain();
    });
  }

  public getStats(): RateLimiterStats {
    return {
      requestsPerSecond: Number((1000 / Math.max(1, this.minIntervalMs)).toFixed(2)),
      maxConcurrent: this.maxConcurrent,
      activeCount: this.activeCount,
      queuedCount: this.queue.length,
      totalExecuted: this.totalExecuted,
      totalThrottled: this.totalThrottled,
    };
  }

  private scheduleDrain(): void {
    if (this.drainScheduled || this.queue.length === 0) {
      return;
    }
    if (this.activeCount >= this.maxConcurrent) {
      return;
    }

    const now = Date.now();
    const waitMs = Math.max(0, this.nextAvailableSlotAt - now);
    this.drainScheduled = true;

    setTimeout(() => {
      this.drainScheduled = false;
      this.drain();
    }, waitMs);
  }

  private drain(): void {
    while (this.queue.length > 0 && this.activeCount < this.maxConcurrent) {
      const now = Date.now();
      if (now < this.nextAvailableSlotAt) {
        this.scheduleDrain();
        return;
      }

      const nextTask = this.queue.shift();
      if (!nextTask) {
        return;
      }

      this.nextAvailableSlotAt = now + this.minIntervalMs;
      nextTask.run();
    }
  }
}
