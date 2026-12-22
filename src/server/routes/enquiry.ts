import { Hono } from "hono";
import type { AppEnv } from "../http";
import { createEnquiryController } from "../controllers/enquiry";
import { createEnquiryRateLimit } from "../middleware/enquiry-rate-limit";
import type { RateLimiter } from "../middleware/rate-limit";
import {
  limitRequestBody,
  requireAllowedOrigin,
  requireJsonRequest,
} from "../middleware/request-guards";
import type { createEnquiryService } from "../services/enquiry";

export function createEnquiryRoutes(options: {
  submit: ReturnType<typeof createEnquiryService>;
  allowedOrigins: string[];
  trustProxy: boolean;
  maxBodyBytes: number;
  rateLimiter: RateLimiter;
  now: () => number;
}) {
  const { submit, allowedOrigins, trustProxy, maxBodyBytes, rateLimiter, now } = options;
  return new Hono<AppEnv>().post(
    "/enquiries",
    requireAllowedOrigin(allowedOrigins, trustProxy),
    requireJsonRequest,
    limitRequestBody(maxBodyBytes),
    createEnquiryController(
      submit,
      createEnquiryRateLimit(rateLimiter, trustProxy, now),
      maxBodyBytes,
    ),
  );
}
