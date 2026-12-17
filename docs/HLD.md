# Sweety · High-level design

[Product scope](PRD.md) · [Low-level contracts](LLD.md) · [Interface rules](DESIGN.md) · [Decisions](DECISIONS.md) · [Verification](TESTING.md)

## 1. Context and constraints

Sweety serves a patient entering up to four glucose measurements a day and a doctor reviewing records under an explicit grant. A clinician and patient may each have several relationships. Neither hospital membership nor knowledge of an ID confers access. No public doctor directory, automatic medical advice or external health data exchange is in scope.

The assignment fixes React, Express, Node.js and PostgreSQL. The team chose one pnpm workspace, a modular HTTP service and a separately runnable worker. A single database transaction can enforce ownership, uniqueness and report freshness. Splitting each feature into a service would add deployments and cross-service consistency work without an independent scaling requirement. Queue processing has a different lifetime, so it runs separately.

**Reading the diagrams.** The first diagram describes the local implementation at the documentation baseline. The others describe the intended V1 design. Dotted arrows mark optional or proposed integrations. See [delivery evidence](PRD.md#2-delivery-and-evidence) before inferring availability.

## 2. Running system

```mermaid
flowchart LR
  Browser[Browser] -->|localhost 5173| Web[Vite and React]
  Web -->|Auth and journal proxy| API[Express port 3000]
  API -->|Prisma| DB[(PostgreSQL 16 in Compose)]
  Shared[Shared TypeScript and Zod] --> Web
  Shared --> API
  Shared --> Worker[Daily reminder worker]
  Worker --> DB
  Worker <-->|BullMQ| Redis[(Redis 7)]
  API <-->|Reports| Redis
```

React renders account forms and the patient journal. Vite proxies `/care`, `/auth`, `/readings` and `/reports` to port 3000. Express resolves the patient from the session and queries PostgreSQL directly. Reports use a five-minute Redis cache after authorization. Cache misses and Redis failures use PostgreSQL. `GET /health` is a direct API liveness check and says nothing about database readiness. PostgreSQL listens on host loopback port 55432 and persists in a named volume. Compose also starts Redis for BullMQ. The separate worker scans eligible accounts, consumes jobs and writes to the existing inbox.

### Workspace ownership

| Location | Responsibility | Exclusions |
|---|---|---|
| [apps/web](../apps/web) | React presentation, input, route state, data fetching and accessible feedback | No independent clinical thresholds, averages, permission decisions or database clients |
| [apps/api](../apps/api) | HTTP parsing, session lookup, ownership, orchestration, serialization and consistent errors | No trust in caller-supplied owner, profile, local today or aggregate values |
| [packages/shared](../packages/shared) | Strict schemas, business policies, date math, summaries, consistency, streak and reminder eligibility with Vitest | No environment credentials, persistence or framework-specific UI |
| [packages/database](../packages/database) | Prisma generation, schema, reviewed SQL migrations, typed persistence and transactions | No direct browser use. Do not let a schema regeneration silently remove SQL-only constraints. |
| [apps/worker](../apps/worker) | Scheduled scans, bounded jobs, retries and notification persistence | No clinical monitoring. Do not log patient details. |
| [.github/workflows](../.github/workflows) | Reproducible verification and future trusted deployments | No deployment credentials in untrusted pull requests |

## 3. V1 target and trust boundaries

```mermaid
flowchart TB
  Patient[Patient] --> UI
  Doctor[Doctor] --> UI
  subgraph Client
    UI[React application]
  end
  UI -->|HTTPS JSON and session cookie| Boundary
  subgraph Server
    Boundary[Validate and authenticate] --> Access[Ownership and grant checks]
    Access --> Journal[Journal and reports]
    Access --> Care[Care Team and preferences]
    Access --> Inbox[Notification queries]
    Journal --> Data[Prisma persistence]
    Care --> Data
    Inbox --> Data
    Journal -.-> Cache[(Redis report cache)]
  end
  Data --> DB[(PostgreSQL source of truth)]
  Clock[Scheduler] --> Runner[Reminder scan]
  Runner --> DB
  Runner --> Queue[(BullMQ on Redis)]
  Queue --> Worker[Reminder processor]
  Worker --> DB
  UI -.->|Focus refresh and polling| InboxRoute[Authenticated inbox endpoint]
  InboxRoute --> Boundary
```

**Browser boundary.** Validate form input for immediate feedback, then repeat validation at the HTTP boundary. The browser must not hold database credentials or decide whether a report is authorized. Do not persist medical response bodies across accounts. On sign-out clear in-memory user queries, pending private navigation and profile state.

**Service boundary.** Resolve the session for each protected operation. The API authorizes the action and patient before reading a cached result. Use explicit response projections. A patient's grant to one doctor never extends to a second account. Date comparisons for reports use patient time. Elapsed access uses server instants.

**Persistence boundary.** PostgreSQL owns profiles, credentials, sessions, journal entries and grants. Patient reminder preferences, review state on the primary grant and inbox notifications also live here. Review actions and their notices commit together in PostgreSQL. Redis can accelerate reports and transport jobs. A cache entry cannot establish either the existence of a session or an active grant.

**Demo boundary.** Each environment keeps its five demo identities in the same database as its registered accounts. Only the server assigns demo keys. Sessions determine the active account and care lookups require matching demo status. Cache keys include the patient identity and report revision. A daily transaction replaces only the named demo accounts’ data. See the [deployment guide](DEPLOYMENT.md).

## 4. Critical flows

### A. Patient starts a session

Registration validates identity fields, hashes the password and creates the user and patient together. The API persists a digest for a fresh session and returns only a viewer projection. React restores the projection on page load. The current implementation creates the session after the user transaction. If session creation fails, a retry may encounter an existing account. Offer sign-in as recovery. See [auth details](LLD.md#authentication).

### B. Reading write and derived views

```mermaid
sequenceDiagram
  actor P as Patient
  participant W as Web
  participant A as Express
  participant S as Shared rules
  participant D as PostgreSQL
  P->>W: Save a corrected date and value
  W->>A: PATCH reading by ID
  A->>D: Resolve session and owned row
  A->>S: Validate merged input against local today
  A->>D: Write and increment patient revision in one transaction
  alt Occupied target slot
    D-->>A: Conflict and rollback
    A-->>W: Field error
    W-->>P: Keep draft and offer existing entry
  else Committed
    D-->>A: Updated entry
    A-->>W: Confirmed result
    W->>A: Refresh affected history and summaries
    W-->>P: Show updated progress
  end
```

The revision scheme invalidates every old aggregate for one patient, including previous-month views anchored in the following month. It sacrifices some cache reuse to avoid fragile lists of affected keys. Bound retention with expiry. The UI must refresh both source and destination days even when the current screen shows only one.

### C. Doctor consent and report access

The request creates pending state. The patient is informed in-app. Approval establishes an ongoing grant or a 24-hour window. Doctor dashboards query only active relationships. On each report fetch re-evaluate the grant before looking up a result. When access ends, reject new reads even if notification delivery is delayed. Remove stale views on refresh, revocation response or expiry. Already exported or observed data cannot be recalled.

### D. Reminder delivery

A scheduler finds patients whose local daily reminder is due. A producer sends minimal patient and date references to BullMQ. The consumer rechecks current preferences, date and reading count, records at most one reminder for the day and logs a non-identifying result. The web application refreshes the inbox after focus and periodically while active. A delayed worker does not block entry or access changes.

## 5. Environments and delivery

```mermaid
flowchart LR
  Branch[Feature branch] --> PR[Pull request]
  PR --> Tests[Locked install and disposable PostgreSQL]
  Tests --> Checks[Lint types tests build]
  Checks -.-> Dev[Trusted development deployment]
  Dev -.-> Preview[Shared Render dev URL and smoke tests]
  Checks --> Review[Review and merge]
  Preview -.-> Review
  Review --> Main[Verify main]
  Main -.-> Migrate[Compatible migrations]
  Migrate -.-> Backend[Deploy API and worker]
  Backend -.-> Live[Deploy web and smoke test]
```

| Environment | Data and execution | State |
|---|---|---|
| Local | Node processes, Vite proxy, PostgreSQL 16 Compose volume. Target adds API, web, Redis and worker services for one-command setup. | Partial |
| CI | Ubuntu runner, Node 22, pnpm lockfile, fresh PostgreSQL password and Compose database. Generate and deploy migrations, lint, typecheck, Vitest including integration, build. | Implemented in [ci.yml](../.github/workflows/ci.yml) |
| Development | Shared Render dev service with a separate Neon project and private Redis. Verify the tested SHA at /release. | Automation prepared, credentials required |
| Production demo | Separate Render service and Neon project. Main-only release after checks. | Automation prepared, credentials required |

Use short-lived feature branches and conventional commits. Run checks on PRs and pushes to main. Only trusted workflows may deploy. The target is an automatic development preview after successful PR checks and an automatic live release after successful main checks. Keep a failed release off the live frontend. Record commit, migration and previous working artifact. Revert application artifacts only when compatible with the migrated schema. Prefer additive migrations and forward repair. Test restoration separately before any destructive migration.

### Earlier hosting investigation

The [Render and Neon runbook](DEPLOYMENT.md) supersedes the original Firebase proposal below. Verify the live provider setup separately.

- Firebase Hosting on Spark is the selected static host. Hosting URLs can still use real backend resources. Confirm each preview is pointed at development only. See [Firebase preview behavior](https://firebase.google.com/docs/hosting/github-integration).
- Render, Neon and Upstash are candidates for API, PostgreSQL and Redis. Verify current quotas, geographic availability, cold starts, connection limits, TLS, queue command consumption, eviction policy and total cost before provisioning. The budget is ₹0. Do not enable billing to make a proposed topology work.
- A static host and an unrelated API hostname do not replicate Vite's local proxy. Select a same-site deployment or prove a compatible browser session design with both preview and live origins. Test registration, refresh, logout and rejection of unauthorized origins on real browsers before publishing. Do not assume the existing cookie works across sites.
- The preferred local worker stays online. A bounded scheduled GitHub workflow is a hosted candidate if a continuous process cannot fit the budget. Scheduled execution can be delayed. Test a manual run and document missed-run handling. See [GitHub schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## 6. Failure and operational review

| Failure | Required behavior | Evidence to collect |
|---|---|---|
| PostgreSQL unavailable | Show recoverable errors. Do not return cached private data if authorization cannot be verified. Do not acknowledge writes. | Separate readiness check, safe logs and retry test |
| Redis slow or unavailable | Bound wait, recompute reports from PostgreSQL, preserve writes. Delay reminders and reconcile due work after recovery. | Compare reports with cache enabled and disconnected |
| User retries an uncertain save | Refresh the slot before inviting another submission. Unique key prevents a duplicate. | Concurrent POST and lost-response scenario |
| Worker stops after persistence | A retry finds the durable notification and does not create another. | Repeat the same patient/date job |
| Access expires with a report open | Clear view on expiration or next permission check. Returning to the tab triggers revalidation. | Independent doctor and patient browser sessions |
| Sleeping API or network loss | Preserve local draft in memory, show progress then retry. Never replace an error with an empty history. | Cold start and offline browser tests |
| New release fails smoke test | Mark deployment failed, keep or restore compatible version and record the failure. | Rehearsed rollout and rollback |

Operational signals should cover request duration, status categories, database readiness, cache hits and fallbacks, queue lag, retries and delivery counts. Use aggregate counts and request IDs. Exclude credentials, cookies, email, patient codes, identifiers in URLs, values, free text and request bodies. These are planned controls. Current CI success does not establish production readiness.

### Local Compose deployment

```mermaid
flowchart LR
  Browser -->|localhost 8080| Web[Nginx and React assets]
  Web -->|API paths| API[Express]
  API --> DB[(PostgreSQL)]
  API --> Cache[(Redis)]
  Worker[BullMQ worker] --> Cache
  Worker --> DB
  Migration[One-time Prisma migration] --> DB
```

Nginx serves static assets and preserves the application’s same-origin session cookie. Missing document paths return the built 404 page. Only the proxy reaches the API on the Compose network. Both Node processes resolve Redis by service name. The migration job starts after database readiness. The worker and API start after migration success and Redis readiness. The worker updates a local timestamp after a successful database scan and queue query. The API health probe checks session lookup. The web probe calls Express through Nginx.

### Single-origin deployment option

When SERVE_WEB=1, Express serves the compiled React assets alongside the API. A missing browser document gets the built 404 page. The original Compose stack and Vite proxy keep their separate web servers by default. The application requires the web build to exist before Express starts. A missing index, theme script or error document stops startup.

Set RELEASE_SHA from the hosting platform’s actual checked-out Git commit. The optional /release endpoint returns this revision. A host must complete database migrations before starting a new API revision. The hosted URL must be an HTTPS origin and match APP_ORIGIN. Dev and production must have distinct databases, cache and queue configuration. Do not direct preview builds at production data.
