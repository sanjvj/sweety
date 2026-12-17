# Hosting Sweety on Render and Neon

This is a synthetic-data demonstration. The repository contains deployment automation. Creating provider accounts alone does not connect them to GitHub or provision services.

## One-time setup

1. In the [Neon console](https://console.neon.tech), create two Free projects called sweety-dev and sweety-live, in a region close to your Render services. Choose **Connect** for each project, turn off pooling and copy the direct PostgreSQL URL privately. Retain the TLS options supplied by Neon. See [Neon connection instructions](https://neon.com/docs/connect/connect-from-any-app).
2. In the [Render dashboard](https://dashboard.render.com), choose **New → Web Service** twice. Connect the GitHub repository through the Git provider integration so each service can deploy a specific commit. Use unique names such as sweety-sanjay-dev and sweety-sanjay-live. For both, choose branch main, root directory blank, Docker runtime, Dockerfile path ./Dockerfile, Free instance, health check /health and Auto-Deploy Off. Do not override the start command. Choose a region near the databases. Never attach a paid worker or disk for this demo.
3. Add a secret environment variable DATABASE_URL to each service. Dev gets only the dev URL and live gets only the live URL. Never write either URL to the repository. Deploy both initially from the verified main commit. The final Docker stage starts migrations, private ephemeral Redis, the reminder worker and Express. Express serves React on the same HTTPS origin. The [Render-provided URL and Git commit](https://render.com/docs/environment-variables) become APP_ORIGIN and RELEASE_SHA automatically. Both environments disable seed shortcuts. Use fictional accounts for browser testing.
4. Open each service’s **Settings → Deploy → Deploy Hook**. In [GitHub environment settings](https://github.com/sanjvj/sweety/settings/environments), save each [hook URL](https://render.com/docs/deploy-hooks) as an environment secret named RENDER_DEPLOY_HOOK. Put the dev hook in development and the live hook in production. Keep production restricted to main. Keep these values out of chat, logs and PR descriptions. Use the exact secret name in both environments.
5. Once the hooks are in place, set [repository Actions variables](https://github.com/sanjvj/sweety/settings/variables/actions) RENDER_DEV_URL and RENDER_LIVE_URL to the respective public HTTPS origins, with no trailing slash. These are public URLs, not hooks. Leave either variable unset to skip the corresponding deployment. Never point both environments to the same service.
6. Verify each initial release with `node scripts/verify-release.mjs https://YOUR-SERVICE.onrender.com FULL_COMMIT_SHA`. Replace both arguments with the real values. Register a fictional user, reload, log out, then verify that the same account cannot sign in on the other environment. Confirm actual client IP handling at the provider before enabling TRUST_SINGLE_PROXY. Configure email separately as described in the README.

## Delivery behavior

The [workflow](../.github/workflows/ci.yml) checks the source revision with the test suite, local Compose stack and hosted Docker image. Owner-authored, same-repository PRs into main can update a shared development URL. Pushes to main can update live. Fork PRs run verification without deployment secrets. Every deployment checks the branch tip, sends the SHA through the hook’s ref parameter, then waits for /release to return that same revision before checking assets, headers and the signed-out session. The workflow never seeds a cloud database. Only one development revision is visible at a time. Inspect /release before testing a particular PR.

When checks fail, inspect GitHub Actions and Render events. A failed smoke test marks deployment failed and does not automatically undo database changes. Recover through a reviewed revert or forward fix. Keep migrations backward-compatible with the previous build and test backups before high-impact changes.

## Free-plan tradeoffs

[Render Free](https://render.com/docs/free) web services sleep after 15 idle minutes, share 750 free instance hours per workspace each month and can incur cold starts. Keep both services within the workspace limits and check [Neon usage](https://neon.com/docs/introduction/plans). Do not run keep-alive jobs. Neither service promises continuous reminder execution. Each service has its own local Redis and queue. Cache and pending jobs disappear on restart. Database records, consent and delivered notifications remain in Neon. The worker checks eligible reminders while the service is awake. This deployment assumes a single instance per environment. For a real workload, evaluate an always-on worker, shared durable Redis, monitored backups and external rate limiting.

### Refresh Neon credentials locally

Check the linked project with `neon status` before deploying. Both environments
use a branch called `production`, so verify the project ID as well. The ignored
`.neon` link selects one project at a time. The CLI writes to ignored
`.env.neon` to preserve the local Docker configuration in `.env`.
For separate copies use `neon env pull --project-id <id> --branch production --file .env.neon-dev`
or choose `.env.neon-prod` for live. Keep these files private.
The hosted entrypoint prefers the direct `DATABASE_URL_UNPOOLED` when present.
On Render set only `DATABASE_URL` to the matching direct connection string.

### Password reset delivery with Resend

1. On the [Resend free plan](https://resend.com/pricing), add a dedicated sending subdomain under [Domains](https://resend.com/domains). Publish the DNS records shown for that subdomain, including SPF and DKIM. Wait for [verification](https://resend.com/docs/dashboard/domains/introduction). Disable click tracking to preserve the reset link fragment.
2. Under [API Keys](https://resend.com/api-keys), create a sending-only key restricted to the verified domain. Use separate keys for development and production so each can be rotated independently.
3. In Render, open the development web service and choose Environment. Set `RESEND_API_KEY` privately and `RESET_FROM` to a bare sender address on the verified subdomain. Save and deploy. The hosted entrypoint reads the service origin from `RENDER_EXTERNAL_URL`. Remove any stale manual `APP_ORIGIN` override or set it to this service’s exact HTTPS origin.
4. Use a regular development account with a mailbox you control. Sign out, request a reset and check delivery in Resend and the inbox. The confirmation screen protects account privacy and cannot prove delivery. Confirm that the link opens the correct service, the new password works and the old link fails on reuse. Keep tokens and full links out of screenshots and logs.
5. Repeat with the live service and its own key. A 503 indicates missing or invalid configuration. If a request succeeds but no email arrives, check sender verification, key permissions, quota and provider delivery events. A provider receipt confirms acceptance only.

### Shared reviewer accounts

The hosted entrypoint defaults to `HOSTED_DEMOS=1`. Set it to `0` and restart to hide both shortcuts and reject existing demo sessions. For a disabled deployment also set `HOSTED_DEMOS=0` when invoking the verification script. A production API launched without the hosted entrypoint defaults to disabled.

The API checks at startup, on demo login and every five minutes. A unique date in DemoRefresh limits restoration to once per Asia/Kolkata day. While a service sleeps, the next startup catches up. An unsuccessful transaction leaves the date available for retry. Reset replaces readings, grant changes, reminder preferences and notifications for the five named demo identities. Active sessions keep their roles. Other visitors can see shared changes until reset. Never enter private data.
