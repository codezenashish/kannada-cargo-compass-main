import "dotenv/config";

import { validateDeployEnv } from "./env";

const requireMigrationUrl = process.argv.includes("--with-migrations");
const result = validateDeployEnv(process.env, {
  requireMigrationUrl,
  requireEmail: true,
});

console.info(JSON.stringify(result, null, 2));
if (!result.ok) {
  process.exitCode = 1;
}
