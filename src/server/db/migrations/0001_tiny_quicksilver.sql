CREATE TABLE "api_rate_limits" (
	"rate_key" text PRIMARY KEY NOT NULL,
	"window_start" bigint NOT NULL,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "api_rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "moving_enquiries" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
ALTER TABLE "moving_enquiries" ADD COLUMN "request_hash" text;--> statement-breakpoint
CREATE INDEX "api_rate_limits_expires_at_idx" ON "api_rate_limits" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "moving_enquiries_idempotency_key_uidx" ON "moving_enquiries" USING btree ("idempotency_key") WHERE idempotency_key IS NOT NULL;--> statement-breakpoint
DO $$
BEGIN
  REVOKE ALL ON public."api_rate_limits" FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public."api_rate_limits" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public."api_rate_limits" FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public."api_rate_limits" TO service_role;
  END IF;
END $$;