# Sweety

Sweety is a blood glucose journal for four daily slots. The V1 product lets patients maintain their history and choose which doctors can review it. This educational project is for synthetic information only. It does not provide medical advice or emergency monitoring.

**Current implementation · 17 Dec 2026.** Registration, login, session restoration and logout work against local PostgreSQL. Patients can add, edit and delete their readings, filter paginated history and review daily, month-to-date and previous-month reports. Doctor access, demo accounts, notifications and cloud releases remain planned.

**Running application** · [Desktop summary](docs/screenshots/Desktop.png) · [Mobile summary](docs/screenshots/Mobile.png) · [Add reading](docs/screenshots/Add.png) · [Monthly trend](docs/screenshots/Reports.png)

These screenshots use fictional data from a temporary database. The approved designs below are mockups. See [delivery status](docs/PRD.md#2-delivery-and-evidence) before demonstrating a feature.

## Start here

| Question | Read | What to take away |
|---|---|---|
| What are we building and for whom? | [PRD](docs/PRD.md) | Tasks, exact outcomes, permissions, acceptance and V1/V2 scope |
| What runs where? | [High-level design](docs/HLD.md) | Running and target architectures, request paths, operations, release and failure modes |
| What do I implement? | [Low-level design](docs/LLD.md) | ER diagram, SQL invariants, endpoints, access states and worked calculations |
| What should it look and feel like? | [Design system](docs/DESIGN.md) | Approved screens, typography, tokens, layout, interaction, accessibility and review rules |
| Why was this chosen? | [Decisions](docs/DECISIONS.md) | Tradeoffs, superseded ideas and unresolved questions |
| How do I prove it works? | [Testing](docs/TESTING.md) | Automated evidence, manual checks and release gates |

**First walkthrough.** Start the application below. Register with a fictional identity. Choose a slot in Summary and save a reading. Open the row in History to edit it. Select Reports and compare the daily count and average with your entries. Choose Me to see your patient ID and sign out. Trace the request from [React](apps/web/src/main.tsx) through the [Vite proxy](apps/web/vite.config.mjs), [Express](apps/api/src/auth.ts), [validation](packages/shared/src/auth.ts) and [database](packages/database/prisma/schema.prisma). Read the [HTTP test](apps/api/tests/auth.test.ts) before changing the contract.

## Local setup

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
docker compose up -d --wait postgres
pnpm db:migrate
pnpm dev
```

Use an account authorized to run Docker. The web app is at [localhost:5173](http://localhost:5173/). The [liveness endpoint](http://localhost:3000/health) returns JSON. [Session lookup via Vite](http://localhost:5173/auth/me) returns JSON null while signed out. HTML at that URL indicates a proxy problem. Check that the API is running on port 3000 and restart Vite. Changing PORT alone does not change the proxy.

To run processes separately, load the environment in each terminal, run `pnpm build:shared` once, then `pnpm --filter @sweety/api dev` and `pnpm --filter @sweety/web dev` in separate terminals. Restart after changes to API TypeScript or shared packages. Stop with Ctrl+C. `docker compose down` retains the database volume. The current Compose file starts only PostgreSQL. Changing the password variable later will not rotate an initialized database password.

## Verification and collaboration

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Local tests skip database cases by default. Use the [disposable database procedure](docs/TESTING.md) for full coverage. CI runs on pull requests and main. There is no automated hosting deployment yet.

Read [AGENTS.md](AGENTS.md). Branch from current main using a short descriptive name. Use conventional commits and a focused pull request. Include requirement IDs, decisions, migration impact, verification and real browser evidence for UI changes. Update the relevant document when a behavior changes. Keep credentials, isolated test rows and personal interview notes outside the public repository.
