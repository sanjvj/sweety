ALTER TABLE "AccessGrant"
 ADD COLUMN "reviewId" UUID,
 ADD COLUMN "reviewRequestedAt" TIMESTAMPTZ,
 ADD COLUMN "reviewedAt" TIMESTAMPTZ,
 ADD COLUMN "reviewedRevision" INTEGER,
 ADD CONSTRAINT review_scope CHECK (
   ("reviewId" IS NULL) = ("reviewRequestedAt" IS NULL)
   AND ("reviewedAt" IS NULL) = ("reviewedRevision" IS NULL)
   AND (("reviewId" IS NULL AND "reviewedAt" IS NULL)
     OR ("reviewId" IS NOT NULL AND "primary" AND NOT temporary AND status='approved'))
 );
ALTER TABLE "Notification" DROP CONSTRAINT notification_scope,
  ADD CONSTRAINT "notification_scope" CHECK (
    (kind='reminder' AND "doctorId" IS NULL AND "recipientId"="patientId" AND "reminderDate" IS NOT NULL)
    OR (kind IN ('pending','approved','declined','cancelled','revoked','expired','primary','replaced','reviewRequested','reviewed')
        AND "doctorId" IS NOT NULL AND "reminderDate" IS NULL)
  );
