type RateLimitEntry = {
  count: number;
  resetAt: number;
};

export class InMemoryRateLimiter {
  private readonly entries = new Map<string, RateLimitEntry>();
  private lastPrunedAt = 0;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, now = Date.now()) {
    if (this.entries.size > 10_000 && now - this.lastPrunedAt > this.windowMs) {
      for (const [entryKey, entry] of this.entries) {
        if (entry.resetAt <= now) {
          this.entries.delete(entryKey);
        }
      }
      this.lastPrunedAt = now;
    }

    const current = this.entries.get(key);

    if (!current || current.resetAt <= now) {
      this.entries.set(key, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return true;
    }

    if (current.count >= this.limit) return false;

    current.count += 1;
    return true;
  }
}

export function getClientIdentifier(request: Request) {
  const forwarded =
    request.headers.get("x-nf-client-connection-ip") ??
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for") ??
    request.headers.get("x-real-ip") ??
    "unknown";

  return forwarded.split(",")[0].trim() || "unknown";
}

export function getPaymentRateLimiter() {
  const globalStore = globalThis as typeof globalThis & {
    __roadsterPaymentRateLimiter?: InMemoryRateLimiter;
  };

  if (!globalStore.__roadsterPaymentRateLimiter) {
    globalStore.__roadsterPaymentRateLimiter =
      new InMemoryRateLimiter(10, 60_000);
  }

  return globalStore.__roadsterPaymentRateLimiter;
}
