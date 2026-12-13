#!/usr/bin/env bash
# Professional production update for Hostinger VPS.
# Expects: /tmp/gadget-deploy-sync.tgz already uploaded.
set -euo pipefail
cd /opt/gadget-technology

ts() { date -u +"%Y-%m-%dT%H:%M:%SZ"; }
log() { echo "[$(ts)] $*"; }

log "backup .env"
cp -a .env /tmp/gadget.env.bak

log "extract working tree"
tar -xzf /tmp/gadget-deploy-sync.tgz
cp -a /tmp/gadget.env.bak .env

# Stale module that shadows src/lib/seo/*
rm -f src/lib/seo.ts

set -a
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB|DATABASE_URL)=' .env | sed 's/\r$//')
set +a
USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
: "${DATABASE_URL:?DATABASE_URL missing in .env}"

log "rebuild app image"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build app

log "wait for app container"
for _ in $(seq 1 60); do
  if docker inspect gadget-technology-app-1 >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

log "migrate + seed catalog (real inventory)"
docker exec gadget-technology-app-1 mkdir -p /tmp/gadget-ops/scripts/db /tmp/gadget-ops/db/migrations
docker cp scripts/db/. gadget-technology-app-1:/tmp/gadget-ops/scripts/db/
docker cp db/migrations/. gadget-technology-app-1:/tmp/gadget-ops/db/migrations/
docker exec gadget-technology-app-1 sh -c 'ln -sfn /app/node_modules /tmp/gadget-ops/node_modules'

docker exec -w /tmp/gadget-ops -e DATABASE_URL="$DATABASE_URL" \
  gadget-technology-app-1 node scripts/db/migrate.mjs

docker exec -w /tmp/gadget-ops -e DATABASE_URL="$DATABASE_URL" \
  gadget-technology-app-1 node scripts/db/seed-catalog.mjs

log "restart app (drop in-memory catalog cache)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

log "wait healthy"
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    log "app healthy"
    break
  fi
  sleep 3
done

# Recreate caddy only if needed to pick new upstream; usually restart is enough
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d caddy >/dev/null

log "parity checks"
mkdir -p scripts/verify
docker cp scripts/verify/storefront-parity.mjs gadget-technology-app-1:/tmp/storefront-parity.mjs
docker exec gadget-technology-app-1 node /tmp/storefront-parity.mjs

log "db counts"
docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c \
  "SELECT (SELECT count(*) FROM categories) AS categories, (SELECT count(*) FROM products) AS products;"

log "stack status"
docker compose -f deploy/vps/docker-compose.yml --env-file .env ps

log "PRODUCTION UPDATE DONE"
