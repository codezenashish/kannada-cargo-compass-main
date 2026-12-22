import type { EnquirySubmission } from "../../shared/enquiry";
import { redactSensitiveError } from "../config/env";
import { logEvent } from "../logging";
import type { EnquiryRepository, EmailNotifier } from "./contracts";

const MAX_IDEMPOTENCY_CACHE_ENTRIES = 2_000;
const textEncoder = new TextEncoder();

type SubmissionResult = { status: "conflict" } | { status: "duplicate" | "created"; id: string };

async function computeRequestHash(payload: EnquirySubmission): Promise<string> {
  const canonical = JSON.stringify([
    payload.name,
    payload.phone,
    payload.from,
    payload.to,
    payload.date,
    payload.service,
    payload.lang,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", textEncoder.encode(canonical));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createEnquiryService(
  db: EnquiryRepository,
  emailNotifier: EmailNotifier,
  generateId: () => string,
) {
  const idempotencyCache = new Map<string, { id: string; requestHash: string }>();

  const rememberIdempotency = (key: string, value: { id: string; requestHash: string }) => {
    if (idempotencyCache.size >= MAX_IDEMPOTENCY_CACHE_ENTRIES) {
      const oldestKey = idempotencyCache.keys().next().value;
      if (oldestKey !== undefined) idempotencyCache.delete(oldestKey);
    }
    idempotencyCache.set(key, value);
  };

  return async (
    data: EnquirySubmission,
    idempotencyKey: string | null,
    reqId: string,
  ): Promise<SubmissionResult> => {
    const requestHash = await computeRequestHash(data);

    if (idempotencyKey) {
      const cached = idempotencyCache.get(idempotencyKey);
      if (cached) {
        if (cached.requestHash !== requestHash) {
          return { status: "conflict" };
        }
        return { status: "duplicate", id: cached.id };
      }
    }

    const generatedId = generateId();
    const insertOutcome = await db.insertEnquiry({
      id: generatedId,
      name: data.name,
      phone: data.phone,
      movingFrom: data.from,
      movingTo: data.to,
      movingDate: data.date || null,
      service: data.service,
      language: data.lang,
      ...(idempotencyKey ? { idempotencyKey, requestHash } : { requestHash }),
    });

    const persistedId = insertOutcome ? insertOutcome.id : generatedId;
    const created = insertOutcome ? insertOutcome.created : true;
    const existingHash = insertOutcome?.requestHash;

    if (!created) {
      if (existingHash && existingHash !== requestHash) {
        return { status: "conflict" };
      }
      if (idempotencyKey) {
        rememberIdempotency(idempotencyKey, { id: persistedId, requestHash });
      }
      return { status: "duplicate", id: persistedId };
    }

    if (idempotencyKey) {
      rememberIdempotency(idempotencyKey, { id: persistedId, requestHash });
    }

    try {
      await emailNotifier.notifyOwner({
        id: persistedId,
        name: data.name,
        phone: data.phone,
        from: data.from,
        to: data.to,
        date: data.date,
        service: data.service,
        lang: data.lang,
      });
    } catch (emailErr) {
      logEvent("error", "owner_email_failed", {
        requestId: reqId,
        enquiryId: persistedId,
        message: redactSensitiveError(emailErr),
      });
    }

    return { status: "created", id: persistedId };
  };
}
