-- CreateEnum
CREATE TYPE "Slot" AS ENUM ('fasting', 'breakfast', 'lunch', 'dinner');

-- CreateEnum
CREATE TYPE "AccessStatus" AS ENUM ('pending', 'approved', 'declined', 'cancelled', 'revoked');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Patient" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "reportRevision" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Doctor" (
    "id" UUID NOT NULL,

    CONSTRAINT "Doctor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reading" (
    "id" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "slot" "Slot" NOT NULL,
    "value" INTEGER NOT NULL,
    "time" TIME(0),
    "note" VARCHAR(250),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessGrant" (
    "patientId" UUID NOT NULL,
    "doctorId" UUID NOT NULL,
    "status" "AccessStatus" NOT NULL DEFAULT 'pending',
    "temporary" BOOLEAN NOT NULL,
    "primary" BOOLEAN NOT NULL DEFAULT false,
    "requestedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMPTZ,
    "expiresAt" TIMESTAMPTZ,
    "revokedAt" TIMESTAMPTZ,

    CONSTRAINT "AccessGrant_pkey" PRIMARY KEY ("patientId","doctorId")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Patient_code_key" ON "Patient"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Reading_patientId_date_slot_key" ON "Reading"("patientId", "date", "slot");

-- CreateIndex
CREATE INDEX "AccessGrant_doctorId_status_idx" ON "AccessGrant"("doctorId", "status");

-- AddForeignKey
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_id_fkey" FOREIGN KEY ("id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_id_fkey" FOREIGN KEY ("id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessGrant" ADD CONSTRAINT "AccessGrant_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessGrant" ADD CONSTRAINT "AccessGrant_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- https://www.postgresql.org/docs/16/ddl-constraints.html
ALTER TABLE "Reading" ADD CONSTRAINT glucose_range CHECK ("value" BETWEEN 40 AND 600);
ALTER TABLE "User" ADD CONSTRAINT normalized_email CHECK (email = lower(trim(email)));
ALTER TABLE "AccessGrant" ADD CONSTRAINT valid_access CHECK (
  "doctorId" <> "patientId"
  AND (NOT "primary" OR (status = 'approved' AND NOT temporary))
  AND ((status = 'revoked') = ("revokedAt" IS NOT NULL))
  AND ((status IN ('approved','revoked')) = ("approvedAt" IS NOT NULL))
  AND (("expiresAt" IS NOT NULL) = (temporary AND "approvedAt" IS NOT NULL))
  AND ("expiresAt" IS NULL OR "expiresAt" = "approvedAt" + interval '24 hours')
);
CREATE UNIQUE INDEX one_primary_doctor ON "AccessGrant" ("patientId") WHERE "primary";
