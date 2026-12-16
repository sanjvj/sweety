CREATE TABLE "Session" (
  digest TEXT PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMPTZ NOT NULL
);
CREATE INDEX "Session_expiresAt_idx" ON "Session" ("expiresAt");
