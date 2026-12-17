# Sweety

[![Build, tests and deployment](https://github.com/sanjvj/sweety/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sanjvj/sweety/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/sanjvj/sweety)](https://github.com/sanjvj/sweety/releases/latest)

A blood glucose journal for four readings a day. Patients can review trends, correct entries and choose which doctors can read their reports and notes.

**[Open Sweety](https://sweety-bmer.onrender.com)** · [Watch the captioned walkthrough](https://github.com/sanjvj/sweety/releases/download/v1.0.0/Sweety-v1.mp4) · [Run locally](#run-the-entire-app-with-docker) · [Tests](#verification) · [How I used AI](#how-i-used-ai)

## Try the demo

Choose **Patient demo** or **Doctor demo** on the sign-in screen. No password or installation is required. The free host may take a moment to wake up.

| Try this | What to look for |
|---|---|
| **Patient demo** | Open Reports to compare daily, month-to-date and previous-month results across 90 days of fictional history. |
| **Doctor demo** | Open Asha Kumar’s reports. Doctors have read-only access. Use a separate browser profile for the patient to try revocation and a fresh request. |
| **Create account** | Start with an empty journal. Enter 90 and 130 in different slots. The daily average is 110.0 mg/dL. Correct 90 to 100 and it becomes 115.0. |

**Use fictional data only.** Visitors share the demo accounts and can see each other’s changes. Hosted examples reset daily after midnight in India or when the service wakes. Sweety is an educational project and provides no clinical monitoring or medical advice.

[![Sweety patient summary with readings and trends](docs/screenshots/Desktop.png)](docs/screenshots/Desktop.png)

[Mobile](docs/screenshots/Mobile.png) · [Welcome tour](docs/screenshots/Journey.png) · [Add a reading](docs/screenshots/Add.png) · [Reports](docs/screenshots/Reports.png) · [Doctor portal](docs/screenshots/DoctorDemo.png) · [Sample PDF](docs/screenshots/Monthly-report.pdf)

## Run the entire app with Docker

Install Docker with Compose v2, Bash and OpenSSL. Use a Linux shell, macOS terminal or WSL with Docker integration.

```bash
git clone https://github.com/sanjvj/sweety.git
cd sweety
./scripts/start.sh
docker compose exec api node apps/api/dist/seed.js
```

Open [localhost:8080](http://localhost:8080). The script creates a private `.env` with a random local database password when absent, builds the images and applies migrations. The final command seeds three fictional patients, two doctors and their relationships. Skip it for an empty database. Stop with `docker compose down` to retain the data volume.

## Assignment coverage

| Requirement | Implementation | Evidence |
|---|---|---|
| Signup, bcrypt login and ownership | [Authentication](apps/api/src/auth.ts) | [Session tests](apps/api/tests/auth.test.ts) |
| Add, view, edit and delete readings | [Journal API](apps/api/src/journal.ts) | [Ownership and concurrency](apps/api/tests/journal.test.ts) |
| Required integer, 40–600 mg/dL, valid dates, one per slot, four per day | [Shared validation](packages/shared/src/reading.ts) and [database rules](packages/database/prisma/migrations) | [Boundary tests](packages/shared/tests/reading.test.ts) |
| Three reports with counts, extrema, one-decimal mean, daily slots and empty states | [Report calculations](packages/shared/src/journal.ts) | [Calendar and report tests](packages/shared/tests/journal.test.ts) |

**All seven bonuses**

| Feature | Where to check |
|---|---|
| Pagination | [History](docs/screenshots/Pagination.png) supports direct page jumps. The API accepts `GET /readings?page=1&limit=20`. |
| Monthly line chart | [SVG trend](apps/web/src/journal/Trend.tsx) preserves individual slots and gaps. |
| Docker | [Compose stack](docker-compose.yml) starts PostgreSQL, Redis, Express, the worker and web server. |
| React Testing Library | [Editor tests](apps/web/tests/editor.test.tsx) cover validation, retries and full days. |
| Redis | [Cache tests](apps/api/tests/report-cache.test.ts) check reuse and invalidation. |
| BullMQ | [Worker tests](apps/worker/tests/reminders.test.ts) check incomplete days and duplicate delivery. Enable reminders under Me. |
| Doctor role | [Consent tests](apps/api/tests/demo.test.ts) exercise approval, expiry and revocation. [Two-browser guide](docs/TESTING.md#regular-doctor-walkthrough) |

## Local setup for development

Use Node.js 22.13+ on the 22.x line, pnpm 9.15.9 and Docker Compose v2. In a fresh checkout, run `cp -n .env.example .env` and `chmod 600 .env`. Replace both password placeholders with the same random alphanumeric password. Use a separate checkout from the full Docker stack to avoid sharing ports.

```bash
pnpm install --frozen-lockfile
set -a
source .env
set +a
docker compose up -d --wait postgres redis
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies API requests to Express on port 3000. For reminders, run `pnpm worker` in a second terminal with the same environment. To run the API and client individually, run `pnpm build:shared` once, then `pnpm --filter @sweety/api dev` and `pnpm --filter @sweety/web dev` in separate terminals.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

The default test command skips database and Redis integration cases. Follow the [disposable database instructions](docs/TESTING.md#reproduce-the-checks) for the full suite. Never point it at a hosted database. The [CI workflow](.github/workflows/ci.yml) runs the suite and exercises both container configurations. Browser automation runs locally.

| Edge case | Expected result |
|---|---|
| [Concurrent inserts](apps/api/tests/journal.test.ts) for one slot | One succeeds, the other returns HTTP 409. |
| [January and leap years](packages/shared/tests/journal.test.ts) | January looks back to December. March 2024 looks back to 29 days in February. |
| [Future dates and times](apps/web/tests/editor.test.tsx) | Pickers prevent invalid choices. The API checks the patient's clock again. |
| [A cached report after an edit](apps/api/tests/journal.test.ts) | Subsequent reads use the new revision, including when a reading moves between dates. |

## Architecture and tradeoffs

```mermaid
flowchart LR
  Browser[React and TypeScript] -->|HTTPS and session cookie| API
  subgraph Render
    API[Express serving web assets and API] <-->|Report cache| Redis[(Redis)]
    Worker[BullMQ worker] <--> Redis
  end
  API -->|Prisma| DB[(Neon PostgreSQL)]
  Worker -->|Reminders| DB
```

- **Server sessions.** A hashed session token lets the server revoke access immediately. Each authenticated request needs a lookup.
- **Two validation layers.** Shared Zod schemas give prompt feedback. PostgreSQL constraints also protect concurrent writes. Changes to these rules need tests at both boundaries.
- **Report revisions.** A patient revision in the cache key avoids scanning Redis after edits. Older entries occupy memory until expiry.
- **One hosted container.** Same-origin cookies and one release keep hosting simple. The web app, API and worker share resources and restart together.
- **Explicit consent.** Knowing a patient ID allows a doctor to request access. Approval adds a step and gives patients control over ongoing and 24-hour grants.

## How I used AI

I used OpenAI Codex in the CLI for planning, interface exploration, implementation, tests, debugging and deployment. Codex generated substantial portions of the application and documentation. I made the product decisions, reviewed working screens, reported problems and configured the hosting accounts. [AGENTS.md](AGENTS.md) records the conventions I asked the assistant to follow.

Two decisions changed the implementation. I spotted that a daily average hid changes between meals, so I asked for individual readings on the trend chart. I also noticed that the previous-month comparison showed the earlier baseline where I expected the selected period. The revised [comparison card](docs/screenshots/Comparison.png) labels both periods separately.

I checked the behavior through hands-on review, automated tests and CI. Codex ran browser journeys against fictional data. A separate code review informed the setup instructions, error handling and documentation cleanup.

## Notes

- A day follows the timezone captured at signup. Measurement time is optional. A full day offers corrections. Missing entries do not count toward the mean.
- For 15 October, daily covers that date, month-to-date covers 1–15 October and previous month covers 1–30 September.
- Development and production use separate Neon projects. The free host can sleep and local Redis contents can disappear during restarts. Reminders are best effort.
- **V2 priorities** include email password recovery, profile email display and timezone editing, verified doctor invitations, an access audit trail, clinician-proposed targets and durable background processing. V1 shows a password recovery notice. Keep your test password.

## Documentation

[Product requirements](docs/PRD.md) · [Architecture](docs/HLD.md) · [API and data model](docs/LLD.md) · [Design](docs/DESIGN.md) · [Decisions](docs/DECISIONS.md) · [Security](docs/SECURITY.md) · [Testing](docs/TESTING.md) · [Deployment](docs/DEPLOYMENT.md) · [Changelog](CHANGELOG.md)
