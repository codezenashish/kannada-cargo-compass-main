import type { Context } from "hono";
import { enquirySchema } from "../../shared/enquiry";
import type { AppEnv } from "../http";
import { logEvent } from "../logging";
import type { createEnquiryService } from "../services/enquiry";
import type { createEnquiryRateLimit } from "../middleware/enquiry-rate-limit";

const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;
const textEncoder = new TextEncoder();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function createEnquiryController(
  submit: ReturnType<typeof createEnquiryService>,
  enforceRateLimit: ReturnType<typeof createEnquiryRateLimit>,
  maxBodyBytes: number,
) {
  return async (c: Context<AppEnv>) => {
    const reqId = c.get("requestId");

    const rawIdempotencyKey = c.req.header("idempotency-key")?.trim();
    if (rawIdempotencyKey !== undefined && !IDEMPOTENCY_KEY_PATTERN.test(rawIdempotencyKey)) {
      return c.json({ ok: false, error: "Invalid Idempotency-Key header", requestId: reqId }, 400);
    }

    const rawText = await c.req.text();
    if (textEncoder.encode(rawText).byteLength > maxBodyBytes) {
      return c.json({ ok: false, error: "Payload too large", requestId: reqId }, 413);
    }

    let rawBody: unknown;
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return c.json({ ok: false, error: "Invalid JSON body", requestId: reqId }, 400);
    }

    if (!isPlainRecord(rawBody)) {
      return c.json(
        { ok: false, error: "Request body must be a JSON object", requestId: reqId },
        400,
      );
    }

    const parsed = enquirySchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          ok: false,
          error: "Validation failed",
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
          requestId: reqId,
        },
        400,
      );
    }

    const data = parsed.data;
    if (data.trap.trim().length > 0) {
      logEvent("warn", "honeypot_rejected", { requestId: reqId });
      return c.json({ ok: false, error: "Invalid submission", requestId: reqId }, 400);
    }

    const rateLimitResponse = await enforceRateLimit(c);
    if (rateLimitResponse) return rateLimitResponse;

    const result = await submit(data, rawIdempotencyKey ?? null, reqId);
    if (result.status === "conflict") {
      return c.json(
        {
          ok: false,
          error: "Idempotency-Key already used with a different enquiry payload",
          requestId: reqId,
        },
        409,
      );
    }
    if (result.status === "duplicate") {
      return c.json({ ok: true, id: result.id, deduplicated: true, requestId: reqId }, 200);
    }
    return c.json({ ok: true, id: result.id, requestId: reqId }, 201);
  };
}
