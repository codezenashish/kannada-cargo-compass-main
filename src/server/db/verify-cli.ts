import "dotenv/config";

import { assertNoClientSecretLeaks, parsePostgresUrl, redactSensitiveError } from "../config/env";
import { createDbClient } from "./client";
import { inspectDatabaseMetadata } from "./verify";

async function main() {
  assertNoClientSecretLeaks(process.env);

  const rawUrl = process.env["DATABASE_MIGRATION_URL"] ?? process.env["DATABASE_URL"];
  const varName = process.env["DATABASE_MIGRATION_URL"] ? "DATABASE_MIGRATION_URL" : "DATABASE_URL";
  const parsed = parsePostgresUrl(rawUrl, varName);

  const strictMode = process.argv.includes("--strict");
  const client = createDbClient(parsed.toString(), { max: 1 });
  try {
    const report = await inspectDatabaseMetadata(client.sqlClient);
    console.info(JSON.stringify({ ok: true, report }, null, 2));
    if (
      report.missingColumns.length > 0 ||
      !report.tableExists ||
      !report.rlsEnabled ||
      report.unsafePublicPolicies.length > 0 ||
      report.unsafePublicGrants.length > 0 ||
      (strictMode && (!report.hardenedSchemaReady || report.trackingState !== "tracked"))
    ) {
      process.exitCode = 1;
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ ok: false, error: redactSensitiveError(err) }));
  process.exitCode = 1;
});
