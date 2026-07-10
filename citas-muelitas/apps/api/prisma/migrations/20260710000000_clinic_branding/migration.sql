-- Add configurable branding fields to clinic
ALTER TABLE "clinics" ADD COLUMN "displayName" TEXT;
ALTER TABLE "clinics" ADD COLUMN "primaryColor" TEXT;
ALTER TABLE "clinics" ADD COLUMN "brandColor" TEXT;
