# Verification and release evidence

[Setup](../README.md#local-setup-for-development) · [Requirements](PRD.md) · [UI acceptance](DESIGN.md#7-accessibility-and-visual-review) · [CI](../.github/workflows/ci.yml)

## Reproduce the checks

Run the README setup through Prisma generation. Run `pnpm lint` for ESLint and Prettier and `pnpm typecheck` to build shared artifacts and check packages. Then `pnpm test` runs Vitest and `pnpm build` builds the workspace. The database flag is opt-in. Plain unit runs do not establish that the migration or API works.

For the full suite use a disposable database. The following Bash subshell expects the local PostgreSQL and Redis Compose services from the README, a trusted .env and PostgreSQL client utilities. It creates a fresh database, applies all migrations and removes only the database it successfully created. Never run this against hosted data. The integration tests insert synthetic rows.

```bash
(
  set -e
  set -a
  source .env
  set +a
  export PGHOST=127.0.0.1 PGPORT=55432 PGUSER=sweety PGDATABASE=sweety
  export PGPASSWORD="$POSTGRES_PASSWORD"
  db="sweety_test_$(openssl rand -hex 6)"
  createdb "$db"
  trap 'dropdb "$db"' EXIT
  export DATABASE_URL="postgresql://sweety:$POSTGRES_PASSWORD@127.0.0.1:55432/$db"
  pnpm db:generate
  pnpm db:migrate
  pnpm lint
  pnpm typecheck
  SWEETY_DB_TEST=1 SWEETY_REDIS_TEST=1 pnpm test
  pnpm build
)
```

## Automated evidence after the patient journal milestone

| Suite | Tests | What it proves |
|---|---:|---|
| [Reminder eligibility](../packages/shared/tests/reminders.test.ts) | 2 | Due minute, midnight, incomplete and complete days, disabled settings and malformed time |
| [Worker](../apps/worker/tests/reminders.test.ts) | 1 | PostgreSQL scan, stale and disabled jobs, fourth reading before delivery and simultaneous retries. Use the README walkthrough for live Redis delivery. |
| [Inbox](../packages/shared/tests/inbox.test.ts) | 2 | Day grouping across local midnight and explicit read actions. The demo HTTP test also checks recipient isolation, read state, stale requests and expiry cancellation. |
| [Consent and pagination](../packages/shared/tests/care.test.ts) | 3 | Role checks, expiry at exactly 24 hours and page windows |
| [Demo samples](../packages/shared/tests/demo.test.ts) | 1 | Valid slots, gaps, leap day and reproducible data |
| [Demo access](../apps/api/tests/demo.test.ts) | 1 | Repeated seeding, approved roster, role checks and preserving edits, stale approvals, primary transfer and revoked report access |
| [Registration](../packages/shared/tests/auth.test.ts) | 5 | Normalization, short or mismatched passwords, byte limit and timezone handling |
| [Reading schema](../packages/shared/tests/reading.test.ts) | 21 | Required value, accepted boundaries, malformed values, date and leap day, slot, time, note and unknown field handling |
| [Database](../packages/database/tests/database.test.ts) | 2 | Concurrent slot collision, different owners, edit conflict, range checks, primary and temporary grant constraints |
| [HTTP authentication](../apps/api/tests/auth.test.ts) | 1 | Reject role injection, register, reject duplicate and wrong password, restore viewer and invalidate on logout |
| [Analytics](../packages/shared/tests/analytics.test.ts) | 2 | Comparison ranges, leap years, backfills, gaps and incomplete days |
| [Journal rules](../packages/shared/tests/journal.test.ts) | 12 | Date ranges, daily trends, statistics, slot selection and completed-day streaks |
| [Report cache](../apps/api/tests/report-cache.test.ts) | 3 | Key scope, Redis failure, malformed payloads, reuse, expiry and revision changes |
| [Journal HTTP](../apps/api/tests/journal.test.ts) | 5 | Cache invalidation on moves and note edits. Ownership, invalid input, concurrent inserts, revisions, updates, deletion and report cutoffs |

**Browser regression check.** Register a fictional patient. Submit a blank reading, correct it and save. Try the same slot again and verify the conflict. Filter History to one slot, edit the value and confirm the filter persists. Delete the last matching item, check the filtered empty state and clear filters. Compare three values of 98, 142 and 126 with a daily average of 122.0. Check an empty previous month. Interrupt a report request and verify Retry recovers. Review [screenshots](../README.md) at desktop and mobile widths.

Each test can contain multiple assertions. The database and HTTP suites require the disposable flag. Existing tests do not establish full patient isolation in future endpoints. Browser screenshots are manual evidence until a runnable suite is committed.

## Acceptance matrix for future PRs

| Case / PRD | Setup and action | Expected outcome | Layer |
|---|---|---|---|
| A01 AUTH-01 | Register a patient then refresh and log out | Same ID on refresh. No viewer or private screen after logout. Password hash never returned. | HTTP and browser |
| A02 ONB-01 | Skip step two, open a second browser and log in | No repeat onboarding. Copy ID still available from Me. | Browser |
| J01 LOG-01 | Add four slots then submit a fifth. Edit one value without moving slots. | Four unique rows. Helpful full-day error. In-place edit succeeds. | API and database |
| J02 LOG-02 | Enter blank, 39, 40, 600, 601, 40.5 and tomorrow at local midnight | Accepted endpoints save. Each invalid value preserves input and identifies its field. | Shared and React Testing Library |
| J03 LOG-01 | Move a reading into an occupied slot, then a free slot across months | Conflict leaves source unchanged. Valid move updates both summaries and affected comparisons. | HTTP and browser |
| J04 LOG-01 | Cancel deletion then confirm deletion of a final entry | Cancel preserves note. Confirm removes it. Pagination and empty state remain valid. | Browser |
| J05 LOG-01 | Two patients have entries on the same date. Attempt actions outside the active profile. | Lists, edits, deletion, reports, exports and cache return only authorized data. | HTTP |
| R01 REP-01 | Select 15 Oct 2026 with entries on Sep 30, Oct 1, Oct 15 and Oct 16 | Daily includes Oct 15. MTD includes Oct 1 and 15. Previous includes Sep 30. | Shared |
| R02 REP-01 | Test January, leap February, empty period, singleton and 100/100/101 | Correct boundaries, null empty stats, singleton average with one decimal and 100.3 mean. | Shared |
| R03 REP-02 | Uneven daily counts, missing slot and missing day | Weighted aggregate, null gaps, selectable series, readable data equivalent. | Shared and browser |
| R04 SUM-01 | Complete yesterday, leave today unfinished, then complete it and delete a past slot | Streak persists, increments and recalculates. Today's partial count is separate. | Shared |
| R05 EDU-01 | View general reference guide at 320px and 200% zoom | Caveat visible beside ranges, no individualized classifications. | Manual |
| C01 CARE-01 | Request, decline, request again and cancel | Only intended participants see each request. None grants report access. | HTTP |
| C02 CARE-01 | Approve temporary access hours after request and warm the cache | Valid until exactly approval plus 24 hours. At expiry deny cached and fresh reads. | HTTP with controlled clock |
| C03 CARE-01 | Approve two ongoing doctors, transfer primary and revoke one | One primary, one independent active grant, no data loss. No doctor can mutate readings. | Database and browser |
| C04 CARE-01 | Open a request in two tabs then act on the stale tab after cancellation | No stale approval. UI refreshes to current status. | Browser |
| P01 PREF-01 | Run reminder twice for users with zero, three and four readings | One notification each for zero and three, none for four. Disabled preferences suppress work. | Worker and database |
| P02 PREF-01 | Change timezone, run after local midnight and simulate repeated clock hour | No stale or duplicate reminder. Inbox reflects read state across sessions. | Worker |
| D01 DEMO-01 | Load fixtures, browse both roles and clear them | No ordinary or unrelated reviewer records change. Demo marker remains visible. | End to end |
| N01 NFR-05 | Disable Redis then read and correct a report | Database-backed counts stay correct. Retry does not duplicate a reminder. | Integration |
| N02 NFR-03 | Navigate with keyboard and screen reader in both themes | Labels, errors, focus order and recovery are usable. No color-only distinctions. | Manual |

## Release checklist

- [ ] Install from a clean checkout, apply migrations, run all four commands and demonstrate isolated seeding and reset.
- [ ] Rehearse signup, authentication, four readings, edit, delete, reports, pagination, doctor consent and expiry. Record failing and passing cases in PRs.
- [ ] Verify seven bonus items individually. Include cache invalidation evidence, actual form interaction tests and a deterministic background job demonstration.
- [ ] Verify responsive and accessible layouts using the design guide. Capture actual screenshots, including meaningful empty and error states.
- [ ] Verify development preview and production separation, deployment recovery and ₹0 constraints. Describe unsupported features plainly.
- [ ] Revisit optional notes, printing, manual review and forgot-password delivery. Move incomplete work to the roadmap.
- [ ] Check public history, README commands, .env.example, assumptions, seed instructions, reviewer journey, V2 recommendations, screenshot or walkthrough and release notes. Verify the submitted commit and tag.

### Review requests and educational guidance

Use separate patient and doctor demo sessions. Check that only the primary connection offers Request review. Send one request and refresh Patients. Verify the badge, queue ordering, trend and report access. Mark reviewed once and verify the patient inbox. Edit a reading and check that Care reports a change since review. Switch primary doctors during a second request and confirm the old request can no longer be completed.

Shared tests cover role, expiry, duplicate and same-slot comparison rules. The database-backed demo test checks stale revision rejection, notification delivery, replay protection and reassignment. In Summary confirm that the guide and individual-target note appear together, including on a narrow screen.

### PDF report checks

Run the export component tests with `pnpm test`. For print layout, open both demo roles in separate sessions, send a review request and open that patient in the doctor portal. Save daily, month-to-date and previous-month PDFs from Reports. Compare the name, dates, four statistics and row count with the screen. Check that only the selected report appears, even when the doctor’s seven-day trend is open. Confirm that dark mode produces dark text on white paper. Check the repeated patient and period headings on subsequent pages.

Enable notes on a report containing sample notes and confirm they print. Change periods and verify that notes are excluded again. Use synthetic data for saved examples.

### Password recovery

Run the database-backed auth test for unknown email responses, resend cooldown, expiry, concurrent redemption, session revocation and login with the replacement password. Shared tests cover malformed links, mismatched passwords, byte limits and origin validation. For browser verification, use a regular local account and the private mailbox described in the README. Check that the token disappears from the address bar and that a mismatched confirmation can be corrected. Reopen the used link and confirm rejection. Test actual delivery separately on a configured staging server.

### Reading form and application states

After building shared packages, run `pnpm exec vitest run apps/web/tests` for the frontend suite. The standard root test command includes it. Reading tests use the actual form, custom pickers and validators. HTTP responses are isolated for repeatable conflict and outage tests. Cover blank and malformed input, both inclusive limits, tomorrow, custom slot selection, notes, save progress, duplicate and daily limits, edit retries and delete confirmation.

For the browser check, navigate directly to a missing nested URL. Confirm HTTP 404 and the home link in light and dark themes. Delay the first session lookup, return a non-JSON gateway failure and retry with a successful response. The opening state, retry page and sign-in screen should appear in sequence. Repeat against the built preview.

### Container smoke test

The Compose CI job starts a fresh stack with the reviewer script. It runs `node scripts/stack-smoke.mjs` through Nginx, verifies a JavaScript asset and the missing-page status, registers a disposable account, checks session restoration and reads a daily report after create, edit and delete. It verifies logout, runs the seed explicitly and signs into the patient demo. Run this test only on disposable data because registration leaves a test account. CI removes the job’s isolated volumes at the end.

### Security and accessibility checks

Run `pnpm audit` for production and development packages. The production CI gate fails on high and critical advisories. Test same-origin browser writes through the deployed proxy, validate origin rejection and the 429 retry header, and verify the demo session filter. Run registration, reading creation and reporting with keyboard-only picker navigation in light and dark themes. Check the console for blocked scripts and verify that dialogs restore focus when closed. Repeat with screen readers before claiming accessibility conformance. See [release gates](SECURITY.md).

### Same-origin release candidate

The CI verification job runs scripts/check-hosted.sh after building the workspace. It starts a production-mode API with compiled web assets, verifies the commit, checks both one-click demos and rejects cross-account care requests and exercises auth and readings against a disposable database. The loopback smoke client replays its own cookie. Verify the Secure cookie separately in a browser on the actual HTTPS domain.

For read-only hosted verification run `node scripts/verify-release.mjs https://your-site.example COMMIT_SHA` with the complete lowercase commit hash. This checks the health response, revision, unauthenticated session, demo availability, HTML security policy and JavaScript asset. It never seeds data or registers a user.

### Full-day corrections and measurement clock

1. Fill three slots. Verify that Add reading offers the remaining slot. Save the fourth, press Add reading again and verify four edit options with no new input.
2. Select an entry and cancel. Check that the existing values remain. Confirm an edit and save a changed value. Verify the total stays four and the patient and authorized doctor both see (edited) after refresh. Unchanged saves must preserve revision and marker.
3. Verify that a direct row still supports confirmed deletion. Attempt concurrent inserts into an empty slot and expect exactly one success and one 409.
4. At 17:13 patient-local time, verify 17:13 is available and 17:14 is disabled. Test 00:00, yesterday at 23:59, omitted time and a PATCH that moves a late measurement to today. Check the server rejects invalid writes even without the picker. Confirm the reminder clock still allows later times.

### Reading trends

Check a day with fasting, breakfast and dinner readings. The chart should show three values, a missing lunch marker and one connecting line. Switch to 7 days and confirm the preceding dinner is separate from the next fasting point. Check single-slot filtering in Reports, doctor visibility and that the PDF includes all recorded slots regardless of the interactive filter.

## Hosted acceptance run · 17 December 2026

The [Neon integration PR](https://github.com/sanjvj/sweety/pull/15) exercised the [development workflow](https://github.com/sanjvj/sweety/actions/runs/50056888261). The [main workflow](https://github.com/sanjvj/sweety/actions/runs/50057525030) tracks the release of its merge commit. Each deployment checks the served revision, HTML, JavaScript bundle, API health and signed-out state. The following additional checks were run separately.

| Check | Observed result |
|---|---|
| Environment isolation | A temporary development user appeared in the development Neon project only. The same credentials succeeded on development and returned HTTP 401 on production. Cleanup was verified in both databases. |
| Reading limits | The development API rejected a null value, 39, 601, 100.5, a future date, a duplicate slot and another insert after all four slots were filled. |
| Calendar ranges | For 15 October 2024, readings of 90, 130, 100 and 120 averaged 110.0. Including 600 on 1 October produced a month-to-date mean of 208.0. The previous month contained only 40 on 30 September. |
| Paging and corrections | Page two contained three of six readings at a limit of three. Editing 90 to 100 changed the daily mean to 112.5. Deleting all entries returned an empty daily report. Logout and cleanup succeeded. |

For another hosted test, use a unique fictional identity and arrange cleanup first. Keep the destructive database test suite on a disposable local database. The read-only release check alone cannot demonstrate database isolation.

## Regular doctor walkthrough

Use the [production site](https://sweety-bmer.onrender.com) for both sessions. The five [review profiles](../README.md#test-a-regular-doctor-account) are ordinary accounts with fictional names and non-deliverable email identifiers. They have no access to shared demo records. Obtain credentials privately from the project owner. Never include passwords, patient IDs, cookies or private files in screenshots or pull requests.

1. **Patient window.** Create a normal test account and save a fictional reading and note. Open Care and copy the patient ID.
2. **Doctor window.** Use a separate browser profile or private window. Sign in with the assigned email and password. Under Patients, enter the ID, choose Ongoing or 24 hours, then select Send request. A pending request alone must not unlock reports.
3. **Patient window.** Refresh Care. Confirm the requesting doctor's name and duration, then approve. To test refusal, decline a second doctor's request.
4. **Doctor window.** Select Refresh, open the assigned patient and choose View reports. Confirm the reading and note are visible and read-only. After the patient edits the reading, reopen the report to fetch the correction. The app uses refresh for these updates.
5. **Isolation.** Sign in as a different doctor without a grant. The same patient must be absent. Approving an ongoing second doctor allows the patient to change the primary designation. Revoke the first doctor's access separately if it should end.
6. **Cleanup.** Revoke the test grants in Care, confirm, refresh the doctor roster and verify the patient disappears. Sign out in both windows. Registered account data persists across demo resets.
