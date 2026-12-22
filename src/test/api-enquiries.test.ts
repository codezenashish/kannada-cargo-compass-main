import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import apiDefaultApp from "../../api/index";
import vercelApp from "../../api/index";
import { createApp, type CreateAppOptions } from "../server/app";
import { validateDeployEnv } from "../server/config/env";
import {
  createInMemoryRateLimiter,
  createResilientRateLimiter,
  createUpstashRateLimiter,
} from "../server/middleware/rate-limit";
import type { DatabaseService, EmailNotifier } from "../server/services/contracts";

const VALID_PAYLOAD = {
  name: "Asha Kulkarni",
  phone: "9900373149",
  from: "Hubballi",
  to: "Bengaluru",
  date: "",
  service: "Household shifting",
  lang: "en" as const,
  trap: "",
};

function createTestHarness(overrides: Partial<CreateAppOptions> = {}) {
  const ping = vi.fn<DatabaseService["ping"]>().mockResolvedValue(undefined);
  const insertEnquiry = vi.fn<DatabaseService["insertEnquiry"]>().mockResolvedValue(undefined);
  const notifyOwner = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined);

  let seq = 0;
  const app = createApp({
    db: { ping, insertEnquiry },
    emailNotifier: { notifyOwner },
    allowedOrigins: ["https://shrinidhipackers.example"],
    generateId: () => `11111111-1111-4111-8111-11111111111${++seq}`,
    ...overrides,
  });

  return { app, ping, insertEnquiry, notifyOwner };
}

function postEnquiry(
  app: ReturnType<typeof createApp>,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return app.request("http://localhost/api/enquiries", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost",
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Hono backend API", () => {
  describe("GET /api/health", () => {
    it("returns 200 with security headers and request ID when DB ping succeeds", async () => {
      const { app, ping } = createTestHarness();
      const res = await app.request("http://localhost/api/health", {
        headers: { "x-request-id": "req-health-1" },
      });

      expect(res.status).toBe(200);
      expect(ping).toHaveBeenCalledTimes(1);
      expect(res.headers.get("x-request-id")).toBe("req-health-1");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("cache-control")).toBe("no-store");

      const json = (await res.json()) as { ok: boolean; status: string; requestId: string };
      expect(json).toEqual({ ok: true, status: "healthy", requestId: "req-health-1" });
    });

    it("returns 503 without leaking internal DB errors when DB ping fails", async () => {
      const { app } = createTestHarness({
        db: {
          ping: vi.fn().mockRejectedValue(new Error("password authentication failed for postgres")),
          insertEnquiry: vi.fn(),
        },
      });
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const res = await app.request("http://localhost/api/health");
      errSpy.mockRestore();

      expect(res.status).toBe(503);
      const text = await res.text();
      expect(text).not.toContain("password");
      expect(JSON.parse(text)).toMatchObject({ ok: false, status: "unhealthy" });
    });
  });

  describe("POST /api/enquiries", () => {
    it("validates, persists via Drizzle repository, and notifies owner", async () => {
      const { app, insertEnquiry, notifyOwner } = createTestHarness();
      const res = await postEnquiry(app, VALID_PAYLOAD);

      expect(res.status).toBe(201);
      expect(res.headers.get("x-request-id")).toBeTruthy();

      const json = (await res.json()) as { ok: boolean; id: string; requestId: string };
      expect(json.ok).toBe(true);
      expect(json.id).toBe("11111111-1111-4111-8111-111111111111");

      expect(insertEnquiry).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "11111111-1111-4111-8111-111111111111",
          name: "Asha Kulkarni",
          phone: "9900373149",
          movingFrom: "Hubballi",
          movingTo: "Bengaluru",
          movingDate: null,
          service: "Household shifting",
          language: "en",
          requestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      );
      expect(notifyOwner).toHaveBeenCalledWith({
        id: "11111111-1111-4111-8111-111111111111",
        name: "Asha Kulkarni",
        phone: "9900373149",
        from: "Hubballi",
        to: "Bengaluru",
        date: "",
        service: "Household shifting",
        lang: "en",
      });
    });

    it("persists non-empty moving date and Kannada language", async () => {
      const { app, insertEnquiry } = createTestHarness();
      const res = await postEnquiry(app, {
        ...VALID_PAYLOAD,
        date: "2026-12-30",
        lang: "kn",
      });

      expect(res.status).toBe(201);
      expect(insertEnquiry).toHaveBeenCalledWith(
        expect.objectContaining({
          movingDate: "2026-12-30",
          language: "kn",
        }),
      );
    });

    it("rejects invalid enquiry payloads before persistence or email", async () => {
      const { app, insertEnquiry, notifyOwner } = createTestHarness();
      const res = await postEnquiry(app, { ...VALID_PAYLOAD, phone: "12345" });

      expect(res.status).toBe(400);
      expect(insertEnquiry).not.toHaveBeenCalled();
      expect(notifyOwner).not.toHaveBeenCalled();
      const json = (await res.json()) as { ok: boolean; error: string };
      expect(json.ok).toBe(false);
      expect(json.error).toBe("Validation failed");
    });

    it("rejects malformed JSON and non-object JSON before persistence", async () => {
      const { app, insertEnquiry } = createTestHarness();

      const badJsonRes = await postEnquiry(app, "{broken");
      expect(badJsonRes.status).toBe(400);

      const arrayRes = await postEnquiry(app, "[1, 2, 3]");
      expect(arrayRes.status).toBe(400);
      expect(insertEnquiry).not.toHaveBeenCalled();
    });

    it("rejects honeypot submissions before database insertion or email", async () => {
      const { app, insertEnquiry, notifyOwner } = createTestHarness();
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const res = await postEnquiry(app, { ...VALID_PAYLOAD, trap: "https://spam.example" });
      warnSpy.mockRestore();

      expect(res.status).toBe(400);
      expect(insertEnquiry).not.toHaveBeenCalled();
      expect(notifyOwner).not.toHaveBeenCalled();
      const json = (await res.json()) as { ok: boolean; error: string };
      expect(json.ok).toBe(false);
    });

    it("enforces body size limit with 413 Payload Too Large", async () => {
      const { app, insertEnquiry } = createTestHarness({ maxBodyBytes: 256 });
      const oversized = { ...VALID_PAYLOAD, from: "A".repeat(400) };

      const res = await postEnquiry(app, oversized);
      expect(res.status).toBe(413);
      expect(insertEnquiry).not.toHaveBeenCalled();
    });

    it("rejects missing or unsupported Content-Type with 415", async () => {
      const { app, insertEnquiry } = createTestHarness();
      const textPlain = await app.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "text/plain",
          origin: "http://localhost",
        },
        body: JSON.stringify(VALID_PAYLOAD),
      });

      expect(textPlain.status).toBe(415);

      const missingType = await app.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: { origin: "http://localhost" },
        body: JSON.stringify(VALID_PAYLOAD),
      });

      expect(missingType.status).toBe(415);
      expect(insertEnquiry).not.toHaveBeenCalled();
    });

    it("rejects invalid calendar dates and control characters before persistence", async () => {
      const { app, insertEnquiry } = createTestHarness();

      const badDate = await postEnquiry(app, { ...VALID_PAYLOAD, date: "2026-02-31" });
      expect(badDate.status).toBe(400);

      const nullByte = await postEnquiry(app, { ...VALID_PAYLOAD, name: "Bad\u0000User" });
      expect(nullByte.status).toBe(400);
      expect(insertEnquiry).not.toHaveBeenCalled();
    });

    it("blocks X-Forwarded-Host spoofing by default and allows Vercel previews when trustProxy is true", async () => {
      const { app, insertEnquiry } = createTestHarness();
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const untrusted = await postEnquiry(app, VALID_PAYLOAD, {
        origin: "https://evil.example",
      });
      expect(untrusted.status).toBe(403);
      expect(untrusted.headers.get("access-control-allow-origin")).toBeNull();

      const spoofedForwardedHost = await app.request("https://real-host.example/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          host: "real-host.example",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "evil.example",
          origin: "https://evil.example",
        },
        body: JSON.stringify(VALID_PAYLOAD),
      });
      expect(spoofedForwardedHost.status).toBe(403);
      expect(spoofedForwardedHost.headers.get("access-control-allow-origin")).toBeNull();

      const badReferer = await app.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          referer: "https://evil.example/attack",
        },
        body: JSON.stringify(VALID_PAYLOAD),
      });
      expect(badReferer.status).toBe(403);

      const crossSite = await app.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "cross-site",
        },
        body: JSON.stringify(VALID_PAYLOAD),
      });
      expect(crossSite.status).toBe(403);
      expect(insertEnquiry).not.toHaveBeenCalled();

      const trustedProxyApp = createTestHarness({ trustProxy: true }).app;
      const previewSameOrigin = await trustedProxyApp.request("https://internal/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "spm-preview-123.vercel.app",
          origin: "https://spm-preview-123.vercel.app",
        },
        body: JSON.stringify(VALID_PAYLOAD),
      });
      expect(previewSameOrigin.status).toBe(201);
      expect(previewSameOrigin.headers.get("access-control-allow-origin")).toBe(
        "https://spm-preview-123.vercel.app",
      );

      const configuredOrigin = await postEnquiry(app, VALID_PAYLOAD, {
        origin: "https://shrinidhipackers.example",
      });
      expect(configuredOrigin.status).toBe(201);
      expect(configuredOrigin.headers.get("access-control-allow-origin")).toBe(
        "https://shrinidhipackers.example",
      );

      warnSpy.mockRestore();
    });

    it("enforces rate limiting with trusted proxy IP extraction, ignoring spoofed headers when untrusted", async () => {
      let currentMs = 1_000_000;
      const { app } = createTestHarness({
        trustProxy: true,
        rateLimiter: createInMemoryRateLimiter({ maxRequests: 2, windowMs: 60_000 }),
        now: () => currentMs,
      });
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      const r1 = await postEnquiry(app, VALID_PAYLOAD, { "x-vercel-forwarded-for": "203.0.113.5" });
      const r2 = await postEnquiry(app, VALID_PAYLOAD, { "x-vercel-forwarded-for": "203.0.113.5" });
      const r3 = await postEnquiry(app, VALID_PAYLOAD, { "x-vercel-forwarded-for": "203.0.113.5" });

      expect(r1.status).toBe(201);
      expect(r2.status).toBe(201);
      expect(r3.status).toBe(429);
      expect(r3.headers.get("retry-after")).toBe("60");
      expect(r3.headers.get("x-ratelimit-remaining")).toBe("0");

      // Different IP is unaffected; window expiration resets limit.
      const otherIp = await postEnquiry(app, VALID_PAYLOAD, {
        "x-vercel-forwarded-for": "203.0.113.99",
      });
      expect(otherIp.status).toBe(201);

      currentMs += 60_001;
      const afterWindow = await postEnquiry(app, VALID_PAYLOAD, {
        "x-vercel-forwarded-for": "203.0.113.5",
      });
      expect(afterWindow.status).toBe(201);

      // With trustProxy disabled, spoofed forwarded IP headers cannot rotate rate-limit buckets.
      const strictApp = createTestHarness({
        trustProxy: false,
        rateLimiter: createInMemoryRateLimiter({ maxRequests: 1, windowMs: 60_000 }),
      }).app;
      const s1 = await postEnquiry(strictApp, VALID_PAYLOAD, { "x-forwarded-for": "198.51.100.1" });
      const s2 = await postEnquiry(strictApp, VALID_PAYLOAD, { "x-forwarded-for": "198.51.100.2" });
      expect(s1.status).toBe(201);
      expect(s2.status).toBe(429);

      warnSpy.mockRestore();
    });

    it("deduplicates repeated submissions via Idempotency-Key and rejects key reuse with different payload", async () => {
      const { app, insertEnquiry, notifyOwner } = createTestHarness();

      const badKey = await postEnquiry(app, VALID_PAYLOAD, { "idempotency-key": "short" });
      expect(badKey.status).toBe(400);
      expect(insertEnquiry).not.toHaveBeenCalled();

      const first = await postEnquiry(app, VALID_PAYLOAD, {
        "idempotency-key": "idem-key-0001",
      });
      expect(first.status).toBe(201);
      const firstBody = (await first.json()) as { ok: boolean; id: string };

      const replay = await postEnquiry(app, VALID_PAYLOAD, {
        "idempotency-key": "idem-key-0001",
      });
      expect(replay.status).toBe(200);
      expect(await replay.json()).toMatchObject({
        ok: true,
        id: firstBody.id,
        deduplicated: true,
      });
      expect(insertEnquiry).toHaveBeenCalledTimes(1);
      expect(notifyOwner).toHaveBeenCalledTimes(1);

      const mismatch = await postEnquiry(
        app,
        { ...VALID_PAYLOAD, to: "Mumbai" },
        { "idempotency-key": "idem-key-0001" },
      );
      expect(mismatch.status).toBe(409);
      expect(insertEnquiry).toHaveBeenCalledTimes(1);
      expect(notifyOwner).toHaveBeenCalledTimes(1);
    });

    it("sets API CSP and strict Cache-Control headers on API responses", async () => {
      const { app } = createTestHarness();
      const res = await app.request("http://localhost/api/health");

      expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
      expect(res.headers.get("x-frame-options")).toBe("DENY");
      expect(res.headers.get("cache-control")).toBe("no-store");
    });

    it("supports Upstash Redis REST distributed rate limiter with automatic memory fallback", async () => {
      let counter = 0;
      const upstashFetch = vi.fn<typeof fetch>().mockImplementation(async () => {
        counter += 1;
        return new Response(JSON.stringify([{ result: counter }, { result: 1 }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      });

      const primary = createUpstashRateLimiter({
        url: "https://redis.upstash.example",
        token: "tok_secret_123",
        maxRequests: 1,
        windowMs: 60_000,
        fetchFn: upstashFetch,
      });
      const fallback = createInMemoryRateLimiter({ maxRequests: 2, windowMs: 60_000 });
      const onPrimaryError = vi.fn();
      const limiter = createResilientRateLimiter(primary, fallback, onPrimaryError);

      expect((await limiter.consume("1.2.3.4", 60_000)).allowed).toBe(true);
      expect((await limiter.consume("1.2.3.4", 60_000)).allowed).toBe(false);

      upstashFetch.mockRejectedValueOnce(new Error("Upstash outage"));
      const degraded = await limiter.consume("5.6.7.8", 60_000);
      expect(degraded.allowed).toBe(true);
      expect(onPrimaryError).toHaveBeenCalledTimes(1);
    });

    it("returns sanitized 500 via centralized error handler when DB insert fails", async () => {
      const { app, notifyOwner } = createTestHarness({
        db: {
          ping: vi.fn(),
          insertEnquiry: vi
            .fn()
            .mockRejectedValue(new Error("connection refused postgres://secret")),
        },
      });
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await postEnquiry(app, VALID_PAYLOAD);
      errSpy.mockRestore();

      expect(res.status).toBe(500);
      expect(notifyOwner).not.toHaveBeenCalled();
      const bodyText = await res.text();
      expect(bodyText).not.toContain("secret");
      expect(JSON.parse(bodyText)).toMatchObject({
        ok: false,
        error: "Internal server error",
      });
    });

    it("still returns 201 when email notification throws after DB insert succeeds", async () => {
      const { app, insertEnquiry } = createTestHarness({
        emailNotifier: {
          notifyOwner: vi.fn().mockRejectedValue(new Error("Resend timeout")),
        },
      });
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

      const res = await postEnquiry(app, VALID_PAYLOAD);
      errSpy.mockRestore();

      expect(res.status).toBe(201);
      expect(insertEnquiry).toHaveBeenCalledTimes(1);
    });
  });

  describe("Vercel entry & routing compatibility", () => {
    it("api/index.ts exports a Hono app without connecting to production DB on import", async () => {
      const res = await apiDefaultApp.request("http://localhost/api/nonexistent");
      expect(res.status).toBe(404);
      const json = (await res.json()) as { ok: boolean; error: string };
      expect(json.ok).toBe(false);
    });

    it("vercel.json configures single-project Vite + Hono settings and rewrites", () => {
      const raw = fs.readFileSync(path.resolve(process.cwd(), "vercel.json"), "utf8");
      const config = JSON.parse(raw) as {
        framework: string;
        installCommand: string;
        buildCommand: string;
        outputDirectory: string;
        functions: Record<string, { maxDuration?: number }>;
        headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
        rewrites: Array<{ source: string; destination: string }>;
      };

      expect(config.framework).toBe("vite");
      expect(config.installCommand).toBe("pnpm install --frozen-lockfile");
      expect(config.buildCommand).toBe("pnpm build");
      expect(config.outputDirectory).toBe("dist");
      expect(config.functions["api/index.ts"]?.maxDuration).toBe(60);

      const rootHeaders = config.headers.find((h) => h.source === "/(.*)")?.headers ?? [];
      expect(rootHeaders.map((h) => h.key)).toEqual(
        expect.arrayContaining([
          "X-Content-Type-Options",
          "X-Frame-Options",
          "Referrer-Policy",
          "Permissions-Policy",
          "Strict-Transport-Security",
          "Content-Security-Policy",
        ]),
      );
      const csp = rootHeaders.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("frame-src https://www.google.com https://maps.google.com");

      expect(config.rewrites[0]).toEqual({
        source: "/api/:path*",
        destination: "/api/index",
      });
      expect(config.rewrites[1]).toEqual({
        source: "/((?!api(?:/|$)).*)",
        destination: "/index.html",
      });

      const spaRegex = new RegExp(`^${config.rewrites[1]!.source}$`);
      expect(spaRegex.test("/")).toBe(true);
      expect(spaRegex.test("/about")).toBe(true);
      expect(spaRegex.test("/api")).toBe(false);
      expect(spaRegex.test("/api/health")).toBe(false);
      expect(spaRegex.test("/api/enquiries")).toBe(false);
    });

    it("serves API responses through the Vercel entry point", async () => {
      const rejected = await vercelApp.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...VALID_PAYLOAD, trap: "filled" }),
      });
      expect(rejected.status).toBe(400);
      expect(await rejected.json()).toMatchObject({ error: "Invalid submission" });
      expect(rejected.headers.get("cache-control")).toBe("no-store");

      const missing = await vercelApp.request("http://localhost/api/unknown");
      expect(missing.status).toBe(404);
      expect(await missing.json()).toMatchObject({ error: "Not found" });
    });

    it("api/ and src/server/ modules use relative imports only (no Vite @/ alias) for Vercel bundler compatibility", () => {
      const serverFiles: string[] = [path.resolve(process.cwd(), "api/index.ts")];
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory() && entry.name !== "migrations") walk(full);
          else if (entry.isFile() && entry.name.endsWith(".ts")) serverFiles.push(full);
        }
      };
      walk(path.resolve(process.cwd(), "src/server"));

      for (const file of serverFiles) {
        const content = fs.readFileSync(file, "utf8");
        expect(content).not.toMatch(/from\s+["']@\//);
      }
    });

    it("validates deployment environment variables without leaking secrets", () => {
      const bad = validateDeployEnv(
        {
          DATABASE_URL: "postgresql://postgres:TopSecretPw@db.supabase.example:5432/postgres",
          VITE_RESEND_API_KEY: "re_leaked_key_12345",
          VERCEL_ENV: "preview",
        },
        { requireMigrationUrl: true, requireEmail: true },
      );

      expect(bad.ok).toBe(false);
      expect(bad.errors.join("\n")).not.toContain("TopSecretPw");
      expect(bad.errors.join("\n")).not.toContain("re_leaked_key_12345");
      expect(bad.warnings.join("\n")).toContain("Transaction Pooler port 6543");

      const good = validateDeployEnv(
        {
          DATABASE_URL:
            "postgresql://postgres.ref:Pw123@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require",
          DATABASE_MIGRATION_URL:
            "postgresql://postgres.ref:Pw123@aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require",
          RESEND_API_KEY: "re_live_example_123456",
          EMAIL_FROM: "Shrinidhi <noreply@shrinidhipackers.example>",
          OWNER_EMAIL: "owner@shrinidhipackers.example",
          CORS_ORIGIN: "https://shrinidhipackers.example",
          VERCEL: "1",
          VERCEL_ENV: "preview",
        },
        { requireMigrationUrl: true, requireEmail: true },
      );

      expect(good.ok).toBe(true);
      expect(good.errors).toEqual([]);
      expect(good.warnings).toEqual([]);
      expect(good.summary).toEqual({
        databaseConfigured: true,
        databasePort: "6543",
        migrationDatabaseConfigured: true,
        emailConfigured: true,
        corsOriginCount: 1,
        trustProxy: true,
        rateLimitBackend: "postgres",
      });
    });
  });
});
