import { eq, isNotNull, sql } from "drizzle-orm";

import type { DatabaseService, EnquiryInsertResult, NewEnquiryRecord } from "../services/contracts";
import { getDb, type Database } from "../db/client";
import { movingEnquiries } from "../db/schema";

type DatabaseProvider = Database | (() => Database);

function resolveDatabase(provider: DatabaseProvider): Database {
  return typeof provider === "function" ? provider() : provider;
}

/**
 * Drizzle ORM repository implementing readiness checks and idempotent enquiry persistence
 * against PostgreSQL without using the Supabase SDK.
 */
export function createDrizzleDatabaseService(provider: DatabaseProvider = getDb): DatabaseService {
  return {
    async ping() {
      const db = resolveDatabase(provider);
      await db.execute(sql`SELECT 1 AS ok`);
    },

    async insertEnquiry(record: NewEnquiryRecord): Promise<EnquiryInsertResult> {
      const db = resolveDatabase(provider);
      const idempotencyKey = record.idempotencyKey ?? null;
      const requestHash = record.requestHash ?? null;

      if (idempotencyKey) {
        const inserted = await db
          .insert(movingEnquiries)
          .values({
            id: record.id,
            name: record.name,
            phone: record.phone,
            movingFrom: record.movingFrom,
            movingTo: record.movingTo,
            movingDate: record.movingDate,
            service: record.service,
            language: record.language,
            idempotencyKey,
            requestHash,
          })
          .onConflictDoNothing({
            target: movingEnquiries.idempotencyKey,
            where: isNotNull(movingEnquiries.idempotencyKey),
          })
          .returning({ id: movingEnquiries.id });

        if (inserted.length === 1 && inserted[0]) {
          return {
            id: inserted[0].id,
            created: true,
            requestHash,
          };
        }

        const existing = await db
          .select({
            id: movingEnquiries.id,
            requestHash: movingEnquiries.requestHash,
          })
          .from(movingEnquiries)
          .where(eq(movingEnquiries.idempotencyKey, idempotencyKey))
          .limit(1);

        if (existing.length === 1 && existing[0]) {
          return {
            id: existing[0].id,
            created: false,
            requestHash: existing[0].requestHash,
          };
        }

        throw new Error("Enquiry insert conflicted on idempotency key without a matching row.");
      }

      const inserted = await db
        .insert(movingEnquiries)
        .values({
          id: record.id,
          name: record.name,
          phone: record.phone,
          movingFrom: record.movingFrom,
          movingTo: record.movingTo,
          movingDate: record.movingDate,
          service: record.service,
          language: record.language,
          idempotencyKey: null,
          requestHash,
        })
        .returning({ id: movingEnquiries.id });

      if (inserted.length !== 1 || !inserted[0]) {
        throw new Error("Enquiry insert did not return a persisted row.");
      }

      return {
        id: inserted[0].id,
        created: true,
        requestHash,
      };
    },
  };
}
