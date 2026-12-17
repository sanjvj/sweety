#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose version >/dev/null
docker info >/dev/null
if [[ ! -e .env ]]; then
  umask 077
  password=$(openssl rand -hex 24)
  ( set -C; sed "s/replace_with_local_password/$password/g" .env.example >.env )
fi
# The containerized clients use service DNS. Avoid taking local development ports.
export POSTGRES_HOST_PORT=${POSTGRES_HOST_PORT:-0}
export REDIS_HOST_PORT=${REDIS_HOST_PORT:-0}
docker compose up --build --detach --wait --wait-timeout 180
echo "Sweety is ready at http://$(docker compose port web 8080)"
