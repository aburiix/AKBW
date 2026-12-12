-- Umumiy chat: AI + operator bitta suhbatda (AssistantThread kengaytiriladi)
CREATE TYPE "ChatStatus" AS ENUM ('AI', 'WAITING', 'OPERATOR', 'CLOSED');

ALTER TABLE "AssistantThread"
  ADD COLUMN "status" "ChatStatus" NOT NULL DEFAULT 'AI',
  ADD COLUMN "ai_enabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "operator_id" INTEGER,
  ADD COLUMN "product_id" INTEGER,
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'site',
  ADD COLUMN "last_customer_at" TIMESTAMP(3),
  ADD COLUMN "admin_seen_at" TIMESTAMP(3);
CREATE INDEX "AssistantThread_status_updatedAt_idx" ON "AssistantThread"("status", "updatedAt");
ALTER TABLE "AssistantThread" ADD CONSTRAINT "AssistantThread_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "Admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "AssistantMessage" ADD COLUMN "admin_id" INTEGER;
ALTER TABLE "AssistantMessage" ADD CONSTRAINT "AssistantMessage_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "Admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;
