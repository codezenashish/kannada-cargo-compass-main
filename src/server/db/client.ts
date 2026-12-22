import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { assertNoClientSecretLeaks, isLocalDatabaseHost, parsePostgresUrl } from "../config/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

export interface DbClientOptions {
  max?: number;
  idleTimeoutSeconds?: number;
  connectTimeoutSeconds?: number;
  queryTimeoutSeconds?: number;
  queueTimeoutSeconds?: number;
  cancelTimeoutSeconds?: number;
  maxLifetimeSeconds?: number;
}

export interface ManagedDbClient {
  db: Database;
  sqlClient: postgres.Sql;
  close: () => Promise<void>;
}

let cachedDatabaseUrl: string | undefined;
let cachedManaged: ManagedDbClient | undefined;

function resolveSslOption(parsedUrl: URL): "require" | undefined {
  const sslMode = parsedUrl.searchParams.get("sslmode")?.toLowerCase();
  if (sslMode === "disable" && !isLocalDatabaseHost(parsedUrl.hostname)) {
    throw new Error(
      "Invalid DATABASE_URL: sslmode=disable is not permitted for non-local databases.",
    );
  }
  if (sslMode) return undefined;
  return isLocalDatabaseHost(parsedUrl.hostname) ? undefined : "require";
}

/**
 * Creates a Drizzle + postgres.js client with serverless-safe pooling and timeouts.
 * Disables prepared statements (prepare: false) and type introspection (fetch_types: false)
 * for Supabase Transaction Pooler (PgBouncer, port 6543) and low cold-start latency.
 */
export function createDbClient(
  rawDatabaseUrl: string | undefined,
  options: DbClientOptions = {},
): ManagedDbClient {
  const parsedUrl = parsePostgresUrl(rawDatabaseUrl, "DATABASE_URL");
  const isServerless = Boolean(process.env["VERCEL"] || process.env["VERCEL_ENV"]);
  const ssl = resolveSslOption(parsedUrl);

  const sqlClient = postgres(parsedUrl.toString(), {
    prepare: false,
    // Keep shared transaction-pooler queries serial on each connection.
    ...(parsedUrl.port === "6543" ? { max_pipeline: 1 } : {}),
    fetch_types: false,
    max: options.max ?? (isServerless ? 1 : 5),
    idle_timeout: options.idleTimeoutSeconds ?? 10,
    connect_timeout: options.connectTimeoutSeconds ?? 10,
    query_timeout: options.queryTimeoutSeconds ?? 10,
    queue_timeout: options.queueTimeoutSeconds ?? 10,
    cancel_timeout: options.cancelTimeoutSeconds ?? 5,
    max_lifetime: options.maxLifetimeSeconds ?? 600,
    ...(ssl !== undefined ? { ssl } : {}),
  });

  const db = drizzle(sqlClient, { schema });

  return {
    db,
    sqlClient,
    async close() {
      await sqlClient.end({ timeout: 5 });
    },
  };
}

function getManagedClient(): ManagedDbClient {
  assertNoClientSecretLeaks(process.env);
  const rawUrl = process.env["DATABASE_URL"];

  if (cachedManaged && cachedDatabaseUrl === rawUrl) {
    return cachedManaged;
  }

  if (cachedManaged) {
    void cachedManaged.close().catch(() => {});
    cachedManaged = undefined;
    cachedDatabaseUrl = undefined;
  }

  const managed = createDbClient(rawUrl);
  cachedManaged = managed;
  cachedDatabaseUrl = rawUrl;
  return managed;
}

/**
 * Returns the cached runtime Drizzle client backed by process.env["DATABASE_URL"].
 */
export function getDb(): Database {
  return getManagedClient().db;
}

/**
 * Returns the cached underlying postgres.js pool client backed by process.env["DATABASE_URL"].
 */
export function getSqlClient(): postgres.Sql {
  return getManagedClient().sqlClient;
}

export async function closeDb(): Promise<void> {
  if (!cachedManaged) return;
  const managed = cachedManaged;
  cachedManaged = undefined;
  cachedDatabaseUrl = undefined;
  await managed.close();
}
