CREATE TABLE "Notification" (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "recipientId" UUID NOT NULL REFERENCES "User"(id) ON DELETE CASCADE,
  "patientId" UUID NOT NULL,
  "doctorId" UUID NOT NULL,
  version UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pending','approved','declined','cancelled','revoked','expired','primary','replaced')),
  "visibleAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "readAt" TIMESTAMPTZ,
  FOREIGN KEY ("patientId","doctorId") REFERENCES "AccessGrant"("patientId","doctorId") ON DELETE CASCADE,
  UNIQUE ("recipientId",version,kind),
  CHECK ("recipientId" IN ("patientId","doctorId"))
);
CREATE INDEX "Notification_recipientId_visibleAt_idx" ON "Notification" ("recipientId","visibleAt");

-- Existing requests should be reviewable immediately after upgrade.
INSERT INTO "Notification" ("recipientId","patientId","doctorId",version,kind,"visibleAt")
SELECT "patientId","patientId","doctorId",version,'pending',"requestedAt" FROM "AccessGrant" WHERE status='pending';

INSERT INTO "Notification" ("recipientId","patientId","doctorId",version,kind,"visibleAt")
SELECT recipient,"patientId","doctorId",version,'expired',"expiresAt"
FROM "AccessGrant" CROSS JOIN LATERAL unnest(ARRAY["patientId","doctorId"]) AS recipient
WHERE status='approved' AND temporary AND "expiresAt">now();
