import type { Context } from "hono";
import type { DatabaseService } from "../services/contracts";
import type { AppEnv } from "../http";
import { redactSensitiveError } from "../config/env";
import { logEvent } from "../logging";

export function createHealthController(db: Pick<DatabaseService, "ping">) {
  return async (c: Context<AppEnv>) => {
    const reqId = c.get("requestId");
    c.header("Cache-Control", "no-store");

    try {
      await db.ping();
      return c.json({ ok: true, status: "healthy", requestId: reqId }, 200);
    } catch (err) {
      logEvent("error", "health_check_failed", {
        requestId: reqId,
        message: redactSensitiveError(err),
      });
      return c.json({ ok: false, status: "unhealthy", requestId: reqId }, 503);
    }
  };
}
