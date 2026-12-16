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
