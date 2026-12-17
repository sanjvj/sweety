# Sweety · Low-level design

[Requirements](PRD.md) · [Service boundaries](HLD.md) · [Interface states](DESIGN.md) · [Verification](TESTING.md)

This is the contract reference for implementers. **Current** means verified in the repository at 87ef5a3. **Proposed** specifies a design for a future PR. Proposed paths, error codes, indexes and tables are internal design choices and do not advertise deployed endpoints. Update this document and tests when a contract changes.

## Current persistence model

Read [schema.prisma](../packages/database/prisma/schema.prisma) together with the [initial migration](../packages/database/prisma/migrations/202612160001_initial/migration.sql) and [session migration](../packages/database/prisma/migrations/202612170001_sessions/migration.sql). The SQL includes constraints absent from the Prisma model.

```mermaid
erDiagram
  User ||--o| Patient : has
  User ||--o| Doctor : has
  User ||--o{ Session : opens
  Patient ||--o{ Reading : owns
  Patient ||--o{ AccessGrant : authorizes
  Doctor ||--o{ AccessGrant : requests
  User {
    uuid id PK
    string email UK
    string passwordHash
    string name
    string timezone
    timestamptz createdAt
  }
  Patient {
    uuid id PK,FK
    string code UK
    int reportRevision
  }
  Doctor {
    uuid id PK,FK
  }
  Reading {
    uuid id PK
    uuid patientId FK
    date date
    Slot slot
    int value
    time time
    string note
    timestamptz createdAt
    timestamptz updatedAt
  }
  AccessGrant {
    uuid patientId PK,FK
    uuid doctorId PK,FK
    AccessStatus status
    boolean temporary
    boolean primary
    timestamptz requestedAt
    timestamptz approvedAt
    timestamptz expiresAt
    timestamptz revokedAt
  }
  Session {
    string digest PK
    uuid userId FK
    timestamptz expiresAt
  }
```

| Entity | Constraints, interpretation and access path |
|---|---|
| User | UUID, trimmed lower-case unique email, bcrypt hash and timezone. Profile presence describes the role. There is no role column. The foreign keys alone permit neither or both profiles. Provisioning must enforce a single intended role and reject ambiguous accounts on protected routes. |
| Patient and Doctor | Each uses its User ID as a primary and foreign key. A patient's unique public code is separate from internal identity. A doctor's name comes from User. Specialization and professional verification are absent. |
| Reading | Unique composite key (patientId, date, slot) supports owner/date ranges and at most four entries. Slot enum restricts values. SQL bounds integers to 40–600. Time is nullable local TIME(0), note nullable VARCHAR(250). Prisma maintains updatedAt. The future-date check belongs to the timezone-aware boundary. |
| AccessGrant | Composite patient/doctor key stores one current relationship. Index on doctorId and status supports assigned lists. SQL prevents self-grants, limits primary to approved ongoing access and enforces one primary per patient through a partial unique index. Approval and revocation timestamps correspond to state. Temporary expiry equals approval plus 24 hours. |
| Session | Digest primary key, user foreign key with cascading deletion, indexed expiry. Session expiry is checked on reads. Scheduled removal of expired rows remains pending. |

## Authentication

Current implementation lives in [auth.ts](../apps/api/src/auth.ts), [input schemas](../packages/shared/src/auth.ts) and [server startup](../apps/api/src/index.ts). The web client uses relative paths. Vite currently forwards only `/auth`. Add other route prefixes explicitly when implemented.

| Current route | Input | Successful response | Failure behavior |
|---|---|---|---|
| GET /health | None | 200 `{"status":"ok"}` | Liveness alone |
| POST /auth/register | JSON name, email, password, confirmPassword, timezone | 200 viewer and new session | 400 first validation issue, 409 uniqueness conflict |
| POST /auth/login | JSON email and password | 200 viewer and new session | 400 malformed fields, 401 incorrect credentials |
| GET /auth/me | Session cookie if present | 200 viewer or JSON null for absent or expired session | Failure to reach API must offer retry |
| POST /auth/logout | JSON empty object from the client | 200 null, clears cookie and removes matching digest | Idempotent when session is already absent |

Auth requests accept JSON POSTs with an 8 KB body limit. Unsupported media gets 415. Current error responses generally use `{"message":"…"}`. The generic middleware distinguishes syntax errors from other failures. Normalize body size and media errors in a future API PR.

Trim name to 1–100 characters. Trim and lowercase email, cap at 254 and validate format. Reject unknown fields. Validate timezone through Intl. Preserve password input exactly, require at least eight characters as measured by the current JS schema and at most 72 UTF-8 bytes. Check confirmation at registration. Hash with bcrypt cost 12. Registration generates six random bytes rendered as `SW-XXXXXX-XXXXXX` in uppercase hexadecimal. A rare code collision currently shares the duplicate-account error path. Future work should distinguish collisions and retry only code generation.

A random 32-byte token is returned in the HTTP-only `sweety` cookie. Store only its SHA-256 digest. Path is /, SameSite is Lax, Secure is enabled in production, and the lifetime is seven days from issuance. Auth responses are no-store. The viewer projection is name plus nullable patient code and nullable doctor ID. Do not expose hash, digest or other profiles.

```mermaid
sequenceDiagram
  participant Browser
  participant API
  participant DB as PostgreSQL
  Browser->>API: Register validated patient fields
  API->>DB: Create user and patient together
  DB-->>API: Internal user ID
  API->>DB: Store fresh session digest and expiry
  API-->>Browser: Viewer and cookie
  Browser->>API: GET /auth/me
  API->>DB: Lookup unexpired digest
  DB-->>API: Viewer or no row
  API-->>Browser: Viewer or null
  Browser->>API: POST /auth/logout
  API->>DB: Remove matching session
  API-->>Browser: Clear cookie
```

Before public launch, define deployment-specific origin policy, request throttling, session cleanup, security headers, sensitive-log filtering and account recovery. Never store secrets or session cookies in the repository, URLs or client storage.

## Proposed HTTP and validation conventions

Validate params, queries, JSON and externally returned data with Zod. Use strict input objects. Reject unknown fields, including client-selected ownership and role. Resolve the session before accessing patient records. Require explicitly authorized scope for every object. Return 401 for a missing session, 403 for an unavailable role operation and a consistent 404 for inaccessible individual records. Return 400 for invalid input, 409 for conflicts and a retryable 503 for unavailable dependencies. Extend existing errors compatibly with stable `code` and optional `field` while retaining `message`.

### Journal contracts

The [journal router](../apps/api/src/journal.ts) and [shared contracts](../packages/shared/src/journal.ts) implement the routes below. This section supersedes the opening baseline for journal endpoints. The client refreshes data after a confirmed write so a rejected duplicate never appears in a report.

| Implemented route | Request and result |
|---|---|
| POST /readings | Full reading input. Server supplies patient ID. Return 201 and persisted reading with ID. |
| GET /readings | page=1 and limit=20 by default. Maximum 100. Optional inclusive from, to and slot. Return items, page, limit and total. |
| GET /readings/summary | Optional date defaults to patient-local today. Returns date, today, the account timezone, seven days of entries ending on the selected date and completed-day streak. |
| GET /readings/:id | UUID lookup scoped to owner. Return complete entry for inspection or edit. |
| PATCH /readings/:id | Nonempty changed fields. Merge with owned row and validate the final shape. Use explicit null to clear optional fields at the patch boundary. Return 200 updated entry. |
| DELETE /readings/:id | Delete only the owned entry after client confirmation. Return 204. A repeat returns 404. |
| GET /reports | Required date and period of daily, mtd or previous. Subject is the authenticated patient. |

Example request body for creating a reading

```json
{
  "date": "2026-10-15",
  "slot": "lunch",
  "value": 126,
  "time": "14:15",
  "note": "Late lunch"
}
```

The [shared schema](../packages/shared/src/index.ts) accepts whole numbers or trimmed digit strings. Reject blank, null, whitespace, booleans, fractions and nonnumeric strings. Canonical output is an integer. Accept a valid YYYY-MM-DD and optional HH:mm with no offset. Serialize PostgreSQL DATE and TIME as calendar components without browser timezone conversion. Map absent optional fields to null in storage. Treat an empty trimmed note as absent. Keep note text plain.

**Measurement boundary.** Resolve the local date and 24-hour HH:mm from a single server instant using the account timezone. Validate POST and the fully merged PATCH with measurementSchema. For example, moving yesterday’s 23:59 reading to today at noon fails even when PATCH omits time. The client uses the timezone returned by the summary. The server independently checks the result and returns 400 for a future date or time. The seed leaves time blank on sample rows whose scheduled clock time is still in the future.

**Correction metadata.** Migration 202612170008_edited adds Reading.edited with a false default. No prior edit history is inferred from creation and update timestamps. The server sets the flag on a real change and rejects it in client input. The shared serializer returns it for lists, summary, doctor previews and report entries. A no-op returns the existing row without changing the report revision or review status.

**Write algorithm**

1. Resolve patient, timezone and current local date from the server clock. Parse the requested ID and payload. For patch, fetch the owned entry, normalize optional clears and validate the merged result. A change to date or slot needs a destination check.
2. Lock the owning Patient row before reading occupancy. Count destination entries excluding the current row. Return HTTP 409 with the daily limit for a full destination or the duplicate slot explanation for an occupied target. Prechecks supply helpful messages. Concurrent inserts are arbitrated by the composite unique constraint.
3. In one transaction persist the owner-scoped mutation and increment Patient.reportRevision once. On a unique conflict roll back, re-read occupancy and map the conflict. A move never deletes the original first. If two people edit one record concurrently, the proposed safeguard is a conditional write using the last observed updatedAt with a reload-on-conflict path.
4. Return only committed results. Invalidate client lists for both dates, date-spanning reports, comparisons, streaks, calendar and summary. Do not increment a revision on rejected writes. Re-fetch the slot after an ambiguous network outcome.

Use descending date, enum slot order and stable ID for pagination. Filter before counting and paging. Validate positive bounded integers and from ≤ to. An out-of-range valid page returns an empty list and total, allowing navigation to the last page.

## Report calculations

All domain math belongs in `packages/shared`. Database adapters select scoped data. React formats derived results. Use date-only calendar arithmetic in the patient's timezone for both patient and doctor, and UTC instants for grant expiry and audit timestamps.

| Period | Start | Exclusive end | Previous comparison |
|---|---|---|---|
| daily | selected date D | D plus one calendar day | D minus one day |
| mtd | first day of D's month | D plus one day | Previous month through min(day(D), days in that month) |
| previous | first day of prior month | first day of D's month | Complete month before that |

For 15 Jan 2026, previous covers 1–31 Dec 2025. For 31 Mar 2024, the month-to-date comparison ends on 29 Feb. Never subtract a fixed 30 days. Invalid dates and future anchors are errors. A current month-to-date report includes partial readings today even though the consistency denominator excludes the unfinished day.

Proposed daily response for one recorded value:

```json
{
  "period": "daily",
  "start": "2026-10-15",
  "end": "2026-10-15",
  "count": 1,
  "highest": 126,
  "lowest": 126,
  "average": 126,
  "readings": [{"slot": "lunch", "value": 126, "time": "14:15", "note": null}]
}
```

- Response end is inclusive. Format average with one fractional digit, including 126.0. Divide the raw sum by count and round once. Do not average rounded daily averages. For zero rows return count 0, null statistics and an empty list.
- Group chart series by date. For a day with 98, 142 and 126, the daily point is 122.0 while the latest lunch entry is 126. Missing days and slot observations remain null. Never interpolate absent values as measured data.
- Calculate each slot mean from that slot's observations only. Comparison is 100 × (current − previous) / previous using unrounded means. Hide it when either mean is unavailable or the denominator is zero.
- **Tracking start** is the earlier of registration-local date and earliest recorded date. Intersect that start with the report dates and yesterday. This counts gaps after a backfill and can change historical consistency when the earliest entry is deleted. The API computes the denominator, prior mean and percentage change in the same snapshot as the entries. The insights object is included in the v2 report cache. Return unavailable when there are no eligible dates. Otherwise divide eligible entries by four times eligible dates and display a percentage with counts.
- To compute a streak, start today when complete, otherwise yesterday. Count backwards while every day has all four slots. Stop at the first missing or incomplete day. A seven-day chart is not a seven-day limit on streak calculation.
- **Proposed latest rule** uses last occupied slot in daily order when times are incomplete. If every entry has a measurement time, use latest time with slot order as tie-breaker. Never present entry creation time as measured time.

## Access lifecycle

```mermaid
stateDiagram-v2
  [*] --> Pending: Doctor requests
  Pending --> Declined: Patient declines
  Pending --> Cancelled: Doctor cancels
  Pending --> Approved: Patient approves
  Approved --> Revoked: Patient revokes
  Approved --> Expired: Temporary deadline reached
  Declined --> Pending: New request
  Cancelled --> Pending: New request
  Revoked --> Pending: New request
  Expired --> Pending: New request
```

Expired is derived, not a stored enum. Access requires approved status, the exact patient/doctor pair and either an ongoing grant or server time strictly earlier than expiresAt. At equality deny access. The worker never decides whether someone can read a report.

The [care router](../apps/api/src/care.ts) serves both roles. The session determines the actor and restricts demo users to other demo identities. The database gives each relationship a version UUID. The patient row is locked before checking the current version and applying a transition. A stale decision returns 409, including when the previous request was cancelled and replaced.

| Route | Contract |
|---|---|
| GET /care | Lists pending and active pairs for the caller. Pending doctors see only the code they submitted and request metadata. Approved doctors can search their returned list locally. |
| POST /care/requests | A doctor supplies patientCode and temporary. Exact matches only. Reset a terminal or expired pair with a fresh version. |
| POST /care/decisions | Supply counterparty id, version and action. Doctors can cancel pending requests. Patients can approve, decline, revoke or designate an ongoing doctor as primary. Replacing the primary leaves prior access active. |
| GET /care/reports/:patientId | Supply date and period. A repeatable-read transaction checks the exact grant, expiry and patient-local day before using the same report calculations as the journal. |

Care refreshes on focus and every 15 seconds. An open temporary report also schedules a refresh at expiry. New requests to the API enforce current permissions independently of browser refresh. The latest relationship replaces prior state. A separate audit history remains future work.

## Report cache and background work

**[Report cache](../apps/api/src/report-cache.ts).** Resolve the session and current grant in PostgreSQL first. Fetch the current revision. Build a key from environment, demo context, projection version, patient, revision, local today, timezone, period and selected date. Cache only data common to authorized viewers. Keep identity, role actions and permission state outside cached results. Validate hits. On a miss compute from a consistent snapshot and store under the observed revision for 300 seconds. Never publish an older result under a newer revision. The API uses a dedicated client with a 100 ms command timeout and no offline queue. An unavailable client or invalid cache payload falls back to PostgreSQL. An unsuccessful cache write returns the computed result. Clear client data on logout or loss of permission. Revision changes must also cover edits and deletions of notes.

**Care inbox.** The grant transition and notification insert commit together. The unique recipient, version and kind tuple prevents duplicate events. Requests and cancellations go to patients. Approvals, refusals, revocations and primary changes go to doctors. Temporary approvals schedule a row for each participant at expiry. Earlier revocation deletes future expiry rows. Visibility is based on server time and never grants permission.

GET /care/notifications returns the session recipient’s visible rows newest first. POST /care/notifications accepts either a single notification ID in `id` or `{"all":true}`. Both operations exclude future rows. The UI groups events by browser-local date and compares the event version to current Care data before focusing a request. The API checks the original version again on any decision. No glucose values or notes are stored in notifications.

**Reminder storage.** Patient reminder settings are stored on Patient. GET and POST /care/reminder resolve the patient from the session. The API accepts a boolean reminderEnabled and a 24-hour HH:mm reminderTime. Reminder notifications use a patient-local reminderDate with a unique patient/date pair. A SQL constraint requires a patient recipient and excludes doctor links for these rows.

```mermaid
sequenceDiagram
  participant Scan
  participant Q as BullMQ
  participant W as Worker
  participant DB as PostgreSQL
  participant Web
  Scan->>DB: Find due local dates
  Scan->>Q: Enqueue patient ID and date
  Q->>W: Deliver job
  W->>DB: Recheck preferences, date and slot count
  alt Incomplete and due
    W->>DB: Insert notification with unique event key
  else Complete, disabled or stale
    W->>W: Skip without sending
  end
  Web->>API: Refresh inbox
  API->>DB: Read recipient notifications
  DB-->>API: Scoped results
  API-->>Web: Inbox
```

Use the existing strict reminder schema with patientId and date. The catch-up policy sends once after the due time during the same local date, skips stale past dates and deduplicates repeated local hours. Retry transient failures with a bound. Log only outcome and anonymous job metadata. Use distinct queue and cache key spaces, bounded cache expiry and queue-safe memory settings. Test command use before scheduling a hosted worker.

The proposed preferences interface includes GET and PATCH /preferences. Scope all reads and updates to the session recipient. A review request and Mark reviewed require the current primary relationship. Marking a notification read never approves a request or acknowledges a medical review.

### Primary doctor review

`POST /care/reviews` accepts the other account’s ID and access version. A patient sends `action=request` with the previous review ID or null on first use. This prevents a delayed retry from reopening a completed request. A doctor sends `action=complete` with the outstanding review ID and the report revision displayed in Care. Invalid input returns 400. A stale revision, wrong role or missing active primary grant returns 409. Reload Care before retrying.

The transaction locks the patient row shared by reading writes and grant changes. It writes the latest review state on AccessGrant and inserts a notification for the opposite party using the review ID as its event version. A new request replaces completed state. Revocation and reassignment clear it. The inbox retains past events. The current grant version remains independent so requesting review cannot invalidate an access decision.

Care lists outstanding requests first. Their seven-day trend ends today in the patient’s time zone. A changed report revision flags journal changes after acknowledgment, including edits and deletions. This is a journal-level acknowledgment, with no assertion that individual entries were examined.

### Account recovery

POST /auth/forgot accepts a normalized email. For a valid address the response is JSON null, regardless of account eligibility. A conditional update replaces a non-demo account’s reset digest at most once per minute. The API generates 32 random bytes and stores a SHA-256 digest and expiration. Delivery runs after the response. Failures clear only the matching digest. The trusted website origin comes from server configuration. The browser reads the URL fragment into memory and removes it from history. Reloading requires reopening the message.

POST /auth/reset accepts the token, password and confirmation. It checks eligibility before bcrypt work and repeats the digest and expiration conditions when writing. The winning transaction replaces the password, clears reset state and deletes all sessions. A concurrent login locks the user and checks the password hash again before creating its session. The client requires a fresh login.

The two endpoints share a per-process limit of 20 attempts per client IP in 15 minutes. Before scaling, move this limit to shared storage and verify reverse proxy address handling. Add durable delivery retries and monitoring for a hosted service.

### Slot-based trends

The shared dailyTrend helper groups actual entries over an inclusive date range. slotTrend expands each day to four ordered positions. An empty position carries a null value. The graph joins adjacent recorded positions within each date and starts a new line for the following date. When filtering a single slot, join only consecutive dates with a measurement for that slot. The day, week, doctor view and printed charts use the same mapping. Report statistics continue to use all raw readings.
