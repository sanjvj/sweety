# Decisions · 2026-12-16
- PostgreSQL satisfies the explicit database requirement and supports atomic uniqueness. MongoDB would duplicate persistence.
- A modular API and separate worker keep deployment smaller than microservices. Shared TypeScript rules avoid divergent UI and API calculations.
- Patient-local calendar dates preserve historical entries across timezone conversions. UTC instants suit access expiry.
- Firebase Hosting serves static previews. Render, Neon and Upstash are candidates pending free-tier validation. A bounded hosted worker trades punctuality for cost compared with dedicated hosting.

## 2026-12-16 · Workspace foundation
Use pnpm workspaces and TypeScript project-local builds instead of a separate build orchestrator. React with Vite and Express keep the UI and HTTP process independently deployable. Zod shares validation across processes, while a separate labels export keeps static views small. Vitest covers rules without a browser. ESLint with typescript-eslint and Prettier enforce consistent code in CI instead of relying on editor settings. Node, Express and React declarations support strict type checks.

## 2026-12-16 · PostgreSQL persistence
Prisma 6 and its matching client provide typed queries and reviewable migrations. Compared with handwritten SQL alone, this reduces mapping work. Retain custom SQL for range checks and one primary doctor per patient. Compose runs PostgreSQL 16 locally and in CI so concurrent inserts exercise real database constraints.

## 2026-12-17 · Patient sign-in
Use bcrypt and its TypeScript declarations for the required password hashing. Enforce the byte limit before hashing. Store session digests in PostgreSQL so logout can invalidate sessions without a second datastore. The alternative of self-contained tokens complicates immediate revocation. Use Tailwind and its Vite plugin for semantic theme tokens. Vite 8 replaces Vite 6 to resolve bundler warnings when importing validation schemas.

## How to maintain this record

Read [requirements](PRD.md) for outcomes and [design](DESIGN.md) for interface rules. Record the date, issue, alternatives, choice, consequence and status when a decision changes. Mark superseded entries and link the replacement so history remains understandable. Technical proposals in the LLD are not product approvals.

## Product and delivery decisions · 16–17 Dec 2026

| ID | Decision and status | Reason, alternative and cost |
|---|---|---|
| D01 | Accepted · independent public Sweety repository, pnpm monorepo, GitHub Flow | One change can cover schema, server and UI. A permanent develop branch adds synchronization overhead. Use separate environments and short-lived branches. The workspace must stay independent of parent projects. |
| D02 | Accepted · required features first, then all seven bonuses and optional polish | A runnable core protects the three-day deadline. Advanced monitoring, hospital administration and optional recovery services would otherwise compete with validation and reports. |
| D03 | Accepted · patients register without a doctor, doctors provisioned separately | Self-declared doctor status undermines trust. Requiring a doctor at signup excludes independent trackers. Controlled provisioning adds setup work and does not verify professional credentials by itself. |
| D04 | Accepted · doctor enters exact ID and patient approves in-app | Phone lookup requires extra identifying data and can be ambiguous. Email adds delivery infrastructure. A public ID is a lookup key only. No global directory. |
| D05 | Accepted · many-to-many read-only grants, full history including notes, ongoing or 24 hours | A single doctor column cannot support second opinions. Full history gives context at the cost of broader disclosure. Show scope before approval. Changing primary is independent of revoking access. |
| D06 | Accepted · one optional primary from ongoing doctors | Gives manual review requests a clear destination. Automatically notifying every temporary doctor would be noisy. Automated clinical alerts await reviewed rules and consent in V2. |
| D07 | Accepted · flexible slot timing and backdating, optional actual time, confirmed destructive actions | Late entry is routine. Enforcing a clock window or signup cutoff loses history. Explicit confirmation protects against accidental deletion or revocation. |
| D08 | Accepted · general references with visible disclaimer | No universal personalized thresholds, fabricated tolerance or clinical labels. Meal slot alone cannot establish a two-hour interval. Defer personalized plans and escalation. |
| D09 | Accepted · average and slot views, completeness heatmap and neutral comparisons | A single average can conceal differences between slots. More controls require accessible labels, equivalent tabular data and clear missing observations. |
| D10 | Accepted · customizable daily reminder, in-app inbox and initials | One local time keeps the scheduler manageable. Avoid phone verification, photo storage and email delivery as prerequisites. Individual slot reminders and external channels are later options. |
| D11 | Accepted · PDF via print as a stretch item | Browser printing avoids permanent export files and another service. Page layout varies by browser and needs manual testing. CSV remains future scope. |
| D12 | Accepted · isolated reviewer experiences | Demo shortcuts must not mutate ordinary accounts. Explicit Settings actions load and clear fixtures. Operational isolation and reset behavior need proof before release. |
| D13 | Accepted · Concept 02 for product, Concept 03 for authentication | The first teal direction and grouped auth fields were rejected. Use coral drop, iPhone-style hierarchy, persistent labels and actual browser comparisons. Desktop auth retains a serif display accent. |
| D14 | Selected, pending integration · Firebase Hosting and ₹0 ceiling | The static frontend can use preview channels. The API, database, Redis and worker need separate validation. Paid cloud plans and a permanently billed worker are outside scope. |

## Proposed defaults requiring review before the relevant feature

| Question | Working recommendation | Consequence to review |
|---|---|---|
| When does consistency tracking start after backfill? | Earlier of registration and earliest recorded day | A single old entry can introduce many missing days. Decide whether to count only explicit pre-registration days instead. |
| Which measurement is latest when some times are absent? | Use slot order for that date | Keeps a deterministic display without inventing measurement times. |
| A fifth entry is also a duplicate. Which error wins? | Full-day message for a new fifth entry | An edit of the same row remains valid. A partially filled day shows the slot conflict. |
| How should a hosted browser reach the API? | Prove compatible same-site routing or another reviewed session design in both environments | The local proxy alone cannot establish preview or live behavior. |
| What happens if a reminder runs late? | Catch up once on the same patient-local date | Avoid stale reminders. Document best-effort delivery and prove deduplication. |
| How should interactive demo resets work? | Separate reviewer data from ordinary data and other reviewers | Confirm ownership, retention and reset boundaries before adding a seed path. |

## Tool choices

Installed tooling is recorded in the workspace manifests and [lockfile](../pnpm-lock.yaml). Planned libraries such as TanStack Query, React Hook Form, React Router, Recharts, Redis/BullMQ, React Testing Library, Playwright and logging or HTTP middleware are not implied by mockups. Revisit the need for each before adding it. The existing HTTP tests use fetch. A second HTTP testing library should have a clear benefit. Keep proposed third-party services subject to setup approval.

## 2026-12-17 · Brand artwork
Use responsive SVG outlines traced from the approved desktop and mobile sign-in images. Native text rendering changed the letter shapes across devices. The favicon reuses the compact silhouette. Potrace and pngjs were temporary tracing tools outside the workspace. Only the vector assets ship, with no additional application dependencies.

## 2026-12-17 · Authentication typography
System fonts changed heading shapes and character widths on Linux. Use local Latin WOFF2 assets for Inter and DM Serif Display with fallback fonts for other scripts. These are visual matches to the reference PNGs, which contain no editable type information. Keep text selectable and maintain the independently traced brand artwork. Fontsource distributes both [Inter](https://fontsource.org/fonts/inter) and [DM Serif Display](https://fontsource.org/fonts/dm-serif-display). License files accompany the assets. No remote font request is needed at runtime.

### 17 Dec 2026 · GitHub Actions runtime

GitHub reported that the v4 actions relied on its automatic migration from Node 20. Use Node 24 runners for [checkout](https://github.com/actions/checkout/blob/v7.0.1/action.yml), [Node setup](https://github.com/actions/setup-node/blob/v7.2.0/action.yml) and [pnpm setup](https://github.com/pnpm/action-setup/blob/v6.1.1/action.yml). The application verification runtime remains Node 22. Pinning releases requires deliberate upgrades and avoids depending on the temporary runner fallback.

### 17 Dec 2026 · Daily reminder delivery

Added the assignment's BullMQ 5 dependency to the worker and Redis 7 to Compose. The scanner runs inside the worker process. A separate cron service would add deployment work and per-user repeat schedules would need reconciliation after timezone and preference changes. One minute scans are simple for this dataset. At larger scale, index the next due time and process batches. The worker sends only a patient UUID and calendar day through the queue. PostgreSQL is the final duplicate check. See [BullMQ job IDs](https://docs.bullmq.io/guide/jobs/job-ids) and [connection configuration](https://docs.bullmq.io/guide/connections).

### 17 Dec 2026 · Report caching

Declare ioredis 5.11.1 directly in the API, reusing the version installed by BullMQ. The API needs a separate connection with a short command timeout, while the worker waits for reconnection. See [ioredis connection options](https://github.com/redis/ioredis#auto-reconnect). A process-local cache would duplicate entries across API instances. Deleting individual period keys on writes would require tracking every affected range and handling concurrent fills. Revision keys trade cache reuse and up to five minutes of stale storage for straightforward invalidation across all periods. The hash hides identifiers in key names. Redis values contain the actual report and require the same access restrictions as the database.

### 2026-12-17 · Password recovery delivery

Use a private local mailbox for offline development and an optional [Resend HTTPS adapter](https://resend.com/docs/api-reference/emails/send-email) through native fetch. This avoids an SMTP dependency and keeps reset secrets out of the console. Production disables the filesystem fallback. No provider account is provisioned by the repository. See the [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) for the rationale behind generic replies, expiring single-use links and session revocation.

### 2026-12-17 · Reading form interaction tests

Use React Testing Library and its DOM peer with jsdom under Vitest. These are development dependencies only. Static markup tests cannot submit forms, move focus or verify recovery after failed requests. A simulated DOM lets CI exercise those interactions without downloading a browser. jsdom lacks native dialog behavior, so the tests supply only open and close methods. Verify actual focus trapping and layout in Chrome.

### 2026-12-17 · Docker review environment

Use one multi-stage Dockerfile with a shared Node build for the API, migrations and worker. This preserves pnpm workspace links and the Prisma native engine at the cost of extra build tools in the local backend image. Nginx serves only the compiled frontend and proxies API calls. Running Vite in the container would couple reviewers to a development server. Startup migrates automatically, while demo provisioning remains explicit. Local host development still works with only the two infrastructure services.

### 2026-12-17 · Security and test dependencies

The dependency audit flagged transitive dependencies in Prisma configuration, BullMQ and Vitest. Update Vitest to 4.1.12 and override only the affected parent edges for effect, deepmerge-ts and semver. Moving the entire database stack to another major version would expand the migration scope. The deepmerge-ts override crosses a major version, so keep Prisma generation, migrations and the database tests in the release gate. Remove each override when upstream dependencies resolve patched versions.

Use same-origin browser writes and private proxy addresses. The fixed-window limiter has no Redis availability requirement. It is deliberately process-local and does not provide a distributed quota. See [security review](SECURITY.md) for limitations and hosted configuration.

### 2026-12-17 · Same-origin hosting and comparison labels

Serve the built web app and API from each Render service with separate Neon projects. This avoids cross-site session cookies on unrelated hosting domains. Two isolated local Redis processes provide best-effort queues without requiring two hosted Redis subscriptions. The tradeoff is service sleep and ephemeral queue state. See the [deployment runbook](DEPLOYMENT.md).

The previous-month report uses the entire preceding calendar month. Its comparison uses the full month before that. Show both ranges alongside their own averages so the comparison date cannot be mistaken for the reporting period.

## 2026-12-17 · Neon Postgres

Keep Prisma and the existing Express session model. The requested Neon CLI installed
`@neon/config` for typed service configuration and `@neon/env` for environment
tooling. The application does not need a second database driver or Neon Auth.
A long-running Render service can use one direct URL for migrations and runtime.
Revisit pooling if we scale out. Separate Neon projects isolate development and live
data even though both default branches are named production. Keep credentials
and the local project link outside Git.
