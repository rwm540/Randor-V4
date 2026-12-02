import type { SupabaseClient } from '@supabase/supabase-js';

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backendError?: boolean;
}

export type DbRateLimitFailMode = 'closed' | 'open';

// Note: In-memory sliding window limiter — enforces limits per-instance only (not shared across horizontal replicas).
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  check(key: string, maxRequests: number, windowMs: number, nowMs = Date.now()): RateLimitDecision {
    const cutoff = nowMs - windowMs;
    const prev = this.buckets.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
      this.buckets.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    recent.push(nowMs);
    this.buckets.set(key, recent);

    if (this.buckets.size > 5000) {
      for (const [bucketKey, timestamps] of this.buckets.entries()) {
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - recent.length),
      retryAfterSeconds: 0,
    };
  }
}

export class DbRateLimiter {
  async check(
    dbAdmin: SupabaseClient | null,
    key: string,
    maxRequests: number,
    windowSeconds: number,
    failMode: DbRateLimitFailMode
  ): Promise<RateLimitDecision> {
    if (!dbAdmin) {
      if (failMode === 'closed') {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: windowSeconds,
          backendError: true,
        };
      }
      return {
        allowed: true,
        remaining: maxRequests,
        retryAfterSeconds: 0,
      };
    }

    try {
      const { data, error } = await dbAdmin.rpc('paid_rate_limit_check', {
        p_key: key,
        p_max: maxRequests,
        p_window_seconds: windowSeconds,
      });

      if (error || typeof data !== 'boolean') {
        if (failMode === 'closed') {
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: windowSeconds,
            backendError: true,
          };
        }
        return {
          allowed: true,
          remaining: maxRequests,
          retryAfterSeconds: 0,
        };
      }

      return {
        allowed: data,
        remaining: data ? 1 : 0,
        retryAfterSeconds: data ? 0 : windowSeconds,
      };
    } catch {
      if (failMode === 'closed') {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: windowSeconds,
          backendError: true,
        };
      }
      return {
        allowed: true,
        remaining: maxRequests,
        retryAfterSeconds: 0,
      };
    }
  }
}
