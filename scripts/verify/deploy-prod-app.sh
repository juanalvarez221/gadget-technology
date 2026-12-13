#!/usr/bin/env bash
# Deploy app code to the VPS without reseeding catalog data.
set -euo pipefail
cd /opt/gadget-technology

cp -a .env /tmp/gadget.env.bak
tar -xzf /tmp/gadget-deploy-sync.tgz
cp -a /tmp/gadget.env.bak .env
echo "[deploy] extracted working tree"

set -a
# shellcheck disable=SC1090
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB)=' .env | sed 's/\r$//')
set +a

USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
PASS_RAW="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD missing}"
DB_URL="postgresql://${USER_NAME}:${PASS_RAW}@postgres:5432/${DB_NAME}?sslmode=disable"

echo "[deploy] rebuild app"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build app

echo "[deploy] migrate (additive)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  --entrypoint node \
  -v /opt/gadget-technology/scripts:/app/scripts:ro \
  -v /opt/gadget-technology/db:/app/db:ro \
  -e DATABASE_URL="$DB_URL" \
  app scripts/db/migrate.mjs

echo "[deploy] reload caddy (Caddyfile)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d caddy

echo "[deploy] wait healthy"
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    echo "[deploy] app healthy"
    break
  fi
  sleep 5
done

docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c "SELECT (SELECT count(*) FROM products WHERE status='active') AS active_products;"

curl -fsS -o /dev/null -w "[deploy] storefront %{http_code}\n" https://gadgettechnology.com.co/ || true
curl -fsS -o /dev/null -w "[deploy] inventory redirect %{http_code}\n" https://gadgettechnology.com.co/dashboard/inventory || true

echo "[deploy] DONE"
