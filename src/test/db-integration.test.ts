import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { count, DrizzleQueryError, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "../server/app";
import { closeDb, createDbClient, type ManagedDbClient } from "../server/db/client";
import { createDrizzleDatabaseService } from "../server/repositories/enquiry";
import { ENQUIRY_DB_BASELINE, movingEnquiries } from "../server/db/schema";
import { inspectDatabaseMetadata } from "../server/db/verify";
import {
  assertNoClientSecretLeaks,
  parsePostgresUrl,
  redactSensitiveError,
  validateUpstashEnv,
} from "../server/config/env";
import { createPostgresRateLimiter } from "../server/middleware/rate-limit";
import type { EmailNotifier } from "../server/services/contracts";

const HAS_LOCAL_POSTGRES = fs.existsSync("/usr/bin/initdb") && fs.existsSync("/usr/bin/pg_ctl");

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (!address || typeof address === "string") {
        srv.close(() => reject(new Error("Could not acquire ephemeral port")));
        return;
      }
      const { port } = address;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

describe("Server env validation and error redaction", () => {
  it("validates runtime and migration PostgreSQL URLs without echoing secrets", () => {
    expect(() => parsePostgresUrl(undefined, "DATABASE_URL")).toThrowError(
      "Missing DATABASE_URL environment variable.",
    );

    expect(() =>
      parsePostgresUrl("https://user:supersecret@example.com/postgres", "DATABASE_URL"),
    ).toThrowError("Invalid DATABASE_URL: protocol must be postgres:// or postgresql://.");

    expect(() =>
      parsePostgresUrl("postgresql://postgres:my-secret-pw@db.example.com:6543", "DATABASE_URL"),
    ).toThrowError("Invalid DATABASE_URL: database name path is required.");

    const runtime = parsePostgresUrl(
      "postgresql://postgres:pw@localhost:6543/postgres",
      "DATABASE_URL",
    );
    const migration = parsePostgresUrl(
      "postgresql://postgres:pw@localhost:5432/postgres",
      "DATABASE_MIGRATION_URL",
    );

    expect(runtime.port).toBe("6543");
    expect(migration.port).toBe("5432");
  });

  it("blocks server secrets placed under VITE_* variables", () => {
    expect(() =>
      assertNoClientSecretLeaks({ VITE_DATABASE_URL: "postgresql://postgres:pw@host/db" }),
    ).toThrowError(
      "Security violation: server secret VITE_DATABASE_URL must not use VITE_ prefix.",
    );

    expect(() => assertNoClientSecretLeaks({ VITE_RESEND_API_KEY: "re_123" })).toThrowError(
      "Security violation: server secret VITE_RESEND_API_KEY must not use VITE_ prefix.",
    );

    expect(() =>
      assertNoClientSecretLeaks({ VITE_UPSTASH_REDIS_REST_TOKEN: "secret" }),
    ).toThrowError(
      "Security violation: server secret VITE_UPSTASH_REDIS_REST_TOKEN must not use VITE_ prefix.",
    );

    expect(() =>
      createDbClient("postgresql://postgres:pw@db.supabase.co:6543/postgres?sslmode=disable"),
    ).toThrowError("sslmode=disable is not permitted for non-local databases");

    expect(() =>
      validateUpstashEnv({ UPSTASH_REDIS_REST_URL: "https://redis.upstash.example" }),
    ).toThrowError("must both be configured together");
  });

  it("omits enquiry parameters from database error logs", () => {
    const error = new DrizzleQueryError("INSERT INTO moving_enquiries VALUES ($1)", [
      "Synthetic Customer",
    ]);
    expect(redactSensitiveError(error)).toBe("Database query failed");
  });

  it("redacts PostgreSQL credentials and password parameters from error strings", () => {
    const err = new Error(
      "connect failed for postgresql://postgres.abc:TopSecretPass99@aws-0.pooler.supabase.com:6543/postgres password=InlineSecret",
    );
    const redacted = redactSensitiveError(err);

    expect(redacted).not.toContain("TopSecretPass99");
    expect(redacted).not.toContain("InlineSecret");
    expect(redacted).toContain("postgresql://[REDACTED]@");
    expect(redacted).toContain("password=[REDACTED]");
  });
});

describe.skipIf(!HAS_LOCAL_POSTGRES)("Isolated PostgreSQL + Drizzle ORM integration", () => {
  let pgDataDir: string;
  let pgPort: number;
  let managed: ManagedDbClient;
  let testDbUrl: string;

  beforeAll(async () => {
    pgDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "spm-pg-test-"));
    pgPort = await getFreePort();

    execFileSync(
      "/usr/bin/initdb",
      ["-D", pgDataDir, "-U", "postgres", "-A", "trust", "--encoding=UTF8", "--no-sync"],
      { stdio: "pipe" },
    );

    execFileSync(
      "/usr/bin/pg_ctl",
      [
        "-D",
        pgDataDir,
        "-l",
        path.join(pgDataDir, "postgres.log"),
        "-o",
        `-k ${pgDataDir} -h 127.0.0.1 -p ${pgPort}`,
        "start",
      ],
      { stdio: "pipe" },
    );

    testDbUrl = `postgresql://postgres@127.0.0.1:${pgPort}/postgres`;
    managed = createDbClient(testDbUrl, { max: 2 });

    // Create Supabase's service_role locally so the exact migration SQL runs verbatim.
    await managed.sqlClient.unsafe("CREATE ROLE service_role NOLOGIN;");
    const sql0000 = fs.readFileSync(
      path.resolve(process.cwd(), "src/server/db/migrations/0000_create_moving_enquiries.sql"),
      "utf8",
    );
    const sql0001 = fs.readFileSync(
      path.resolve(process.cwd(), "src/server/db/migrations/0001_tiny_quicksilver.sql"),
      "utf8",
    );
    await managed.sqlClient.unsafe(sql0000);
    await managed.sqlClient.unsafe(sql0001);
  }, 30_000);

  afterAll(async () => {
    await closeDb();
    if (managed) {
      await managed.close();
    }
    if (pgDataDir && fs.existsSync(pgDataDir)) {
      try {
        execFileSync("/usr/bin/pg_ctl", ["-D", pgDataDir, "stop", "-m", "immediate"], {
          stdio: "pipe",
        });
      } catch {
        // Ignore if already stopped.
      }
      fs.rmSync(pgDataDir, { recursive: true, force: true });
    }
  });

  function buildApp(
    notifyOwner = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined),
  ) {
    const db = createDrizzleDatabaseService(() => managed.db);
    return {
      app: createApp({
        db,
        emailNotifier: { notifyOwner },
        rateLimiter: createPostgresRateLimiter({
          sqlClientProvider: () => managed.sqlClient,
          prefix: "integration:",
        }),
      }),
      notifyOwner,
    };
  }

  async function countRows(): Promise<number> {
    const rows = await managed.db.select({ value: count() }).from(movingEnquiries);
    return rows[0]?.value ?? 0;
  }

  it("verifies database connectivity via GET /api/health", async () => {
    const { app } = buildApp();
    const res = await app.request("http://localhost/api/health");

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, status: "healthy" });
  });

  it("returns 503 without leaking credentials when Postgres is unreachable", async () => {
    const closedPort = await getFreePort();
    const brokenClient = createDbClient(
      `postgresql://postgres:VerySecretPassword@127.0.0.1:${closedPort}/postgres`,
      { max: 1, connectTimeoutSeconds: 1 },
    );
    const brokenApp = createApp({
      db: createDrizzleDatabaseService(() => brokenClient.db),
    });

    const errLogs: string[] = [];
    const errSpy = vi.spyOn(console, "error").mockImplementation((msg) => {
      errLogs.push(String(msg));
    });

    const res = await brokenApp.request("http://localhost/api/health");
    errSpy.mockRestore();
    await brokenClient.close();

    expect(res.status).toBe(503);
    const bodyText = await res.text();
    expect(bodyText).not.toContain("VerySecretPassword");
    expect(errLogs.join("\n")).not.toContain("VerySecretPassword");
  });

  it("persists valid EN and KN enquiries to PostgreSQL through POST /api/enquiries", async () => {
    const notifyOwner = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined);
    const { app } = buildApp(notifyOwner);

    const resEn = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        name: "Rohan Desai",
        phone: "9900373149",
        from: "Hubballi",
        to: "Bengaluru",
        date: "",
        service: "Household shifting",
        lang: "en",
        trap: "",
      }),
    });

    expect(resEn.status).toBe(201);
    const jsonEn = (await resEn.json()) as { ok: boolean; id: string };
    expect(jsonEn.ok).toBe(true);

    const savedEn = await managed.db
      .select()
      .from(movingEnquiries)
      .where(eq(movingEnquiries.id, jsonEn.id));
    expect(savedEn).toHaveLength(1);
    expect(savedEn[0]).toMatchObject({
      id: jsonEn.id,
      name: "Rohan Desai",
      phone: "9900373149",
      movingFrom: "Hubballi",
      movingTo: "Bengaluru",
      movingDate: null,
      service: "Household shifting",
      language: "en",
    });
    expect(savedEn[0]?.createdAt).toBeInstanceOf(Date);

    const resKn = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        name: "ಆಶಾ",
        phone: "9113561262",
        from: "ಧಾರವಾಡ",
        to: "ಮೈಸೂರು",
        date: "2026-12-30",
        service: "Office relocation",
        lang: "kn",
        trap: "",
      }),
    });

    expect(resKn.status).toBe(201);
    const jsonKn = (await resKn.json()) as { ok: boolean; id: string };
    const savedKn = await managed.db
      .select()
      .from(movingEnquiries)
      .where(eq(movingEnquiries.id, jsonKn.id));
    expect(savedKn[0]).toMatchObject({
      movingDate: "2026-12-30",
      language: "kn",
    });
    expect(notifyOwner).toHaveBeenCalledTimes(2);
  });

  it("never inserts database rows for invalid payloads or honeypot submissions", async () => {
    const { app, notifyOwner } = buildApp();
    const beforeCount = await countRows();
    const beforeBuckets = await managed.sqlClient`SELECT * FROM public.api_rate_limits`;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const invalidRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        name: "Bad Phone",
        phone: "1234567890",
        from: "Hubballi",
        to: "Pune",
        date: "",
        service: "Local shifting",
        lang: "en",
        trap: "",
      }),
    });
    expect(invalidRes.status).toBe(400);

    const honeypotRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        name: "Spam Bot",
        phone: "9900373149",
        from: "Hubballi",
        to: "Delhi",
        date: "",
        service: "Intercity relocation",
        lang: "en",
        trap: "https://spam-link.example",
      }),
    });
    expect(honeypotRes.status).toBe(400);

    const badJsonRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: "{not-json",
    });
    expect(badJsonRes.status).toBe(400);

    const badOriginRes = await app.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({
        name: "Evil Origin",
        phone: "9900373149",
        from: "Hubballi",
        to: "Goa",
        date: "",
        service: "Local shifting",
        lang: "en",
        trap: "",
      }),
    });
    expect(badOriginRes.status).toBe(403);

    warnSpy.mockRestore();

    const afterCount = await countRows();
    expect(afterCount).toBe(beforeCount);
    expect(await managed.sqlClient`SELECT * FROM public.api_rate_limits`).toEqual(beforeBuckets);
    expect(notifyOwner).not.toHaveBeenCalled();
  });

  it("inspects schema, verifies RLS/permissions, prevents duplicate table creation, and upgrades 0000 -> 0001", async () => {
    await managed.sqlClient.unsafe("CREATE DATABASE spm_upgrade_test;");
    const upgradeUrl = testDbUrl.replace(/\/postgres$/, "/spm_upgrade_test");
    const upgradeClient = createDbClient(upgradeUrl, { max: 2 });

    try {
      const sql0000 = fs.readFileSync(
        path.resolve(process.cwd(), "src/server/db/migrations/0000_create_moving_enquiries.sql"),
        "utf8",
      );
      await upgradeClient.sqlClient.unsafe(sql0000);

      const preReport = await inspectDatabaseMetadata(upgradeClient.sqlClient);
      expect(preReport.tableExists).toBe(true);
      expect(preReport.rlsEnabled).toBe(true);
      expect(preReport.indexExists).toBe(true);
      expect(preReport.missingColumns).toEqual([]);
      expect(preReport.hardenedSchemaReady).toBe(false);
      expect(preReport.unsafePublicPolicies).toEqual([]);
      expect(preReport.unsafePublicGrants).toEqual([]);
      expect(preReport.trackingState).toBe("untracked_existing_table");
      expect(preReport.safeToRunDrizzleMigrate).toBe(false);

      // Preserve a pre-existing baseline row across migration 0000 -> 0001.
      const legacyId = "00000000-0000-4000-8000-000000000001";
      await upgradeClient.sqlClient`
        INSERT INTO public.moving_enquiries (id, name, phone, moving_from, moving_to, service, language)
        VALUES (${legacyId}, 'Legacy Row', '9900373149', 'Hubballi', 'Dharwad', 'Local shifting', 'en')
      `;

      // Baseline Drizzle tracking table in the upgrade DB, matching existing 0000 SQL.
      await upgradeClient.sqlClient.unsafe(`
        CREATE SCHEMA IF NOT EXISTS drizzle;
        CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
          id SERIAL PRIMARY KEY,
          hash text NOT NULL,
          created_at bigint
        );
      `);
      await upgradeClient.sqlClient`
        INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
        VALUES ('different-migration', ${ENQUIRY_DB_BASELINE.migrationWhen})
      `;
      const mismatchedReport = await inspectDatabaseMetadata(upgradeClient.sqlClient);
      expect(mismatchedReport.trackingState).toBe("hash_mismatch");
      expect(mismatchedReport.safeToRunDrizzleMigrate).toBe(false);

      await upgradeClient.sqlClient`
        UPDATE drizzle.__drizzle_migrations SET hash = ${ENQUIRY_DB_BASELINE.migrationSqlSha256}
      `;

      const midReport = await inspectDatabaseMetadata(upgradeClient.sqlClient);
      expect(midReport.trackingState).toBe("tracked");
      expect(midReport.safeToRunDrizzleMigrate).toBe(true);

      // Drizzle migrator skips 0000 without duplicate CREATE TABLE and applies 0001 hardening cleanly.
      await expect(
        migrate(upgradeClient.db, {
          migrationsFolder: path.resolve(process.cwd(), "src/server/db/migrations"),
        }),
      ).resolves.toBeUndefined();

      const postReport = await inspectDatabaseMetadata(upgradeClient.sqlClient);
      expect(postReport.hardenedSchemaReady).toBe(true);
      expect(postReport.rateLimitTableExists).toBe(true);
      expect(postReport.rateLimitRlsEnabled).toBe(true);
      expect(postReport.idempotencyIndexExists).toBe(true);
      expect(postReport.unsafePublicPolicies).toEqual([]);
      expect(postReport.unsafePublicGrants).toEqual([]);

      await upgradeClient.sqlClient`GRANT SELECT ON public.moving_enquiries TO PUBLIC`;
      const exposedReport = await inspectDatabaseMetadata(upgradeClient.sqlClient);
      expect(exposedReport.unsafePublicGrants).toContain("moving_enquiries:PUBLIC:SELECT");
      expect(exposedReport.hardenedSchemaReady).toBe(false);
      await upgradeClient.sqlClient`REVOKE SELECT ON public.moving_enquiries FROM PUBLIC`;

      const preserved = await upgradeClient.db
        .select()
        .from(movingEnquiries)
        .where(eq(movingEnquiries.id, legacyId));
      expect(preserved).toHaveLength(1);
      expect(preserved[0]?.idempotencyKey).toBeNull();
    } finally {
      await upgradeClient.close();
    }
  });

  it("prevents duplicate DB rows across independent isolates via Postgres idempotency", async () => {
    const notifyA = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined);
    const notifyB = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined);
    const db = createDrizzleDatabaseService(() => managed.db);

    const isolateA = createApp({ db, emailNotifier: { notifyOwner: notifyA } });
    const isolateB = createApp({ db, emailNotifier: { notifyOwner: notifyB } });

    const payload = {
      name: "Meera Nair",
      phone: "9845098450",
      from: "Hubballi",
      to: "Pune",
      date: "2026-12-25",
      service: "Intercity relocation",
      lang: "en" as const,
      trap: "",
    };

    const resA = await isolateA.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        "idempotency-key": "cross-isolate-key-101",
      },
      body: JSON.stringify(payload),
    });
    expect(resA.status).toBe(201);
    const bodyA = (await resA.json()) as { ok: boolean; id: string };

    // Second isolate has no shared memory cache; Postgres unique index blocks duplicate insert.
    const resB = await isolateB.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        "idempotency-key": "cross-isolate-key-101",
      },
      body: JSON.stringify(payload),
    });
    expect(resB.status).toBe(200);
    expect(await resB.json()).toMatchObject({ ok: true, id: bodyA.id, deduplicated: true });

    const matchingRows = await managed.db
      .select()
      .from(movingEnquiries)
      .where(eq(movingEnquiries.idempotencyKey, "cross-isolate-key-101"));
    expect(matchingRows).toHaveLength(1);
    expect(notifyA).toHaveBeenCalledTimes(1);
    expect(notifyB).not.toHaveBeenCalled();

    const conflictRes = await isolateB.request("http://localhost/api/enquiries", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        "idempotency-key": "cross-isolate-key-101",
      },
      body: JSON.stringify({ ...payload, to: "Chennai" }),
    });
    expect(conflictRes.status).toBe(409);
  });

  it("enforces distributed fixed-window rate limits across independent isolates via PostgreSQL", async () => {
    let nowMs = 2_000_000;
    const db = createDrizzleDatabaseService(() => managed.db);
    const sharedLimiter = createPostgresRateLimiter({
      sqlClientProvider: () => managed.sqlClient,
      maxRequests: 2,
      windowMs: 60_000,
      prefix: "test-dist:",
    });

    const isolate1 = createApp({
      db,
      emailNotifier: { notifyOwner: vi.fn().mockResolvedValue(undefined) },
      rateLimiter: sharedLimiter,
      trustProxy: true,
      now: () => nowMs,
    });
    const isolate2 = createApp({
      db,
      emailNotifier: { notifyOwner: vi.fn().mockResolvedValue(undefined) },
      rateLimiter: sharedLimiter,
      trustProxy: true,
      now: () => nowMs,
    });

    const send = (app: ReturnType<typeof createApp>, ip: string) =>
      app.request("http://localhost/api/enquiries", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost",
          "x-vercel-forwarded-for": ip,
        },
        body: JSON.stringify({
          name: "Rate Test",
          phone: "9900373149",
          from: "Hubballi",
          to: "Goa",
          date: "",
          service: "Local shifting",
          lang: "en",
          trap: "",
        }),
      });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await send(isolate1, "203.0.113.42")).status).toBe(201);
    expect((await send(isolate2, "203.0.113.42")).status).toBe(201);
    expect((await send(isolate1, "203.0.113.42")).status).toBe(429);

    nowMs += 60_001;
    expect((await send(isolate2, "203.0.113.42")).status).toBe(201);
    warnSpy.mockRestore();
  });

  it("simulates Vercel Preview runtime behavior (trusted proxy, DB rate limit, idempotency, honeypot)", async () => {
    const prevVercel = process.env["VERCEL"];
    const prevVercelEnv = process.env["VERCEL_ENV"];
    process.env["VERCEL"] = "1";
    process.env["VERCEL_ENV"] = "preview";

    try {
      const db = createDrizzleDatabaseService(() => managed.db);
      const notifyOwner = vi.fn<EmailNotifier["notifyOwner"]>().mockResolvedValue(undefined);
      const stagingApp = createApp({
        db,
        emailNotifier: { notifyOwner },
        rateLimiter: createPostgresRateLimiter({
          sqlClientProvider: () => managed.sqlClient,
          maxRequests: 2,
          windowMs: 60_000,
          prefix: "staging-preview:",
        }),
      });

      const previewOrigin = "https://kannada-cargo-preview.vercel.app";
      const previewUrl = "https://internal/api/enquiries";

      // Rejects untrusted cross-site origin in Vercel Preview
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const badOriginRes = await stagingApp.request(previewUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "kannada-cargo-preview.vercel.app",
          "x-vercel-forwarded-for": "198.51.100.77",
          origin: "https://attacker.example",
        },
        body: JSON.stringify({
          name: "Attacker",
          phone: "9900373149",
          from: "Hubballi",
          to: "Pune",
          date: "",
          service: "Local shifting",
          lang: "en",
          trap: "",
        }),
      });
      expect(badOriginRes.status).toBe(403);

      // Rejects honeypot `trap` before persistence or email
      const botRes = await stagingApp.request(previewUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "kannada-cargo-preview.vercel.app",
          "x-vercel-forwarded-for": "198.51.100.78",
          origin: previewOrigin,
        },
        body: JSON.stringify({
          name: "Bot",
          phone: "9900373149",
          from: "Hubballi",
          to: "Pune",
          date: "",
          service: "Local shifting",
          lang: "en",
          trap: "https://bot.example",
        }),
      });
      expect(botRes.status).toBe(400);

      // Legitimate preview submission -> 201, replay -> 200, next exceeds limit -> 429
      const okPayload = {
        name: "Staging Lead",
        phone: "9845011223",
        from: "Hubballi",
        to: "Bengaluru",
        date: "2026-12-31",
        service: "Household shifting",
        lang: "en" as const,
        trap: "",
      };

      const first = await stagingApp.request(previewUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "kannada-cargo-preview.vercel.app",
          "x-vercel-forwarded-for": "198.51.100.79",
          origin: previewOrigin,
          "idempotency-key": "staging-sim-key-1",
        },
        body: JSON.stringify(okPayload),
      });
      expect(first.status).toBe(201);
      expect(first.headers.get("access-control-allow-origin")).toBe(previewOrigin);

      const replay = await stagingApp.request(previewUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "kannada-cargo-preview.vercel.app",
          "x-vercel-forwarded-for": "198.51.100.79",
          origin: previewOrigin,
          "idempotency-key": "staging-sim-key-1",
        },
        body: JSON.stringify(okPayload),
      });
      expect(replay.status).toBe(200);
      expect(await replay.json()).toMatchObject({ ok: true, deduplicated: true });

      const rateLimited = await stagingApp.request(previewUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-proto": "https",
          "x-forwarded-host": "kannada-cargo-preview.vercel.app",
          "x-vercel-forwarded-for": "198.51.100.79",
          origin: previewOrigin,
        },
        body: JSON.stringify({ ...okPayload, to: "Mumbai" }),
      });
      expect(rateLimited.status).toBe(429);
      warnSpy.mockRestore();

      expect(notifyOwner).toHaveBeenCalledTimes(1);
    } finally {
      if (prevVercel === undefined) delete process.env["VERCEL"];
      else process.env["VERCEL"] = prevVercel;
      if (prevVercelEnv === undefined) delete process.env["VERCEL_ENV"];
      else process.env["VERCEL_ENV"] = prevVercelEnv;
    }
  });
});
