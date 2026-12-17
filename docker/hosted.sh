#!/usr/bin/env bash
set -euo pipefail
# https://render.com/docs/environment-variables
export NODE_ENV=production SERVE_WEB=1
export HOSTED_DEMOS="${HOSTED_DEMOS:-1}"
export APP_ORIGIN="${APP_ORIGIN:-${RENDER_EXTERNAL_URL:?Missing public service URL}}"
export RELEASE_SHA="${RELEASE_SHA:-${RENDER_GIT_COMMIT:?Missing release SHA}}"
export PORT="${PORT:-10000}"
export REDIS_HOST=127.0.0.1 REDIS_PORT=6379
# Prefer the direct Neon URL for Prisma migrations and this long-running service.
# https://neon.com/docs/connect/connect-from-any-app
export DATABASE_URL="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
: "${DATABASE_URL:?Configure the Neon connection in the hosting dashboard}"
[[ "$APP_ORIGIN" =~ ^https://[a-zA-Z0-9.-]+$ && "$RELEASE_SHA" =~ ^[a-f0-9]{40}$ ]] || {
  echo 'Invalid release revision or HTTPS origin.' >&2
  exit 1
}
# The Free service has no separate pre-deploy step. Fail before accepting traffic.
pnpm db:migrate

pids=()
stop() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait || true
}
trap stop EXIT
trap 'exit 0' INT TERM

# PostgreSQL owns persistent state. Never expose Redis on the public interface.
redis-server --bind 127.0.0.1 --port "$REDIS_PORT" --dir /tmp --save '' \
  --appendonly no --maxmemory 32mb --maxmemory-policy noeviction &
pids+=("$!")
for attempt in {1..20}; do
  if redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping 2>/dev/null | grep -qx PONG; then break; fi
  kill -0 "${pids[0]}"
  sleep 1
done
redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping | grep -qx PONG
node apps/worker/dist/index.js &
pids+=("$!")
node apps/api/dist/index.js &
pids+=("$!")
# If a process exits, the service manager must restart the whole unit.
wait -n
exit 1
