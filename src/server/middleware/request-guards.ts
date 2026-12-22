import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../http";
import { logEvent } from "../logging";
import { validateMutatingRequestOrigin } from "./origin";

export function requireAllowedOrigin(
  allowedOrigins: string[],
  trustProxy: boolean,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const originCheck = validateMutatingRequestOrigin(
      c.req.url,
      c.req.raw.headers,
      allowedOrigins,
      {
        trustProxy,
      },
    );
    if (!originCheck.ok) {
      logEvent("warn", "origin_rejected", {
        requestId: c.get("requestId"),
        reason: originCheck.reason,
      });
      return c.json(
        {
          ok: false,
          error: originCheck.reason,
          requestId: c.get("requestId"),
        },
        403,
      );
    }
    await next();
    return undefined;
  };
}

export const requireJsonRequest: MiddlewareHandler<AppEnv> = async (c, next) => {
  const reqId = c.get("requestId");
  const contentLengthHeader = c.req.header("content-length");
  if (contentLengthHeader !== undefined) {
    if (!/^\d+$/.test(contentLengthHeader.trim())) {
      return c.json({ ok: false, error: "Invalid Content-Length header", requestId: reqId }, 400);
    }
  }

  const contentType = c.req.header("content-type");
  const mimeType = contentType?.toLowerCase().split(";")[0]?.trim();
  if (!mimeType || mimeType !== "application/json") {
    return c.json({ ok: false, error: "Unsupported media type", requestId: reqId }, 415);
  }

  await next();
  return undefined;
};

export function limitRequestBody(maxBodyBytes: number): MiddlewareHandler<AppEnv> {
  return bodyLimit({
    maxSize: maxBodyBytes,
    onError: (c) =>
      c.json(
        {
          ok: false,
          error: "Payload too large",
          requestId: c.get("requestId"),
        },
        413,
      ),
  });
}
