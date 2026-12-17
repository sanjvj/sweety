ALTER TABLE "User"
 ADD COLUMN "resetDigest" TEXT UNIQUE,
 ADD COLUMN "resetExpires" TIMESTAMPTZ,
 ADD CONSTRAINT reset_pair CHECK (("resetDigest" IS NULL) = ("resetExpires" IS NULL));
