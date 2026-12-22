import type { Context } from "hono";
import type { AppEnv } from "../http";
import { getSqlClient } from "../db/client";
import { redactSensitiveError, validateUpstashEnv } from "../config/env";
import { logEvent } from "../logging";
import {
  createInMemoryRateLimiter,
  createPostgresRateLimiter,
  createResilientRateLimiter,
  createUpstashRateLimiter,
  extractClientIp,
  type RateLimiter,
} from "./rate-limit";

function extractNodeRemoteAddress(env: unknown): string | undefined {
  if (!env || typeof env !== "object") return undefined;
  const incoming = (env as { incoming?: { socket?: { remoteAddress?: unknown } } }).incoming;
  const addr = incoming?.socket?.remoteAddress;
  return typeof addr === "string" ? addr : undefined;
}

export function createDefaultRateLimiter(): RateLimiter {
  const fallback = createInMemoryRateLimiter({ maxRequests: 10, windowMs: 60_000 });
  const hasUpstashKeys = Boolean(
    process.env["UPSTASH_REDIS_REST_URL"] || process.env["UPSTASH_REDIS_REST_TOKEN"],
  );

  if (hasUpstashKeys) {
    try {
      const upstashEnv = validateUpstashEnv(process.env);
      if (upstashEnv) {
        return createResilientRateLimiter(
          createUpstashRateLimiter({
            url: upstashEnv.url,
            token: upstashEnv.token,
            maxRequests: 10,
            windowMs: 60_000,
          }),
          fallback,
          (err) =>
            logEvent("warn", "rate_limiter_fallback", {
              backend: "upstash",
              message: redactSensitiveError(err),
            }),
        );
      }
    } catch (err) {
      logEvent("error", "rate_limiter_config_invalid", {
        backend: "upstash",
        message: redactSensitiveError(err),
      });
    }
  }

  if (process.env["DATABASE_URL"]?.trim()) {
    return createResilientRateLimiter(
      createPostgresRateLimiter({
        sqlClientProvider: getSqlClient,
        maxRequests: 10,
        windowMs: 60_000,
      }),
      fallback,
      (err) =>
        logEvent("warn", "rate_limiter_fallback", {
          backend: "postgres",
          message: redactSensitiveError(err),
        }),
    );
  }

  return fallback;
}

export function createEnquiryRateLimit(
  rateLimiter: RateLimiter,
  trustProxy: boolean,
  now: () => number,
) {
  return async (c: Context<AppEnv>) => {
    const remoteAddress = extractNodeRemoteAddress(c.env);
    const ip = extractClientIp(c.req.raw.headers, {
      trustProxy,
      ...(remoteAddress !== undefined ? { remoteAddress } : {}),
    });
    const currentNow = now();
    const limitResult = await rateLimiter.consume(ip, currentNow);

    c.header("X-RateLimit-Limit", String(limitResult.limit));
    c.header("X-RateLimit-Remaining", String(limitResult.remaining));

    if (!limitResult.allowed) {
      const retryAfterSeconds = Math.max(1, Math.ceil((limitResult.resetAt - currentNow) / 1000));
      c.header("Retry-After", String(retryAfterSeconds));
      logEvent("warn", "rate_limit_exceeded", {
        requestId: c.get("requestId"),
        ip,
      });
      return c.json(
        {
          ok: false,
          error: "Too many requests",
          requestId: c.get("requestId"),
        },
        429,
      );
    }
    return undefined;
  };
}
