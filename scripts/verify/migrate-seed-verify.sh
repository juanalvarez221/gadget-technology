#!/usr/bin/env bash
set -euo pipefail
cd /opt/gadget-technology

set -a
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB|DATABASE_URL)=' .env | sed 's/\r$//')
set +a
USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"

docker exec gadget-technology-app-1 mkdir -p /tmp/gadget-ops/scripts/db /tmp/gadget-ops/db/migrations
docker cp scripts/db/. gadget-technology-app-1:/tmp/gadget-ops/scripts/db/
docker cp db/migrations/. gadget-technology-app-1:/tmp/gadget-ops/db/migrations/
docker exec gadget-technology-app-1 sh -c 'ln -sfn /app/node_modules /tmp/gadget-ops/node_modules'

echo "[migrate] running inside app container"
docker exec -w /tmp/gadget-ops -e DATABASE_URL="$DATABASE_URL" \
  gadget-technology-app-1 node scripts/db/migrate.mjs

echo "[migrate] seed categories only"
docker exec -w /tmp/gadget-ops -e DATABASE_URL="$DATABASE_URL" \
  gadget-technology-app-1 node scripts/db/seed-catalog.mjs --categories-only

docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

for _ in $(seq 1 40); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  echo "[migrate] health=$status"
  if [ "$status" = "healthy" ]; then
    break
  fi
  sleep 3
done

docker cp scripts/verify/storefront-parity.mjs gadget-technology-app-1:/tmp/storefront-parity.mjs
docker exec gadget-technology-app-1 node /tmp/storefront-parity.mjs

docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c "SELECT (SELECT count(*) FROM categories) AS categories, (SELECT count(*) FROM products) AS products;"
