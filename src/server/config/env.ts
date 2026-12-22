import { DrizzleQueryError } from "drizzle-orm";
import { z } from "zod";

const POSTGRES_PROTOCOLS = new Set(["postgres:", "postgresql:"]);
const SECRET_ENV_NAMES = new Set(["EMAIL_FROM", "OWNER_EMAIL"]);
const SECRET_ENV_PREFIXES = ["DATABASE_", "RESEND_", "SUPABASE_SERVICE_ROLE_", "UPSTASH_REDIS_"];

/**
 * Redacts connection-string credentials, API keys, and password query tokens from error text
 * before writing server logs.
 */
export function redactSensitiveError(error: unknown): string {
  if (error instanceof DrizzleQueryError) {
    // Drizzle includes bound values in the error message, including enquiry PII.
    return "Database query failed";
  }
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s@]+@/gi, "postgresql://[REDACTED]@")
    .replace(/rediss?:\/\/[^\s@]+@/gi, "rediss://[REDACTED]@")
    .replace(/(password\s*=\s*)[^\s&;]+/gi, "$1[REDACTED]")
    .replace(/(token\s*=\s*)[^\s&;]+/gi, "$1[REDACTED]")
    .replace(/\bre_[A-Za-z0-9_-]{6,}/g, "re_[REDACTED]")
    .replace(/(bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]");
}

/**
 * Validates that a database URL uses postgres/postgresql protocol, includes a host,
 * and specifies a database name, without echoing credentials in validation errors.
 */
export function parsePostgresUrl(raw: string | undefined, varName: string): URL {
  const value = raw?.trim();
  if (!value) {
    throw new Error(`Missing ${varName} environment variable.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`Invalid ${varName}: expected a valid PostgreSQL connection URL.`);
  }

  if (!POSTGRES_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Invalid ${varName}: protocol must be postgres:// or postgresql://.`);
  }

  if (!parsed.hostname) {
    throw new Error(`Invalid ${varName}: hostname is required.`);
  }

  const dbName = parsed.pathname.replace(/^\/+/, "");
  if (!dbName) {
    throw new Error(`Invalid ${varName}: database name path is required.`);
  }

  return parsed;
}

export function isLocalDatabaseHost(hostname: string): boolean {
  const normalized = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return normalized === "localhost" || normalized === "127.0.0.1" || normalized === "::1";
}

export function assertNoClientSecretLeaks(env: Record<string, string | undefined>): void {
  for (const key of Object.keys(env)) {
    if (!key.startsWith("VITE_")) continue;
    const suffix = key.slice("VITE_".length);
    if (
      SECRET_ENV_NAMES.has(suffix) ||
      SECRET_ENV_PREFIXES.some((prefix) => suffix.startsWith(prefix))
    ) {
      throw new Error(`Security violation: server secret ${key} must not use VITE_ prefix.`);
    }
  }
}

export function shouldTrustProxyHeaders(
  env: Record<string, string | undefined> = process.env,
): boolean {
  const explicit = env["TRUST_PROXY"]?.trim().toLowerCase();
  if (explicit === "true") return true;
  if (explicit === "false") return false;
  return Boolean(env["VERCEL"] || env["VERCEL_ENV"]);
}

export interface ValidatedUpstashEnv {
  url: string;
  token: string;
}

export function validateUpstashEnv(
  env: Record<string, string | undefined> = process.env,
): ValidatedUpstashEnv | undefined {
  assertNoClientSecretLeaks(env);
  const rawUrl = env["UPSTASH_REDIS_REST_URL"]?.trim();
  const rawToken = env["UPSTASH_REDIS_REST_TOKEN"]?.trim();

  if (!rawUrl && !rawToken) return undefined;
  if (!rawUrl || !rawToken) {
    throw new Error(
      "UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must both be configured together.",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid UPSTASH_REDIS_REST_URL: expected a valid HTTPS URL.");
  }

  if (
    parsed.protocol !== "https:" &&
    !(parsed.protocol === "http:" && isLocalDatabaseHost(parsed.hostname))
  ) {
    throw new Error("Invalid UPSTASH_REDIS_REST_URL: https:// protocol is required.");
  }
  if (/\s/.test(rawToken)) {
    throw new Error("Invalid UPSTASH_REDIS_REST_TOKEN: whitespace is not permitted.");
  }

  return { url: parsed.toString().replace(/\/+$/, ""), token: rawToken };
}

const serverEnvSchema = z.object({
  PORT: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .refine((n) => n > 0 && n <= 65535, "PORT must be between 1 and 65535")
    .optional(),
  CORS_ORIGIN: z.string().optional(),
  TRUST_PROXY: z.enum(["true", "false"]).optional(),
});

const emailAddressSchema = z.email();

function extractEmailAddress(fromHeader: string): string | null {
  const trimmed = fromHeader.trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) return null;
  const angleMatch = /^[^<>]+\s<([^<>]+)>$/.exec(trimmed);
  const candidate = angleMatch ? angleMatch[1]?.trim() : trimmed;
  if (!candidate) return null;
  return emailAddressSchema.safeParse(candidate).success ? candidate : null;
}

export interface ValidatedEmailEnv {
  resendApiKey: string;
  emailFrom: string;
  ownerEmail: string;
}

/**
 * Validates server-only Resend configuration without echoing sensitive key values.
 */
export function validateEmailEnv(
  env: Record<string, string | undefined> = process.env,
): ValidatedEmailEnv {
  assertNoClientSecretLeaks(env);

  const apiKey = env["RESEND_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("Missing RESEND_API_KEY environment variable.");
  }
  if (!apiKey.startsWith("re_") || apiKey.length < 10 || /\s/.test(apiKey)) {
    throw new Error("Invalid RESEND_API_KEY: expected a valid Resend API key.");
  }

  const emailFrom = env["EMAIL_FROM"]?.trim();
  if (!emailFrom) {
    throw new Error("Missing EMAIL_FROM environment variable.");
  }
  if (!extractEmailAddress(emailFrom)) {
    throw new Error(
      "Invalid EMAIL_FROM: expected an email address or 'Display Name <email@domain>'.",
    );
  }

  const ownerEmail = env["OWNER_EMAIL"]?.trim();
  if (!ownerEmail) {
    throw new Error("Missing OWNER_EMAIL environment variable.");
  }
  if (/[\r\n]/.test(ownerEmail) || !emailAddressSchema.safeParse(ownerEmail).success) {
    throw new Error("Invalid OWNER_EMAIL: expected a valid recipient email address.");
  }

  return {
    resendApiKey: apiKey,
    emailFrom,
    ownerEmail,
  };
}

export interface DeployEnvCheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  summary: {
    databaseConfigured: boolean;
    databasePort: string | null;
    migrationDatabaseConfigured: boolean;
    emailConfigured: boolean;
    corsOriginCount: number;
    trustProxy: boolean;
    rateLimitBackend: "upstash" | "postgres" | "memory";
  };
}

/**
 * Validates deployment environment configuration safely without ever returning or echoing secrets.
 */
export function validateDeployEnv(
  env: Record<string, string | undefined> = process.env,
  options: { requireMigrationUrl?: boolean; requireEmail?: boolean } = {},
): DeployEnvCheckResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let databaseConfigured = false;
  let databasePort: string | null = null;
  let migrationDatabaseConfigured = false;
  let emailConfigured = false;
  const trustProxy = shouldTrustProxyHeaders(env);
  let rateLimitBackend: "upstash" | "postgres" | "memory" = "memory";

  try {
    assertNoClientSecretLeaks(env);
  } catch (err) {
    errors.push(redactSensitiveError(err));
  }

  try {
    const dbParsed = parsePostgresUrl(env["DATABASE_URL"], "DATABASE_URL");
    databaseConfigured = true;
    databasePort = dbParsed.port || "5432";
    const sslMode = dbParsed.searchParams.get("sslmode")?.toLowerCase();
    if (!isLocalDatabaseHost(dbParsed.hostname)) {
      if (sslMode === "disable") {
        errors.push("DATABASE_URL must not set sslmode=disable for non-local databases.");
      }
      if (databasePort !== "6543") {
        warnings.push(
          `DATABASE_URL uses port ${databasePort}; prefer Supabase Transaction Pooler port 6543 for serverless runtime.`,
        );
      }
    }
    rateLimitBackend = "postgres";
  } catch (err) {
    errors.push(redactSensitiveError(err));
  }

  const migrationRaw = env["DATABASE_MIGRATION_URL"]?.trim();
  if (migrationRaw) {
    try {
      const migParsed = parsePostgresUrl(migrationRaw, "DATABASE_MIGRATION_URL");
      migrationDatabaseConfigured = true;
      const migPort = migParsed.port || "5432";
      if (!isLocalDatabaseHost(migParsed.hostname) && migPort === "6543") {
        warnings.push(
          "DATABASE_MIGRATION_URL uses port 6543 (Transaction Pooler); use Direct or Session Pooler port 5432 for drizzle-kit.",
        );
      }
    } catch (err) {
      errors.push(redactSensitiveError(err));
    }
  } else if (options.requireMigrationUrl) {
    errors.push("Missing DATABASE_MIGRATION_URL environment variable.");
  }

  const cleanEnv = Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith("VITE_")));

  if (cleanEnv["UPSTASH_REDIS_REST_URL"] || cleanEnv["UPSTASH_REDIS_REST_TOKEN"]) {
    try {
      if (validateUpstashEnv(cleanEnv)) {
        rateLimitBackend = "upstash";
      }
    } catch (err) {
      errors.push(redactSensitiveError(err));
    }
  }

  const metaCheck = serverEnvSchema.safeParse({
    PORT: cleanEnv["PORT"],
    CORS_ORIGIN: cleanEnv["CORS_ORIGIN"],
    TRUST_PROXY: cleanEnv["TRUST_PROXY"]?.trim().toLowerCase(),
  });
  if (!metaCheck.success) {
    const issue = metaCheck.error.issues[0];
    errors.push(`Invalid server environment: ${issue?.path.join(".")} ${issue?.message ?? ""}`);
  }

  const requireEmail = options.requireEmail ?? true;
  const recordEmailIssue = (msg: string) => {
    if (requireEmail) errors.push(msg);
    else warnings.push(msg);
  };

  try {
    validateEmailEnv(cleanEnv);
    emailConfigured = true;
  } catch (err) {
    recordEmailIssue(redactSensitiveError(err));
    if (!cleanEnv["RESEND_API_KEY"]?.trim()) {
      if (!cleanEnv["EMAIL_FROM"]?.trim()) {
        recordEmailIssue("Missing EMAIL_FROM environment variable.");
      }
      if (!cleanEnv["OWNER_EMAIL"]?.trim()) {
        recordEmailIssue("Missing OWNER_EMAIL environment variable.");
      }
    }
  }

  const corsRaw = cleanEnv["CORS_ORIGIN"]?.trim() ?? "";
  const corsOriginCount = corsRaw
    ? corsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean).length
    : 0;
  if (
    corsOriginCount === 0 &&
    (cleanEnv["VERCEL_ENV"] === "production" || cleanEnv["NODE_ENV"] === "production")
  ) {
    warnings.push("CORS_ORIGIN is unset; explicit origin allowlist is recommended for production.");
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary: {
      databaseConfigured,
      databasePort,
      migrationDatabaseConfigured,
      emailConfigured,
      corsOriginCount,
      trustProxy,
      rateLimitBackend,
    },
  };
}
