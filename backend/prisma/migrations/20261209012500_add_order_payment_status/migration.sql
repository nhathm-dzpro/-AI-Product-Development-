-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'AWAITING_CONFIRMATION', 'PAID');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "paymentRequestedAt" TIMESTAMP(3),
ADD COLUMN     "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID';

-- Backfill existing PAID orders so paymentStatus matches status
UPDATE "Order" SET "paymentStatus" = 'PAID' WHERE "status" = 'PAID';

-- CreateIndex
CREATE INDEX "Order_paymentStatus_idx" ON "Order"("paymentStatus");
