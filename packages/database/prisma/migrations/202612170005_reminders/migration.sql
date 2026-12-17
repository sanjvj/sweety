ALTER TABLE "Patient"
  ADD COLUMN "reminderEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "reminderTime" TEXT NOT NULL DEFAULT '20:00'
    CHECK ("reminderTime" ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

ALTER TABLE "Notification"
  ALTER COLUMN "doctorId" DROP NOT NULL,
  ADD COLUMN "reminderDate" DATE,
  DROP CONSTRAINT "Notification_kind_check",
  ADD CONSTRAINT "notification_scope" CHECK (
    (kind='reminder' AND "doctorId" IS NULL AND "recipientId"="patientId" AND "reminderDate" IS NOT NULL)
    OR (kind IN ('pending','approved','declined','cancelled','revoked','expired','primary','replaced')
        AND "doctorId" IS NOT NULL AND "reminderDate" IS NULL)
  ),
  ADD CONSTRAINT "Notification_patientId_reminderDate_key" UNIQUE ("patientId","reminderDate");
