#!/usr/bin/env bash
# Apply packshot URLs on production Postgres. NEVER runs seed-catalog.
# Does not write product_prices or inventory_levels.
set -euo pipefail
cd /opt/gadget-technology

set -a
# shellcheck disable=SC1090
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB)=' .env | sed 's/\r$//')
set +a

USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
PASS_RAW="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD missing}"
DB_URL="postgresql://${USER_NAME}:${PASS_RAW}@postgres:5432/${DB_NAME}?sslmode=disable"

echo "[apply-images] images-only (no seed, no prices, no stock)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  --entrypoint node \
  -v /opt/gadget-technology/scripts:/app/scripts:ro \
  -e DATABASE_URL="$DB_URL" \
  app scripts/db/apply-product-images-only.mjs

echo "[apply-images] restart app (drop catalog cache)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

echo "[apply-images] wait healthy"
for _ in $(seq 1 40); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    echo "[apply-images] app healthy"
    break
  fi
  sleep 3
done

echo "[apply-images] DONE"
