-- M3-B: MedicalHistory (append-only) + Allergy

CREATE TABLE "medical_history_entries" (
    "id"           TEXT      NOT NULL,
    "clinicId"     TEXT      NOT NULL,
    "patientId"    TEXT      NOT NULL,
    "type"         TEXT      NOT NULL,
    "title"        TEXT      NOT NULL,
    "description"  TEXT      NOT NULL,
    "authoredById" TEXT      NOT NULL,
    "authoredAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt"     TIMESTAMP(3),
    "voidedById"   TEXT,
    "voidReason"   TEXT,

    CONSTRAINT "medical_history_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "medical_history_entries_patientId_authoredAt_idx" ON "medical_history_entries"("patientId", "authoredAt");
CREATE INDEX "medical_history_entries_clinicId_idx" ON "medical_history_entries"("clinicId");

ALTER TABLE "medical_history_entries"
  ADD CONSTRAINT "medical_history_entries_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "medical_history_entries_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "medical_history_entries_authoredById_fkey" FOREIGN KEY ("authoredById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "medical_history_entries_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


CREATE TABLE "allergies" (
    "id"           TEXT      NOT NULL,
    "clinicId"     TEXT      NOT NULL,
    "patientId"    TEXT      NOT NULL,
    "substance"    TEXT      NOT NULL,
    "severity"     TEXT      NOT NULL,
    "reaction"     TEXT,
    "notes"        TEXT,
    "active"       BOOLEAN   NOT NULL DEFAULT true,
    "createdById"  TEXT      NOT NULL,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "allergies_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "allergies_patientId_idx" ON "allergies"("patientId");
CREATE INDEX "allergies_clinicId_idx" ON "allergies"("clinicId");

ALTER TABLE "allergies"
  ADD CONSTRAINT "allergies_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "allergies_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "allergies_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
