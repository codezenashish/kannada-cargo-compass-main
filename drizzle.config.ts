import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./src/server/db/migrations",
  dbCredentials: {
    // Migration URL (Direct / Session Pooler port 5432), kept separate from runtime DATABASE_URL.
    url: process.env["DATABASE_MIGRATION_URL"] ?? "",
  },
});
