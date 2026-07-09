-- Patient: optional branchId + FK + index

ALTER TABLE "patients" ADD COLUMN "branchId" TEXT;

CREATE INDEX "patients_branchId_idx" ON "patients"("branchId");

ALTER TABLE "patients"
  ADD CONSTRAINT "patients_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
