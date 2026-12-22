import type postgres from "postgres";

import { ENQUIRY_DB_BASELINE } from "./schema";

export type MigrationTrackingState =
  "tracked" | "untracked_existing_table" | "missing_table" | "hash_mismatch";

export interface DatabaseMetadataInspection {
  tableExists: boolean;
  rlsEnabled: boolean;
  indexExists: boolean;
  idempotencyIndexExists: boolean;
  rateLimitTableExists: boolean;
  rateLimitRlsEnabled: boolean;
  unsafePublicPolicies: string[];
  unsafePublicGrants: string[];
  presentColumns: string[];
  missingColumns: string[];
  missingHardenedColumns: string[];
  hardenedSchemaReady: boolean;
  drizzleMigrationsTableExists: boolean;
  appliedMigrationCount: number;
  trackingState: MigrationTrackingState;
  safeToRunDrizzleMigrate: boolean;
  recommendation: string;
}

/**
 * Strictly read-only inspection of live PostgreSQL schema, RLS, index, public/anon grants,
 * policies, and Drizzle migration metadata (`drizzle.__drizzle_migrations`).
 */
export async function inspectDatabaseMetadata(
  sqlClient: postgres.Sql,
): Promise<DatabaseMetadataInspection> {
  const tableRows = await sqlClient<{ reg: string | null }[]>`
    SELECT to_regclass('public.moving_enquiries')::text AS reg
  `;
  const tableExists = Boolean(tableRows[0]?.reg);

  const rlTableRows = await sqlClient<{ reg: string | null }[]>`
    SELECT to_regclass('public.api_rate_limits')::text AS reg
  `;
  const rateLimitTableExists = Boolean(rlTableRows[0]?.reg);

  const columnRows = await sqlClient<{ column_name: string }[]>`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'moving_enquiries'
    ORDER BY ordinal_position ASC
  `;
  const presentColumns = columnRows.map((row) => row.column_name);
  const missingColumns = ENQUIRY_DB_BASELINE.columns.filter((col) => !presentColumns.includes(col));
  const missingHardenedColumns = ENQUIRY_DB_BASELINE.hardenedColumns.filter(
    (col) => !presentColumns.includes(col),
  );

  const indexRows = await sqlClient<{ indexname: string }[]>`
    SELECT indexname
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'moving_enquiries'
      AND indexname IN (${ENQUIRY_DB_BASELINE.index}, ${ENQUIRY_DB_BASELINE.idempotencyIndex})
  `;
  const indexNames = new Set(indexRows.map((row) => row.indexname));
  const indexExists = indexNames.has(ENQUIRY_DB_BASELINE.index);
  const idempotencyIndexExists = indexNames.has(ENQUIRY_DB_BASELINE.idempotencyIndex);

  const rlsRows = await sqlClient<{ relname: string; relrowsecurity: boolean }[]>`
    SELECT c.relname, c.relrowsecurity
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname IN ('moving_enquiries', 'api_rate_limits')
  `;
  const rlsMap = new Map(rlsRows.map((row) => [row.relname, row.relrowsecurity]));
  const rlsEnabled = Boolean(rlsMap.get("moving_enquiries"));
  const rateLimitRlsEnabled = Boolean(rlsMap.get("api_rate_limits"));

  const policyRows = await sqlClient<{ tablename: string; policyname: string }[]>`
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('moving_enquiries', 'api_rate_limits')
      AND (roles::text[] && ARRAY['anon', 'authenticated', 'public']::text[])
  `;
  const unsafePublicPolicies = policyRows.map((row) => `${row.tablename}:${row.policyname}`);

  const grantRows = await sqlClient<
    { table_name: string; grantee: string; privilege_type: string }[]
  >`
    SELECT table_name, grantee, privilege_type
    FROM information_schema.table_privileges
    WHERE table_schema = 'public'
      AND table_name IN ('moving_enquiries', 'api_rate_limits')
      AND lower(grantee) IN ('anon', 'authenticated', 'public')
  `;
  const unsafePublicGrants = grantRows.map(
    (row) => `${row.table_name}:${row.grantee}:${row.privilege_type}`,
  );

  const hardenedSchemaReady =
    tableExists &&
    rlsEnabled &&
    indexExists &&
    idempotencyIndexExists &&
    rateLimitTableExists &&
    rateLimitRlsEnabled &&
    missingHardenedColumns.length === 0 &&
    unsafePublicPolicies.length === 0 &&
    unsafePublicGrants.length === 0;

  const migrationTableRows = await sqlClient<{ reg: string | null }[]>`
    SELECT to_regclass('drizzle.__drizzle_migrations')::text AS reg
  `;
  const drizzleMigrationsTableExists = Boolean(migrationTableRows[0]?.reg);

  let appliedMigrationCount = 0;
  let trackingState: MigrationTrackingState = "missing_table";
  let safeToRunDrizzleMigrate = true;
  let recommendation =
    "Target table does not exist; running initial Drizzle migration will create it safely.";

  if (drizzleMigrationsTableExists) {
    const appliedRows = await sqlClient<{ hash: string; created_at: string | number }[]>`
      SELECT hash, created_at
      FROM drizzle.__drizzle_migrations
      ORDER BY created_at ASC
    `;
    appliedMigrationCount = appliedRows.length;

    const hasExactBaseline = appliedRows.some(
      (row) =>
        row.hash === ENQUIRY_DB_BASELINE.migrationSqlSha256 &&
        Number(row.created_at) === ENQUIRY_DB_BASELINE.migrationWhen,
    );

    if (tableExists && hasExactBaseline) {
      trackingState = "tracked";
      safeToRunDrizzleMigrate = true;
      recommendation = hardenedSchemaReady
        ? "Drizzle migration baseline and hardened schema/RLS checks are all verified."
        : "Drizzle baseline is tracked; apply additive hardening migration (0001) to enable DB idempotency and distributed rate limits.";
    } else if (tableExists || appliedRows.length > 0) {
      trackingState = "hash_mismatch";
      safeToRunDrizzleMigrate = false;
      recommendation =
        "Schema and migration history disagree. Reconcile the exact 0000 hash and timestamp before running migrate.";
    }
  } else if (tableExists) {
    trackingState = "untracked_existing_table";
    safeToRunDrizzleMigrate = false;
    recommendation =
      "moving_enquiries already exists without drizzle.__drizzle_migrations; record 0000 baseline in drizzle.__drizzle_migrations before ever running drizzle-kit migrate to prevent duplicate CREATE TABLE.";
  }

  return {
    tableExists,
    rlsEnabled,
    indexExists,
    idempotencyIndexExists,
    rateLimitTableExists,
    rateLimitRlsEnabled,
    unsafePublicPolicies,
    unsafePublicGrants,
    presentColumns,
    missingColumns,
    missingHardenedColumns,
    hardenedSchemaReady,
    drizzleMigrationsTableExists,
    appliedMigrationCount,
    trackingState,
    safeToRunDrizzleMigrate,
    recommendation,
  };
}
