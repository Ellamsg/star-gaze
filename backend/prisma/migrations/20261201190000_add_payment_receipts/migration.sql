-- Track the booking receipt email sent after a successful payment.
ALTER TABLE "payments"
  ADD COLUMN "receiptAttemptedAt" TIMESTAMP(3),
  ADD COLUMN "receiptSentAt" TIMESTAMP(3),
  ADD COLUMN "receiptMessageId" VARCHAR(100),
  ADD COLUMN "receiptError" TEXT;
