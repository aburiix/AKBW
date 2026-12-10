-- Loyiha egasi: Touch ID (passkey) bilan kirish va harakatlar jurnali
ALTER TABLE "Admins" ADD COLUMN "is_owner" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "OwnerPasskey" (
    "id" SERIAL NOT NULL,
    "admin_id" INTEGER NOT NULL,
    "credential_id" TEXT NOT NULL,
    "public_key" BYTEA NOT NULL,
    "counter" BIGINT NOT NULL DEFAULT 0,
    "transports" TEXT NOT NULL DEFAULT '',
    "device_name" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMP(3),
    CONSTRAINT "OwnerPasskey_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "OwnerPasskey_credential_id_key" ON "OwnerPasskey"("credential_id");
CREATE INDEX "OwnerPasskey_admin_id_idx" ON "OwnerPasskey"("admin_id");
ALTER TABLE "OwnerPasskey" ADD CONSTRAINT "OwnerPasskey_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "Admins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "OwnerAudit" (
    "id" SERIAL NOT NULL,
    "admin_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL DEFAULT '',
    "ip" TEXT NOT NULL DEFAULT '',
    "user_agent" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OwnerAudit_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "OwnerAudit_admin_id_createdAt_idx" ON "OwnerAudit"("admin_id", "createdAt");

-- Ega: birinchi (va hozircha yagona) SuperAdmin
UPDATE "Admins" SET "is_owner" = true
WHERE "id" = (SELECT min("id") FROM "Admins" WHERE "role" = 'SuperAdmin');
