-- Bachs checkout details for the admin payments dashboard.
ALTER TABLE "payments"
  ADD COLUMN "method" VARCHAR(40),
  ADD COLUMN "methodDetail" VARCHAR(80),
  ADD COLUMN "feeAmount" DECIMAL(10, 2),
  ADD COLUMN "settlementAmount" DECIMAL(10, 2),
  ADD COLUMN "customerName" VARCHAR(160),
  ADD COLUMN "customerEmail" VARCHAR(320),
  ADD COLUMN "receiptUrl" TEXT,
  ADD COLUMN "providerStatus" VARCHAR(40),
  ADD COLUMN "providerData" JSONB,
  ADD COLUMN "providerSyncedAt" TIMESTAMP(3);

CREATE INDEX "payments_createdAt_idx" ON "payments"("createdAt");
