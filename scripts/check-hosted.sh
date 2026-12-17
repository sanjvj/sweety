#!/usr/bin/env bash
# Runs only against a disposable test database. Never point this at a live account store.
set -euo pipefail
export HOSTED_DEMOS=1 NODE_ENV=production SERVE_WEB=1 PORT=31975 APP_ORIGIN=http://127.0.0.1:31975
export RELEASE_SHA=$(git rev-parse HEAD)
node apps/api/dist/index.js &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
for attempt in {1..10}; do
  if curl -fs --max-time 2 "$APP_ORIGIN/health" >/dev/null; then break; fi
  kill -0 "$pid"
  sleep 1
done
kill -0 "$pid"
node scripts/verify-release.mjs "$APP_ORIGIN" "$RELEASE_SHA"
CHECK_HOSTED_DEMOS=1 node scripts/stack-smoke.mjs "$APP_ORIGIN"
