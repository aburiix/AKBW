-- Brend o'zi nom/logotip/loginni 30 kunda 1 marta o'zgartiradi (admin — cheklovsiz)
ALTER TABLE "Factories" ADD COLUMN "name_changed_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "logo_changed_at" TIMESTAMP(3);
ALTER TABLE "Factories" ADD COLUMN "login_changed_at" TIMESTAMP(3);
