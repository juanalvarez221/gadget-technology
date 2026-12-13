#!/usr/bin/env bash
# Additive production sync for INV 04 SEP new SKUs:
# extract tree, rebuild app (packshots in image), seed ONLY the 55 new products.
set -euo pipefail
cd /opt/gadget-technology

cp -a .env /tmp/gadget.env.bak
tar -xzf /tmp/gadget-deploy-sync.tgz
cp -a /tmp/gadget.env.bak .env
echo "[prod-add] extracted working tree"

set -a
# shellcheck disable=SC1090
source <(grep -E '^(POSTGRES_USER|POSTGRES_PASSWORD|POSTGRES_DB)=' .env | sed 's/\r$//')
set +a

USER_NAME="${POSTGRES_USER:-gadget}"
DB_NAME="${POSTGRES_DB:-gadget}"
PASS_RAW="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD missing}"
DB_URL="postgresql://${USER_NAME}:${PASS_RAW}@postgres:5432/${DB_NAME}?sslmode=disable"

echo "[prod-add] rebuild app"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build app

echo "[prod-add] migrate (additive)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  --entrypoint node \
  -v /opt/gadget-technology/scripts:/app/scripts:ro \
  -v /opt/gadget-technology/db:/app/db:ro \
  -e DATABASE_URL="$DB_URL" \
  app scripts/db/migrate.mjs

echo "[prod-add] seed ONLY slice (_added-sep55.json)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env run --rm --no-deps \
  --entrypoint node \
  -v /opt/gadget-technology/scripts:/app/scripts:ro \
  -e DATABASE_URL="$DB_URL" \
  app scripts/db/seed-products-slice.mjs scripts/db/_added-sep55.json

echo "[prod-add] restart app (drop catalog cache)"
docker compose -f deploy/vps/docker-compose.yml --env-file .env restart app

echo "[prod-add] reload caddy"
docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d caddy

echo "[prod-add] wait healthy"
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' gadget-technology-app-1 2>/dev/null || echo starting)
  if [ "$status" = "healthy" ]; then
    echo "[prod-add] app healthy"
    break
  fi
  sleep 5
done

docker compose -f deploy/vps/docker-compose.yml --env-file .env exec -T postgres \
  psql -U "$USER_NAME" -d "$DB_NAME" -c "
SELECT
  (SELECT count(*) FROM public.products WHERE status = 'active') AS active_products,
  (SELECT count(*) FROM public.products WHERE upper(trim(sku)) IN (
    '195133310550','199291349810','197498936291','5738084530247','842243034219',
    '97855046871','821844314500','6972448922906'
  )) AS sample_new_skus;
"

curl -fsS -o /dev/null -w "[prod-add] storefront %{http_code}\n" https://gadgettechnology.com.co/ || true
echo "[prod-add] DONE"
