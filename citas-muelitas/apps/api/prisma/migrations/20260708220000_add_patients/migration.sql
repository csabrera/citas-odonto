-- Patients table (M3 Phase A)

CREATE TABLE "patients" (
    "id"                     TEXT      NOT NULL,
    "clinicId"               TEXT      NOT NULL,
    "documentTypeId"         TEXT      NOT NULL,
    "documentNumber"         TEXT      NOT NULL,
    "firstName"              TEXT      NOT NULL,
    "lastNamePaternal"       TEXT      NOT NULL,
    "lastNameMaternal"       TEXT,
    "birthDate"              TIMESTAMP(3),
    "gender"                 TEXT,
    "phone"                  TEXT,
    "email"                  TEXT,
    "address"                TEXT,
    "emergencyContactName"   TEXT,
    "emergencyContactPhone"  TEXT,
    "notes"                  TEXT,
    "active"                 BOOLEAN   NOT NULL DEFAULT true,
    "createdById"            TEXT,
    "createdAt"              TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"              TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "patients_clinicId_documentTypeId_documentNumber_key"
    ON "patients"("clinicId", "documentTypeId", "documentNumber");

CREATE INDEX "patients_clinicId_idx"         ON "patients"("clinicId");
CREATE INDEX "patients_lastNamePaternal_idx" ON "patients"("lastNamePaternal");

ALTER TABLE "patients"
    ADD CONSTRAINT "patients_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "patients"
    ADD CONSTRAINT "patients_documentTypeId_fkey"
    FOREIGN KEY ("documentTypeId") REFERENCES "document_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "patients"
    ADD CONSTRAINT "patients_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
