-- M4-A: Service catalog (categories + services)

CREATE TABLE "service_categories" (
    "id"        TEXT      NOT NULL,
    "clinicId"  TEXT      NOT NULL,
    "code"      TEXT      NOT NULL,
    "name"      TEXT      NOT NULL,
    "active"    BOOLEAN   NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "service_categories_clinicId_code_key"
    ON "service_categories"("clinicId", "code");
CREATE INDEX "service_categories_clinicId_idx"
    ON "service_categories"("clinicId");

ALTER TABLE "service_categories"
    ADD CONSTRAINT "service_categories_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE TABLE "services" (
    "id"                       TEXT      NOT NULL,
    "clinicId"                 TEXT      NOT NULL,
    "categoryId"               TEXT      NOT NULL,
    "code"                     TEXT      NOT NULL,
    "name"                     TEXT      NOT NULL,
    "description"              TEXT,
    "estimatedDurationMinutes" INTEGER   NOT NULL,
    "basePrice"                DECIMAL(10, 2) NOT NULL,
    "active"                   BOOLEAN   NOT NULL DEFAULT true,
    "createdAt"                TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"                TIMESTAMP(3) NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "services_clinicId_code_key"
    ON "services"("clinicId", "code");
CREATE INDEX "services_clinicId_idx"
    ON "services"("clinicId");
CREATE INDEX "services_categoryId_idx"
    ON "services"("categoryId");

ALTER TABLE "services"
    ADD CONSTRAINT "services_clinicId_fkey"
    FOREIGN KEY ("clinicId") REFERENCES "clinics"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "services"
    ADD CONSTRAINT "services_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "service_categories"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
