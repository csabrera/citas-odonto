-- M5-A: Appointments

CREATE TABLE "appointments" (
    "id"              TEXT         NOT NULL,
    "clinicId"        TEXT         NOT NULL,
    "branchId"        TEXT         NOT NULL,
    "patientId"       TEXT         NOT NULL,
    "dentistId"       TEXT         NOT NULL,
    "serviceId"       TEXT,
    "startsAt"        TIMESTAMP(3) NOT NULL,
    "endsAt"          TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER      NOT NULL,
    "status"          TEXT         NOT NULL DEFAULT 'SCHEDULED',
    "notes"           TEXT,
    "cancelReason"    TEXT,
    "createdById"     TEXT,
    "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"       TIMESTAMP(3) NOT NULL,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "appointments_clinicId_startsAt_idx" ON "appointments"("clinicId", "startsAt");
CREATE INDEX "appointments_dentistId_startsAt_idx" ON "appointments"("dentistId", "startsAt");
CREATE INDEX "appointments_branchId_startsAt_idx" ON "appointments"("branchId", "startsAt");
CREATE INDEX "appointments_patientId_idx" ON "appointments"("patientId");

ALTER TABLE "appointments"
  ADD CONSTRAINT "appointments_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "appointments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "appointments_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "appointments_dentistId_fkey" FOREIGN KEY ("dentistId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "appointments_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "services"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "appointments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
