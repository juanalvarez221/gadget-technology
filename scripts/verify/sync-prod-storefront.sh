#!/usr/bin/env bash
set -euo pipefail
cd /opt/gadget-technology

cp -a .env /tmp/gadget.env.bak
tar -xzf /tmp/gadget-deploy-sync.tgz
cp -a /tmp/gadget.env.bak .env
echo "[sync] extracted working tree"

set -a
# shellcheck disable=SC1090
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB)=' .env | sed 's/\r$//')
set +a

USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
PASS_RAW="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD missing}"
DB_URL="postgresql://${USER_NAME}:${PASS_RAW}@postgres:5432/${DB_NAME}?sslmode=disable"

echo "[sync] rebuild app (new storefront code)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build app

echo "[sync] migrate"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  -e DATABASE_URL="$DB_URL" \
  app node scripts/db/migrate.mjs

echo "[sync] seed catalog (real inventory)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  -e DATABASE_URL="$DB_URL" \
  app node scripts/db/seed-catalog.mjs

echo "[sync] restart app to drop catalog snapshot cache"
docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

echo "[sync] wait healthy"
for _ in $(seq 1 40); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    echo "[sync] app healthy"
    break
  fi
  sleep 3
done

docker cp scripts/verify/storefront-parity.mjs gadget-technology-app-1:/tmp/storefront-parity.mjs
docker exec gadget-technology-app-1 node /tmp/storefront-parity.mjs

echo "[sync] counts"
docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c "SELECT (SELECT count(*) FROM categories) AS categories, (SELECT count(*) FROM products) AS products;"

echo "[sync] DONE"
