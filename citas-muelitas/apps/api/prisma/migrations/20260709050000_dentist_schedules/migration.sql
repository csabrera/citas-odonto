-- M5-B: DentistSchedule

CREATE TABLE "dentist_schedules" (
    "id"        TEXT         NOT NULL,
    "clinicId"  TEXT         NOT NULL,
    "dentistId" TEXT         NOT NULL,
    "branchId"  TEXT         NOT NULL,
    "weekday"   INTEGER      NOT NULL,
    "startTime" TEXT         NOT NULL,
    "endTime"   TEXT         NOT NULL,
    "active"    BOOLEAN      NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dentist_schedules_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "dentist_schedules_dentistId_weekday_idx" ON "dentist_schedules"("dentistId", "weekday");
CREATE INDEX "dentist_schedules_branchId_weekday_idx" ON "dentist_schedules"("branchId", "weekday");
CREATE INDEX "dentist_schedules_clinicId_idx" ON "dentist_schedules"("clinicId");

ALTER TABLE "dentist_schedules"
  ADD CONSTRAINT "dentist_schedules_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "dentist_schedules_dentistId_fkey" FOREIGN KEY ("dentistId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "dentist_schedules_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
