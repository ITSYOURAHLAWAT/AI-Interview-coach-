CREATE TABLE "guest_practices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner" text NOT NULL,
	"session" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"pending_token" uuid,
	"pending_until" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "guest_practices_expiry" ON "guest_practices" USING btree ("expires_at");