-- Brend parolini kabinetda almashtiradi: undan oldingi tokenlar bekor bo'ladi.
ALTER TABLE "Factories" ADD COLUMN "password_changed_at" TIMESTAMP(3);
