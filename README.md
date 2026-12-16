# Sweety
A blood glucose journal for recording four daily readings and reviewing trends with an approved doctor.

## Status
Local patient registration, sign-in and sign-out are available. The signed-in screen shows account information. Readings and doctor workflows are pending.

[Requirements](docs/PRD.md) · [Design](docs/DESIGN.md) · [Architecture](docs/HLD.md) · [Data and API](docs/LLD.md) · [Verification](docs/TESTING.md) · [Decisions](docs/DECISIONS.md)

This educational project is intended for synthetic data. It does not provide medical advice or emergency monitoring.

## Local setup
Use Node 22.13+ on the 22.x line and pnpm 9.15.9. Complete database setup below before starting the app. From the repository root run:

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm dev
```

Open http://localhost:5173 and check http://localhost:3000/health. The API reads an optional PORT environment variable. Restart the development command after changing TypeScript in the API or shared package.

## Verification
Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. The current tests cover reading input rules. No cloud accounts are needed.

## Database setup
Install Docker with Compose v2. Copy .env.example to .env and replace both password placeholders with the same locally generated alphanumeric password. In Bash, from the root, load your own local configuration and apply migrations.

```sh
set -a
source .env
set +a
docker compose up -d --wait postgres
pnpm db:migrate
```

Run `docker compose down` to stop PostgreSQL while retaining data. CI generates a separate password and runs `SWEETY_DB_TEST=1 pnpm test` against a disposable database. Only enable that flag with a disposable DATABASE_URL because those tests insert test rows. Local test runs skip database cases by default.

Run the web and API processes from the same shell where you loaded .env. Vite forwards /auth to local port 3000. Use synthetic information while developing. Local authentication is not yet configured for public deployment.
