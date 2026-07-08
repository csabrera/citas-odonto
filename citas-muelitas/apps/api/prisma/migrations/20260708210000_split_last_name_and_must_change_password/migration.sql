-- Split "lastName" into "lastNamePaternal" (required) + "lastNameMaternal" (optional)
-- and add "mustChangePassword" flag for forced first-login password rotation.

ALTER TABLE "users"
  ADD COLUMN "lastNamePaternal"   TEXT,
  ADD COLUMN "lastNameMaternal"   TEXT,
  ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;

UPDATE "users"
   SET "lastNamePaternal" = COALESCE(NULLIF(trim("lastName"), ''), 'Sin apellido');

ALTER TABLE "users"
  ALTER COLUMN "lastNamePaternal" SET NOT NULL;

ALTER TABLE "users"
  DROP COLUMN "lastName";
