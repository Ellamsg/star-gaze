-- AlterTable
ALTER TABLE "webhook_events" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- CreateIndex
CREATE INDEX "appointments_status_paymentExpiresAt_idx" ON "appointments"("status", "paymentExpiresAt");

