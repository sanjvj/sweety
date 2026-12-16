# Sweety
A blood glucose journal for recording four daily readings and reviewing trends with an approved doctor.

## Status
Workspace foundation. The web preview lists the four slots. The API exposes a health endpoint. Persistence, authentication and worker execution are pending.

[Requirements](docs/PRD.md) · [Design](docs/DESIGN.md) · [Architecture](docs/HLD.md) · [Data and API](docs/LLD.md) · [Verification](docs/TESTING.md) · [Decisions](docs/DECISIONS.md)

This educational project is intended for synthetic data. It does not provide medical advice or emergency monitoring.

## Local setup
Use Node 22.13+ on the 22.x line and pnpm 9.15.9. From the repository root run:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:5173 and check http://localhost:3000/health. The API reads an optional PORT environment variable. Restart the development command after changing TypeScript in the API or shared package.

## Verification
Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. The current tests cover reading input rules. No cloud accounts are needed.
