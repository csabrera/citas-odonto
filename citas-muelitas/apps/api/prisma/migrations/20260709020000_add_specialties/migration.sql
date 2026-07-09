-- Specialties catalog + N:M with users

CREATE TABLE "specialties" (
    "id"          TEXT      NOT NULL,
    "code"        TEXT      NOT NULL,
    "name"        TEXT      NOT NULL,
    "description" TEXT,
    "active"      BOOLEAN   NOT NULL DEFAULT true,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "specialties_code_key" ON "specialties"("code");

CREATE TABLE "user_specialties" (
    "userId"      TEXT      NOT NULL,
    "specialtyId" TEXT      NOT NULL,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_specialties_pkey" PRIMARY KEY ("userId", "specialtyId")
);

CREATE INDEX "user_specialties_specialtyId_idx" ON "user_specialties"("specialtyId");

ALTER TABLE "user_specialties"
  ADD CONSTRAINT "user_specialties_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "user_specialties_specialtyId_fkey" FOREIGN KEY ("specialtyId") REFERENCES "specialties"("id") ON DELETE CASCADE ON UPDATE CASCADE;
