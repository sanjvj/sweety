# Proposed contracts
Users have a normalized unique email, bcrypt hash, role and IANA timezone. Patients have a unique opaque public code. Readings reference the owner, DATE, four-value slot enum, integer with range check, optional local time and note. Unique owner/date/slot guarantees the daily cap under concurrency.

POST /auth/register, /auth/login and /auth/logout manage access. GET /readings accepts page and limit (defaults 1 and 20). POST /readings creates. PATCH and DELETE /readings/:id are owner scoped. GET /reports accepts date and period (daily, mtd, previous). Use inclusive calendar ranges and round only the final mean.

Grants reference doctor and patient with status, approval and expiry. Verify current permission before every report cache lookup. Expire temporary grants at approval plus 24 hours. A committed mutation increments the patient report revision in the same transaction. Include revision, patient, period and date in expiring cache keys so moves invalidate both periods.

Deduplicate reminders by patient, local date and kind. Recheck preferences and count at processing time. Never log glucose or notes.
