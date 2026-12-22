import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";

import { redactSensitiveError, shouldTrustProxyHeaders } from "./config/env";
import { createHealthController } from "./controllers/health";
import type { AppEnv } from "./http";
import { logEvent } from "./logging";
import { createDefaultRateLimiter } from "./middleware/enquiry-rate-limit";
import { isTrustedOrigin, parseAllowedOrigins, resolveRequestOrigin } from "./middleware/origin";
import type { RateLimiter } from "./middleware/rate-limit";
import { createDrizzleDatabaseService } from "./repositories/enquiry";
import { createEnquiryRoutes } from "./routes/enquiry";
import type { DatabaseService, EmailNotifier } from "./services/contracts";
import { createResendEmailNotifier } from "./services/email";
import { createEnquiryService } from "./services/enquiry";

export interface CreateAppOptions {
  db?: DatabaseService;
  emailNotifier?: EmailNotifier;
  rateLimiter?: RateLimiter;
  allowedOrigins?: string[];
  trustProxy?: boolean;
  maxBodyBytes?: number;
  generateId?: () => string;
  now?: () => number;
}

const DEFAULT_MAX_BODY_BYTES = 16 * 1024;

export function createApp(options: CreateAppOptions = {}) {
  const db = options.db ?? createDrizzleDatabaseService();
  const emailNotifier = options.emailNotifier ?? createResendEmailNotifier();
  const rateLimiter = options.rateLimiter ?? createDefaultRateLimiter();
  const allowedOrigins = options.allowedOrigins ?? parseAllowedOrigins(process.env["CORS_ORIGIN"]);
  const trustProxy = options.trustProxy ?? shouldTrustProxyHeaders(process.env);
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
  const generateId = options.generateId ?? (() => crypto.randomUUID());
  const now = options.now ?? (() => Date.now());

  const app = new Hono<AppEnv>().basePath("/api");

  app.use("*", requestId({ limitLength: 128 }));
  app.use("*", async (c, next) => {
    await next();
    if (!c.res.headers.has("Cache-Control")) {
      c.res.headers.set("Cache-Control", "no-store");
    }
  });
  app.use(
    "*",
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
      },
      referrerPolicy: "strict-origin-when-cross-origin",
      xFrameOptions: "DENY",
      crossOriginResourcePolicy: "same-origin",
    }),
  );
  app.use(
    "*",
    cors({
      origin: (origin, c) => {
        const requestOrigin = resolveRequestOrigin(c.req.url, c.req.raw.headers, { trustProxy });
        return isTrustedOrigin(origin, requestOrigin, allowedOrigins) ? origin : null;
      },
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Idempotency-Key", "X-Request-Id"],
      exposeHeaders: ["X-Request-Id"],
      maxAge: 600,
    }),
  );

  app.notFound((c) =>
    c.json(
      {
        ok: false,
        error: "Not found",
        requestId: c.get("requestId"),
      },
      404,
    ),
  );

  app.onError((err, c) => {
    const reqId = c.get("requestId") ?? "unknown";
    if (err instanceof HTTPException) {
      if (err.status < 500) {
        return (
          err.res ??
          c.json(
            {
              ok: false,
              error: err.message,
              requestId: reqId,
            },
            err.status,
          )
        );
      }
    }

    logEvent("error", "unhandled_api_error", {
      requestId: reqId,
      method: c.req.method,
      path: c.req.path,
      message: redactSensitiveError(err),
    });

    return c.json(
      {
        ok: false,
        error: "Internal server error",
        requestId: reqId,
      },
      500,
    );
  });

  app.get("/health", createHealthController(db));
  app.route(
    "/",
    createEnquiryRoutes({
      submit: createEnquiryService(db, emailNotifier, generateId),
      allowedOrigins,
      trustProxy,
      maxBodyBytes,
      rateLimiter,
      now,
    }),
  );

  return app;
}
