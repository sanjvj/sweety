# Sweety

Sweety is a blood glucose journal for four daily slots. The V1 product lets patients maintain their history and choose which doctors can review it. This educational project is for synthetic information only. It does not provide medical advice or emergency monitoring.

[Open Sweety](https://sweety-bmer.onrender.com) · [Verification workflow](https://github.com/sanjvj/sweety/actions/workflows/ci.yml) · [Hosting runbook](docs/DEPLOYMENT.md)

## Review the app

After signup, patients can [walk through Sweety](docs/screenshots/Journey.png) or skip to Summary. Open Me → Replay welcome tour to see it again. [Desktop preview](docs/screenshots/Journey-desktop.png).

1. Create a patient account using fictional details. The hosted app may take a moment to wake up. Use a throwaway password and avoid entering personal health information.
2. Add a fasting reading of 90 and an after-breakfast reading of 130 for the same day. Open Reports and select that day. Expect two entries, a low of 90, a high of 130 and an average of 110.0 mg/dL.
3. Try the fasting slot again. Edit the existing value to 100 and check that the average becomes 115.0. Delete that reading and confirm only the breakfast reading remains.
4. To try the [doctor view](docs/screenshots/DoctorDemo.png), sign out and choose **Doctor demo**. Open **Patient demo** in a separate browser profile to try both sides of a care request. Neither needs a password.

**Running application** · [Desktop summary](docs/screenshots/Desktop.png) · [Mobile summary](docs/screenshots/Mobile.png) · [Add reading](docs/screenshots/Add.png) · [Monthly trend](docs/screenshots/Reports.png)

These screenshots use fictional data from a temporary database. The [design guide](docs/DESIGN.md) also references mockups. See [delivery status](docs/PRD.md#2-delivery-and-evidence) before demonstrating a feature.

## Start here

| Question | Read | What to take away |
|---|---|---|
| What are we building and for whom? | [PRD](docs/PRD.md) | Tasks, exact outcomes, permissions, acceptance and V1/V2 scope |
| What runs where? | [High-level design](docs/HLD.md) | Running and target architectures, request paths, operations, release and failure modes |
| What do I implement? | [Low-level design](docs/LLD.md) | ER diagram, SQL invariants, endpoints, access states and worked calculations |
| What should it look and feel like? | [Design system](docs/DESIGN.md) | Approved screens, typography, tokens, layout, interaction, accessibility and review rules |
| Why was this chosen? | [Decisions](docs/DECISIONS.md) | Tradeoffs, superseded ideas and unresolved questions |
| How do I prove it works? | [Testing](docs/TESTING.md) | Automated evidence, manual checks and release gates |
| What must be checked before hosting? | [Security review](docs/SECURITY.md) | Session, proxy, cache and deployment controls |

**Code walkthrough.** Trace the sign-in request from [React](apps/web/src/main.tsx) through the [Vite proxy](apps/web/vite.config.mjs), [Express](apps/api/src/auth.ts), [validation](packages/shared/src/auth.ts) and [database](packages/database/prisma/schema.prisma). Read the [HTTP test](apps/api/tests/auth.test.ts) before changing the contract.

**Reading rules.** Each patient can save one reading per slot per day. On a [full day](docs/screenshots/Full-day.png), Add reading lists four edit options. Confirm the selected entry before editing. Actual corrections show (edited) for the patient and authorized doctors. To delete, open the reading directly. Time is optional. As an extension to the assignment’s date rule, today’s measurement cannot be later than the current minute in the patient’s timezone. Earlier dates allow any valid time.

## Run the entire app with Docker

From the repository root, use Docker Engine with Compose v2, Bash and OpenSSL. You do not need a local Node.js installation. Start the stack with one command.

```sh
./scripts/start.sh
```

Open [Sweety on localhost](http://localhost:8080). Register a fictional account or explicitly provision the patient and doctor demos with `docker compose exec api node apps/api/dist/seed.js`. Reload the sign-in page after seeding. A second seed restores the demo relationships and renews temporary access.

The script creates a private `.env` with a random database password only when the file is absent. If you copied the example yourself, replace both password placeholders first. Keep the password alphanumeric. The first start builds the images, checks PostgreSQL and Redis, runs Prisma migrations and waits for the API, worker and Nginx. The migration container exits successfully. Five services remain running.

- Use `WEB_PORT=8081 ./scripts/start.sh` if 8080 is occupied. Open localhost on that port.
- Run `docker compose ps -a` and `docker compose logs --tail=60 migrate api worker web` to diagnose startup. If Docker reports permission denied, use an account authorized for that engine.
- Stop with `docker compose down`. PostgreSQL survives in a named volume. Keep the same password when restarting. Changing the file alone cannot rotate an initialized database password.
- Use `docker compose port postgres 5432` or `docker compose port redis 6379` to see the temporary loopback ports chosen by the script. Direct Compose commands use POSTGRES_HOST_PORT and REDIS_HOST_PORT instead, defaulting to 55432 and 56379. Stop the full stack before switching to host development with the same Compose project.
- The stack uses local demo mode. The API mailbox is inside the container at `/home/node/.sweety/mail/`. Use `docker compose exec api sh` to access it privately. Avoid sharing reset links in logs or screenshots. Live email settings are intentionally excluded from Compose.

## Local setup for development

Use Node 22.13+ on the 22.x line, pnpm 9.15.9, Docker Engine with Compose v2 and Bash. No cloud account is required. Run from this repository root. Check that `pnpm -w exec pwd` prints this project's directory, especially when working inside another workspace.

```sh
git clone https://github.com/sanjvj/sweety.git
cd sweety
pnpm install --frozen-lockfile
pnpm db:generate
cp -n .env.example .env
chmod 600 .env
```

For a new installation replace both password placeholders in your own .env with the same local alphanumeric password. `POSTGRES_PASSWORD` initializes the container on its first start. `DATABASE_URL` connects Prisma to database sweety at 127.0.0.1 port 55432. `PORT` defaults to 3000. Keep .env private. Do not load an untrusted shell file.

```sh
set -a
source .env
set +a
docker compose up -d --wait postgres redis
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Use an account authorized to run Docker. The web app is at [localhost:5173](http://localhost:5173/). The [liveness endpoint](http://localhost:3000/health) returns JSON. [Session lookup via Vite](http://localhost:5173/auth/me) returns JSON null while signed out. HTML at that URL indicates a proxy problem. Check that the API is running on port 3000 and restart Vite. Changing PORT alone does not change the proxy.

To run processes separately, load the environment in each terminal, run `pnpm build:shared` once, then `pnpm --filter @sweety/api dev` and `pnpm --filter @sweety/web dev` in separate terminals. Restart after changes to API TypeScript or shared packages. Stop with Ctrl+C. `docker compose down` retains the database volume. The development command starts only PostgreSQL and Redis. Changing the password variable later will not rotate an initialized database password.

## Test a regular doctor account

Five fictional doctor profiles are provisioned on [production](https://sweety-bmer.onrender.com). They use the standard **Sign in** form and persist across the nightly demo refresh. Public registration creates patients only. The project owner holds the private login details. For a walkthrough without credentials, use **Doctor demo**.

| Profile | Doctor | Suggested check |
|---|---|---|
| 1 | Dr Aditi Rao | Ongoing care and primary doctor assignment |
| 2 | Dr Vikram Nair | 24-hour consultation |
| 3 | Dr Meera Iyer | Pending request and patient decline |
| 4 | Dr Rohan Shah | Change of primary doctor |
| 5 | Dr Kavya Menon | Isolation and revocation |

All five have the same doctor permissions. These scenarios are suggestions. No patients are assigned at provisioning. Follow the [two-browser walkthrough](docs/TESTING.md#regular-doctor-walkthrough) with a registered test patient and fictional readings.

## Try the demo

[Patient summary](docs/screenshots/PatientDemo.png) · [Doctor preview](docs/screenshots/DoctorDemo.png)

**Hosted review.** Open [Sweety](https://sweety-bmer.onrender.com) and select **Patient demo** for Asha Kumar or **Doctor demo** for Dr Ananya Sen. These accounts are shared. Other visitors can see changes, including notes. Use fictional details only. The doctor starts with access to Asha and Ravi. The hosted service restores 90 days of examples, sample relationships, reminders and notifications after midnight in India or when it next wakes up.

**Local review.** Run `pnpm db:seed` after migrations in the local review database. It creates three fictional patients and two doctors and fills empty slots across 90 days. Rerunning renews temporary access. Local demos have no scheduled reset. The manual seed command is disabled in production.

Choose **Patient demo** on the sign-in page. Compare Summary, History and Reports. In **Me → Demo settings**, clearing data removes only untouched samples for Asha. Manual entries and edits remain. Loading data fills missing slots. Everyone using this review database shares the same demo accounts, so enter fictional information only.

Open [Care](docs/screenshots/Care.png) for the patient ID, pending requests and connected doctors. Use **Doctor demo** in a separate browser profile to search assigned patients and view daily notes and monthly trends. To try a fresh request for Asha, first revoke Dr Ananya Sen in Care. Enter Asha’s ID in the doctor portal, choose ongoing or 24-hour access and send. Approve on the patient side, then refresh the doctor list. Demo doctors can request access only to demo patients.

In History, select a [page number](docs/screenshots/Pagination.png) or type a number into Go to page and press Enter. Applying or clearing filters returns to page one.

### Notifications

In **Summary**, compare the latest value with the previous reading from the same slot within seven days. The [CDC guidance](https://www.cdc.gov/diabetes/treatment/index.html) card is general education. In **Care**, choose **Request review** beside the primary doctor. In a separate browser session, open **Doctor demo → View reports → Mark reviewed**. The patient gets an inbox update. This workflow carries no guarantee of a response.

Open the [bell](docs/screenshots/Notifications.png) in either account. Select a request to review it in Care. Approval requires a separate action. Mark one or all visible notifications as read. Changes appear on opening the inbox, returning to the tab or within the next 15-second refresh. Re-running the demo seed resets notifications for the seeded pairs.

### Daily reminders

Start the worker in a second terminal from the project root with `pnpm worker`. It reads the same database configuration from .env. Redis listens on loopback at `REDIS_PORT` (default 56379). Use a separate Redis instance for each environment.

Open **Me → [Daily reminder](docs/screenshots/Reminders.png)**. Reminders start disabled and default to 8 PM in the account timezone. Turn them on and pick a time. To demonstrate delivery, use a day with fewer than four entries and set the time to a minute ago. Wait for the next scan, then open the bell. Select **Daily check-in** to view that date.

Delivery is in-app only. The worker checks at startup and approximately once a minute. If downtime delays a reminder, it can catch up during the same local day. PostgreSQL prevents duplicate delivery even when the time changes. Turning reminders off preserves existing notifications.

### Analytics and PDF export

Summary opens with the [selected day](docs/screenshots/Day-trend.png). Switch to [7 days](docs/screenshots/Week-trend.png) to compare the four measurements across the week. Each group runs from fasting through after breakfast, lunch and dinner. Spacing represents slots, not elapsed hours. Missing measurements leave gaps. Select a point to inspect its exact value, or open **View trend values** for the table.

In Reports, select Month to date or Previous month to see the [recording calendar](docs/screenshots/Analytics.png). Each shade represents a count from zero to four. Select a day to open its readings. The consistency ring counts completed days from the earlier of registration or the first recorded date. Backdating or deleting the earliest reading can change that denominator. Today appears separately.

The [average comparison card](docs/screenshots/Comparison.png) shows the report dates and average first, then the comparison dates and their own average. Average changes compare the preceding day, the same elapsed dates of the prior month capped at its last date, or the full month before the reported month. The percentage uses unrounded averages.

Choose **Print / Save as PDF** and select Save as PDF in the browser. The A4 report includes the patient name, dates, statistics, reading history and a chart. Daily charts show values by slot. Longer periods print every recorded value in slot order regardless of the on-screen filter. Notes are excluded by default and the choice resets when you switch reports. Select **Include notes** before printing to share them. [View a sample monthly PDF with fictional data](docs/screenshots/Monthly-report.pdf). The browser generates the document locally.

### Report caching

The API uses the same local Redis service as the reminder worker. It caches the three report periods for five minutes, including the readings and notes used in a report. A successful change advances the patient’s revision in PostgreSQL, so the next request immediately uses a new key. Old keys expire automatically. The API still checks the session and doctor access on each request. If Redis is offline the API computes reports from PostgreSQL. Reminders resume once Redis recovers.

## Verification and collaboration

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Local tests skip database cases by default. Use the [disposable database procedure](docs/TESTING.md) for full coverage. CI runs on pull requests and main. After the checks pass, owner pull requests from this repository targeting main deploy to [development](https://sweety-sanjay-dev.onrender.com). Pushes to main deploy to production. The workflow verifies the published commit and web assets.

Read [AGENTS.md](AGENTS.md). Branch from current main using a short descriptive name. Use conventional commits and a focused pull request. Include requirement IDs, decisions, migration impact, verification and real browser evidence for UI changes. Update the relevant document when a behavior changes. Keep credentials, isolated test rows and personal interview notes outside the public repository.

### Password recovery · V2

In V1, **Forgot password?** displays an availability notice without requesting an email or sending a reset link. Use a unique password and save it when registering. The backend and [Resend setup instructions](docs/DEPLOYMENT.md#password-reset-delivery-with-resend) are retained for V2. Existing valid reset links can still be redeemed.

### Frontend verification and missing pages

Run `pnpm exec vitest run apps/web/tests` after `pnpm build:shared` for the React form, application state and report tests. See [browser checks](docs/TESTING.md) for manual verification.

The web app uses one document at `/`. Navigation between journal tabs happens within it. Unknown document paths return a [custom 404 page](docs/screenshots/Not-found.png) in development and preview. Configure the static host to serve `dist/404.html` with HTTP 404 for missing pages, keeping API routes separate. A catch-all rewrite to the home page would return HTTP 200.

### Same-origin hosting build

After `pnpm db:generate`, `pnpm build` and `pnpm db:migrate`, set `SERVE_WEB=1` to serve React through Express. Set `NODE_ENV=production`, `APP_ORIGIN` to the HTTPS app origin and `RELEASE_SHA` to the checked-out commit. Start with `node apps/api/dist/index.js`. Use the same isolated database and Redis settings for the separate worker. See the [release checks](docs/TESTING.md#same-origin-release-candidate). These settings are optional for local Docker and Vite development.

## Notes

- **Assumptions.** A day follows the patient’s saved timezone. Measurement time is optional. When supplied, it must be in the past or the current minute. Each of the four slots accepts one reading. A full day offers edits and the history view supports deletion.
- **Reports.** Each recorded value carries equal weight. Missing slots contribute nothing to the average. For 15 October, month-to-date includes 1–15 October and previous month includes 1–30 September. The comparison card labels the earlier baseline separately.
- **Hosting limits.** Development and production have separate Neon projects. The free web service can sleep. Its local Redis cache and queued work can disappear after a restart. Reminders are best effort. Hosted password reset requires a configured email sender.
- **V2 recommendations.** Start with verified clinician invitations, an access audit trail and clinician-proposed targets. Add durable queue storage, a dedicated worker and automated browser coverage for patient approval and revocation. See the [product roadmap](docs/PRD.md) for the wider scope.
