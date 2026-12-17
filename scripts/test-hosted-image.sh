#!/usr/bin/env bash
# Disposable CI-only database and network, separate from the Compose test.
set -euo pipefail
docker build --target hosted -t sweety-hosted-test .
password=$(openssl rand -hex 24)
echo "::add-mask::$password"
network=$(docker network create sweety-release)
cleanup() {
  docker rm -f sweety-release-app sweety-release-db >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null
}
trap cleanup EXIT
docker run -d --name sweety-release-db --network "$network" \
  -e POSTGRES_USER=sweety -e POSTGRES_PASSWORD="$password" postgres:16-alpine
export DATABASE_URL="postgresql://sweety:$password@sweety-release-db:5432/sweety"
export RENDER_GIT_COMMIT=$(git rev-parse HEAD)
export RENDER_EXTERNAL_URL=https://sweety-test.onrender.com
for attempt in {1..30}; do
  if docker exec sweety-release-db pg_isready -h 127.0.0.1 -U sweety; then break; fi
  sleep 1
done
docker run -d --name sweety-release-app --network "$network" --memory=512m \
  -p 127.0.0.1:31975:10000 -e DATABASE_URL -e RENDER_GIT_COMMIT -e RENDER_EXTERNAL_URL sweety-hosted-test
origin=http://127.0.0.1:31975
for attempt in {1..60}; do
  if curl -fs "$origin/health" >/dev/null; then break; fi
  sleep 1
done
node scripts/verify-release.mjs "$origin" "$RENDER_GIT_COMMIT"
APP_ORIGIN="$RENDER_EXTERNAL_URL" CHECK_HOSTED_DEMOS=1 node scripts/stack-smoke.mjs "$origin"
docker exec sweety-release-app redis-cli ping | grep -qx PONG
