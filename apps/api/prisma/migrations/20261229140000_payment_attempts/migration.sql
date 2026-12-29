CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'approved', 'declined', 'expired', 'cancelled');
CREATE TABLE "payment_attempts" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "gateway" TEXT NOT NULL,
  "gateway_payment_id" TEXT,
  "method" TEXT NOT NULL DEFAULT 'pix',
  "status" "PaymentStatus" NOT NULL DEFAULT 'pending',
  "qr_code" TEXT,
  "pix_copy_paste" TEXT,
  "idempotency_key" TEXT NOT NULL,
  "raw_response" JSONB,
  "expires_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_attempts_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payment_attempts_idempotency_key_key" ON "payment_attempts"("idempotency_key");
CREATE UNIQUE INDEX "payment_attempts_one_pending_per_order" ON "payment_attempts"("order_id") WHERE "status" = 'pending';
CREATE INDEX "payment_attempts_order_id_created_at_idx" ON "payment_attempts"("order_id", "created_at");
