import { isIP } from "node:net";
import type postgres from "postgres";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  consume(key: string, now?: number): Promise<RateLimitResult> | RateLimitResult;
}

export interface InMemoryRateLimiterOptions {
  maxRequests?: number;
  windowMs?: number;
  maxKeys?: number;
}

export interface ClientIpOptions {
  trustProxy?: boolean;
  remoteAddress?: string;
}

type Bucket = {
  count: number;
  resetAt: number;
};

/** Validates and normalizes IPv4/IPv6 client addresses (strips port & IPv4-mapped prefix). */
export function normalizeClientIp(raw: string | undefined | null): string | null {
  if (!raw) return null;
  let candidate = raw.trim();
  if (!candidate || candidate.length > 64) return null;

  if (candidate.startsWith("[")) {
    const closeBracket = candidate.indexOf("]");
    if (closeBracket === -1) return null;
    candidate = candidate.slice(1, closeBracket);
  } else {
    const lastColon = candidate.lastIndexOf(":");
    if (lastColon !== -1 && candidate.indexOf(":") === lastColon) {
      // IPv4 with port (e.g. 203.0.113.5:43123)
      const maybeIpv4 = candidate.slice(0, lastColon);
      if (isIP(maybeIpv4) === 4) {
        candidate = maybeIpv4;
      }
    }
  }

  if (candidate.toLowerCase().startsWith("::ffff:")) {
    const mapped = candidate.slice("::ffff:".length);
    if (isIP(mapped) === 4) return mapped;
  }

  return isIP(candidate) > 0 ? candidate : null;
}

/**
 * Extracts a validated client IP from socket address or trusted proxy headers.
 * Ignores client-supplied proxy headers when `trustProxy` is false so attackers
 * cannot spoof X-Forwarded-For / X-Vercel-Forwarded-For to bypass rate limits.
 */
export function extractClientIp(headers: Headers, options: ClientIpOptions = {}): string {
  const socketIp = normalizeClientIp(options.remoteAddress);
  const trustProxy = options.trustProxy ?? false;

  if (!trustProxy) {
    return socketIp ?? "unknown";
  }

  const vercelIp = normalizeClientIp(headers.get("x-vercel-forwarded-for")?.split(",")[0]);
  if (vercelIp) return vercelIp;

  const realIp = normalizeClientIp(headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedHeader = headers.get("x-forwarded-for");
  if (forwardedHeader) {
    const hops = forwardedHeader.split(",");
    // Rightmost validated hop is appended by the outermost trusted reverse proxy.
    for (let i = hops.length - 1; i >= 0; i -= 1) {
      const validHop = normalizeClientIp(hops[i]);
      if (validHop) return validHop;
    }
  }

  return socketIp ?? "unknown";
}

/**
 * Bounded per-isolate fixed-window rate limiter.
 * Used in local tests/dev and as automatic resilience fallback when external stores fail.
 */
export function createInMemoryRateLimiter(options: InMemoryRateLimiterOptions = {}): RateLimiter {
  const maxRequests = options.maxRequests ?? 10;
  const windowMs = options.windowMs ?? 60_000;
  const maxKeys = options.maxKeys ?? 10_000;
  const buckets = new Map<string, Bucket>();

  const evictExpired = (now: number) => {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  };

  return {
    consume(key, now = Date.now()) {
      const existing = buckets.get(key);
      if (!existing || existing.resetAt <= now) {
        if (buckets.size >= maxKeys) {
          evictExpired(now);
          if (buckets.size >= maxKeys) {
            const oldestKey = buckets.keys().next().value;
            if (oldestKey !== undefined) buckets.delete(oldestKey);
          }
        }
        const resetAt = now + windowMs;
        buckets.set(key, { count: 1, resetAt });
        return {
          allowed: true,
          limit: maxRequests,
          remaining: Math.max(0, maxRequests - 1),
          resetAt,
        };
      }

      if (existing.count >= maxRequests) {
        return {
          allowed: false,
          limit: maxRequests,
          remaining: 0,
          resetAt: existing.resetAt,
        };
      }

      existing.count += 1;
      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - existing.count),
        resetAt: existing.resetAt,
      };
    },
  };
}

export interface PostgresRateLimiterOptions {
  sqlClientProvider: () => postgres.Sql;
  maxRequests?: number;
  windowMs?: number;
  prefix?: string;
}

/**
 * Atomic PostgreSQL fixed-window distributed rate limiter backed by `public.api_rate_limits`.
 * Shared cleanly across concurrent Vercel serverless isolates without extra infrastructure.
 */
export function createPostgresRateLimiter(options: PostgresRateLimiterOptions): RateLimiter {
  const maxRequests = options.maxRequests ?? 10;
  const windowMs = options.windowMs ?? 60_000;
  const prefix = options.prefix ?? "enquiries:";

  return {
    async consume(key, now = Date.now()) {
      const sql = options.sqlClientProvider();
      const windowStart = Math.floor(now / windowMs) * windowMs;
      const resetAt = windowStart + windowMs;
      const rateKey = `${prefix}${key}`;
      const expiresAtIso = new Date(resetAt + windowMs).toISOString();

      const rows = await sql<{ count: number }[]>`
        INSERT INTO public.api_rate_limits (rate_key, window_start, count, expires_at)
        VALUES (${rateKey}, ${windowStart}, 1, ${expiresAtIso})
        ON CONFLICT (rate_key) DO UPDATE SET
          count = CASE
            WHEN public.api_rate_limits.window_start <> EXCLUDED.window_start THEN 1
            ELSE public.api_rate_limits.count + 1
          END,
          window_start = CASE
            WHEN public.api_rate_limits.window_start <> EXCLUDED.window_start THEN EXCLUDED.window_start
            ELSE public.api_rate_limits.window_start
          END,
          expires_at = CASE
            WHEN public.api_rate_limits.window_start <> EXCLUDED.window_start THEN EXCLUDED.expires_at
            ELSE public.api_rate_limits.expires_at
          END
        RETURNING count
      `;

      // Opportunistically clean expired buckets without blocking hot-path correctness.
      if (Math.random() < 0.02) {
        const cutoffIso = new Date(now).toISOString();
        void sql`DELETE FROM public.api_rate_limits WHERE expires_at < ${cutoffIso}`.catch(
          () => {},
        );
      }

      const currentCount = rows[0]?.count ?? 1;
      const allowed = currentCount <= maxRequests;
      return {
        allowed,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - currentCount),
        resetAt,
      };
    },
  };
}

export interface UpstashRateLimiterOptions {
  url: string;
  token: string;
  maxRequests?: number;
  windowMs?: number;
  prefix?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

type UpstashPipelineItem = { result?: unknown; error?: string };

/**
 * Distributed fixed-window rate limiter over Upstash Redis REST pipeline (`INCR` + `PEXPIRE NX`).
 */
export function createUpstashRateLimiter(options: UpstashRateLimiterOptions): RateLimiter {
  const baseUrl = options.url.replace(/\/+$/, "");
  const maxRequests = options.maxRequests ?? 10;
  const windowMs = options.windowMs ?? 60_000;
  const prefix = options.prefix ?? "rl:enquiries:";
  const timeoutMs = options.timeoutMs ?? 1_500;
  const fetchFn = options.fetchFn ?? fetch;

  return {
    async consume(key, now = Date.now()) {
      const windowSlot = Math.floor(now / windowMs);
      const resetAt = (windowSlot + 1) * windowMs;
      const redisKey = `${prefix}${key}:${windowSlot}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetchFn(`${baseUrl}/pipeline`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${options.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            ["INCR", redisKey],
            ["PEXPIRE", redisKey, String(windowMs + 5_000), "NX"],
          ]),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new Error(`Upstash REST returned status ${res.status}`);
        }

        const data = (await res.json()) as UpstashPipelineItem[];
        const first = data[0];
        if (!Array.isArray(data) || !first || first.error || typeof first.result !== "number") {
          throw new Error(`Unexpected Upstash response: ${first?.error ?? "invalid payload"}`);
        }

        const currentCount = first.result;
        return {
          allowed: currentCount <= maxRequests,
          limit: maxRequests,
          remaining: Math.max(0, maxRequests - currentCount),
          resetAt,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * Wraps a distributed rate limiter (Upstash or PostgreSQL) with a local fallback so temporary
 * store/migration issues never hard-block legitimate customers with a 500 error.
 */
export function createResilientRateLimiter(
  primary: RateLimiter,
  fallback: RateLimiter,
  onPrimaryError?: (err: unknown) => void,
): RateLimiter {
  return {
    async consume(key, now = Date.now()) {
      try {
        return await primary.consume(key, now);
      } catch (err) {
        onPrimaryError?.(err);
        return fallback.consume(key, now);
      }
    },
  };
}
