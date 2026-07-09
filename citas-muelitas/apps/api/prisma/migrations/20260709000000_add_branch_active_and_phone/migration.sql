-- M-Sedes: add active + phone + name unique constraint

ALTER TABLE "branches"
  ADD COLUMN "phone"  TEXT,
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX "branches_clinicId_name_key" ON "branches"("clinicId", "name");
CREATE INDEX "branches_clinicId_idx" ON "branches"("clinicId");
