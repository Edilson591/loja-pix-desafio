CREATE TYPE "WebhookEventStatus" AS ENUM ('received', 'processed', 'failed', 'needs_review');
CREATE TABLE "webhook_events" (
  "id" TEXT NOT NULL,
  "gateway" TEXT NOT NULL,
  "event_id" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" "WebhookEventStatus" NOT NULL DEFAULT 'received',
  "attempt_count" INTEGER NOT NULL DEFAULT 0,
  "last_error" TEXT,
  "processed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "webhook_events_gateway_event_id_key" ON "webhook_events"("gateway", "event_id");
CREATE INDEX "webhook_events_status_updated_at_idx" ON "webhook_events"("status", "updated_at");
