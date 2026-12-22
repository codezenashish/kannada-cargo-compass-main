import { sql } from "drizzle-orm";
import {
  bigint,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const movingEnquiries = pgTable(
  "moving_enquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull(),
    movingFrom: text("moving_from").notNull(),
    movingTo: text("moving_to").notNull(),
    movingDate: date("moving_date"),
    service: text("service").notNull(),
    language: text("language").notNull().default("en"),
    idempotencyKey: text("idempotency_key"),
    requestHash: text("request_hash"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("moving_enquiries_created_at_idx").on(table.createdAt.desc()),
    uniqueIndex("moving_enquiries_idempotency_key_uidx")
      .on(table.idempotencyKey)
      .where(sql`idempotency_key IS NOT NULL`),
  ],
).enableRLS();

export const apiRateLimits = pgTable(
  "api_rate_limits",
  {
    rateKey: text("rate_key").primaryKey(),
    windowStart: bigint("window_start", { mode: "number" }).notNull(),
    count: integer("count").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("api_rate_limits_expires_at_idx").on(table.expiresAt)],
).enableRLS();

export const ENQUIRY_DB_BASELINE = {
  schema: "public",
  table: "moving_enquiries",
  rateLimitTable: "api_rate_limits",
  index: "moving_enquiries_created_at_idx",
  idempotencyIndex: "moving_enquiries_idempotency_key_uidx",
  columns: [
    "id",
    "name",
    "phone",
    "moving_from",
    "moving_to",
    "moving_date",
    "service",
    "language",
    "created_at",
  ] as const,
  hardenedColumns: [
    "id",
    "name",
    "phone",
    "moving_from",
    "moving_to",
    "moving_date",
    "service",
    "language",
    "idempotency_key",
    "request_hash",
    "created_at",
  ] as const,
  migrationTag: "0000_create_moving_enquiries",
  migrationWhen: 1797577120964,
  migrationSqlSha256: "fb028631659296c5dc67b567306cc2f250e971ce9f05bf49339035ffd1a065b2",
} as const;
