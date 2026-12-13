#!/usr/bin/env bash
set -euo pipefail
cd /opt/gadget-technology

rm -f src/lib/seo.ts
cp /tmp/gt-fix/verify-product-images.mjs scripts/verify-product-images.mjs
cp /tmp/gt-fix/CatalogProvider.tsx src/components/catalog/CatalogProvider.tsx
cp /tmp/gt-fix/CatalogView.tsx src/components/catalog/CatalogView.tsx
cp /tmp/gt-fix/storefrontCategories.ts src/lib/catalog/storefrontCategories.ts
cp /tmp/gt-fix/snapshot.server.ts src/lib/catalog/snapshot.server.ts
cp /tmp/gt-fix/BestSellers.tsx src/components/home/BestSellers.tsx
mkdir -p scripts/verify
cp /tmp/gt-fix/storefront-parity.mjs scripts/verify/storefront-parity.mjs
cp /tmp/gt-fix/seed-catalog.mjs scripts/db/seed-catalog.mjs

echo "[fix] removed stale seo.ts; rebuilding"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build app

echo "[fix] migrate + seed categories"
set -a
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB)=' .env | sed 's/\r$//')
set +a
USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
PASS_RAW="${POSTGRES_PASSWORD:?missing}"
DB_URL="postgresql://${USER_NAME}:${PASS_RAW}@postgres:5432/${DB_NAME}?sslmode=disable"

docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  -e DATABASE_URL="$DB_URL" app node scripts/db/migrate.mjs
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  -e DATABASE_URL="$DB_URL" app node scripts/db/seed-catalog.mjs --categories-only
docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

for _ in $(seq 1 40); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    echo "[fix] healthy"
    break
  fi
  sleep 3
done

docker cp scripts/verify/storefront-parity.mjs gadget-technology-app-1:/tmp/storefront-parity.mjs
docker exec gadget-technology-app-1 node /tmp/storefront-parity.mjs

docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c "SELECT (SELECT count(*) FROM categories) AS categories, (SELECT count(*) FROM products) AS products;"
