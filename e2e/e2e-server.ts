import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { serve } from "@hono/node-server";

import { createApp } from "../src/server/app";
import { closeDb, createDbClient, type ManagedDbClient } from "../src/server/db/client";
import { createDrizzleDatabaseService } from "../src/server/repositories/enquiry";
import { createPostgresRateLimiter } from "../src/server/middleware/rate-limit";

const WEB_PORT = Number(process.env["E2E_WEB_PORT"] ?? "4173");
const STATE_FILE = process.env["E2E_STATE_FILE"] ?? path.join(os.tmpdir(), "spm-e2e-postgres.json");

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (!address || typeof address === "string") {
        srv.close(() => reject(new Error("Failed to acquire ephemeral port")));
        return;
      }
      const { port } = address;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

async function waitForReady(url: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still starting.
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for E2E server at ${url}`);
}

export default async function globalSetup() {
  const pgDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "spm-e2e-pg-"));
  const pgPort = await getFreePort();
  const apiPort = await getFreePort();

  let managed: ManagedDbClient | undefined;
  let previewProc: ChildProcess | undefined;
  let apiServer: ReturnType<typeof serve> | undefined;
  let cleaned = false;

  const cleanupSync = () => {
    if (cleaned) return;
    cleaned = true;
    if (previewProc && !previewProc.killed) {
      previewProc.kill("SIGTERM");
    }
    if (apiServer) {
      apiServer.close();
    }
    if (fs.existsSync(STATE_FILE)) {
      fs.rmSync(STATE_FILE, { force: true });
    }
    if (fs.existsSync(pgDataDir)) {
      try {
        execFileSync("/usr/bin/pg_ctl", ["-D", pgDataDir, "stop", "-m", "immediate"], {
          stdio: "pipe",
        });
      } catch {
        // Ignore already stopped cluster.
      }
      fs.rmSync(pgDataDir, { recursive: true, force: true });
    }
  };

  process.once("exit", cleanupSync);

  try {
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

    const dbUrl = `postgresql://postgres@127.0.0.1:${pgPort}/postgres`;
    managed = createDbClient(dbUrl, { max: 5 });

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

    fs.writeFileSync(STATE_FILE, JSON.stringify({ dbUrl }), "utf8");
    process.env["E2E_STATE_FILE"] = STATE_FILE;

    const db = createDrizzleDatabaseService(() => managed!.db);
    const app = createApp({
      db,
      rateLimiter: createPostgresRateLimiter({
        sqlClientProvider: () => managed!.sqlClient,
        maxRequests: 50,
        windowMs: 60_000,
        prefix: "e2e:",
      }),
      emailNotifier: {
        async notifyOwner() {
          // External Resend HTTP delivery is disabled in local E2E runs.
        },
      },
      allowedOrigins: [`http://127.0.0.1:${WEB_PORT}`, `http://localhost:${WEB_PORT}`],
    });

    apiServer = serve({ fetch: app.fetch, port: apiPort, hostname: "127.0.0.1" });

    const viteBin = path.resolve(process.cwd(), "node_modules/.bin/vite");
    previewProc = spawn(
      viteBin,
      ["preview", "--host", "127.0.0.1", "--port", String(WEB_PORT), "--strictPort"],
      {
        env: { ...process.env, PORT: String(apiPort) },
        stdio: "pipe",
      },
    );

    await waitForReady(`http://127.0.0.1:${WEB_PORT}/api/health`);
  } catch (err) {
    await closeDb().catch(() => {});
    if (managed) await managed.close().catch(() => {});
    cleanupSync();
    throw err;
  }

  return async function globalTeardown() {
    await closeDb().catch(() => {});
    if (managed) {
      await managed.close().catch(() => {});
    }
    cleanupSync();
  };
}
