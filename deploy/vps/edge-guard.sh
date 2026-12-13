#!/usr/bin/env bash
# Guardia del borde: el Caddy de Gadget sirve también a los sitios hermanos
# (/opt/edge/imports/*.caddy). Un import roto haría que Caddy no arranque y
# tumbaría Gadget; uno que declare el dominio de Gadget podría secuestrarlo.
# Este guardia pone esos imports en cuarentena y recupera Caddy.
#
# - Silencioso cuando todo está bien (solo registra acciones).
# - Valida con un contenedor efímero sin red: no toca el Caddy en servicio
#   salvo para recargarlo tras una cuarentena.
# - Nunca modifica imports sanos ni el estado de otros proyectos.
#
# Cron: deploy/vps/cron/gadget-ops (cada 2 min). Manual: bash edge-guard.sh
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/gadget-technology}"
IMPORTS="${EDGE_IMPORTS:-/opt/edge/imports}"
QUARANTINE="${EDGE_QUARANTINE:-/opt/edge/quarantine}"
CADDYFILE="$APP_DIR/deploy/vps/Caddyfile"
IMAGE="${CADDY_IMAGE:-caddy:2.9-alpine}"
GADGET_DOMAIN_RE='gadgettechnology\.com\.co'

log() { echo "$(date -u +%FT%TZ) edge-guard: $*"; }

exec 9>/run/gadget-edge-guard.lock
flock -n 9 || exit 0

[[ -d "$IMPORTS" && -f "$CADDYFILE" ]] || exit 0
site_address="$(grep -E '^SITE_ADDRESS=' "$APP_DIR/.env" | tail -1 | cut -d= -f2-)"

quarantine() {
  local file="$1" reason="$2"
  mkdir -p "$QUARANTINE"
  chmod 700 "$QUARANTINE"
  mv "$file" "$QUARANTINE/$(basename "$file").$(date -u +%Y%m%d%H%M%S)"
  log "CUARENTENA $(basename "$file"): $reason"
  CHANGED=1
}

# Valida el Caddyfile de Gadget con un directorio de imports dado.
validate_with() {
  docker run --rm --network none \
    -e SITE_ADDRESS="$site_address" \
    -v "$CADDYFILE:/etc/caddy/Caddyfile:ro" \
    -v "$1:/etc/caddy/imports:ro" \
    "$IMAGE" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile \
    > /dev/null 2>&1
}

CHANGED=0
shopt -s nullglob

# 1. Ningún sitio hermano puede declarar el dominio de Gadget.
for f in "$IMPORTS"/*.caddy; do
  if grep -vE '^[[:space:]]*#' "$f" | grep -qiE "$GADGET_DOMAIN_RE"; then
    quarantine "$f" "declara el dominio de Gadget"
  fi
done

caddy_running() {
  local id
  id="$(docker compose -f "$APP_DIR/deploy/vps/docker-compose.yml" \
    --env-file "$APP_DIR/.env" ps -q caddy 2>/dev/null || true)"
  [[ -n "$id" ]] && [[ "$(docker inspect -f '{{.State.Running}}' "$id" 2>/dev/null)" == "true" ]]
}

# Huella de la configuración: si no cambió desde la última validación buena y
# Caddy corre, no hay nada que hacer (costo ~0 cada 2 min).
STATE="/run/gadget-edge-guard.ok"
fingerprint() {
  { sha256sum "$CADDYFILE"; for f in "$IMPORTS"/*.caddy; do sha256sum "$f"; done; echo "$site_address"; } \
    | sha256sum | cut -d' ' -f1
}
if [[ "$CHANGED" == "0" && -f "$STATE" && "$(cat "$STATE")" == "$(fingerprint)" ]] && caddy_running; then
  exit 0
fi

# 2. La configuración completa debe validar; si no, aislar el import culpable.
if ! validate_with "$IMPORTS"; then
  empty="$(mktemp -d)"
  if ! validate_with "$empty"; then
    # Falla incluso sin imports: problema propio o de Docker, no de un vecino.
    rmdir "$empty"
    log "ERROR: el Caddyfile de Gadget no valida sin imports; no se toca nada"
    exit 1
  fi
  rmdir "$empty"

  # Se agregan de a uno: el primero que rompe la validación queda en cuarentena
  # (cubre archivos rotos y conflictos entre sitios).
  stage="$(mktemp -d)"
  trap 'rm -rf "$stage"' EXIT
  for f in "$IMPORTS"/*.caddy; do
    cp "$f" "$stage/"
    if ! validate_with "$stage"; then
      rm -f "$stage/$(basename "$f")"
      quarantine "$f" "no valida (rompería el arranque de Caddy)"
    fi
  done
fi

fingerprint > "$STATE"

# 3. Si hubo cuarentena o Caddy no está corriendo, recuperarlo.
caddy_id="$(docker compose -f "$APP_DIR/deploy/vps/docker-compose.yml" \
  --env-file "$APP_DIR/.env" ps -q caddy 2>/dev/null || true)"

if ! caddy_running; then
  log "Caddy no está corriendo; arrancando"
  (cd "$APP_DIR" && docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d caddy)
elif [[ "$CHANGED" == "1" ]]; then
  if docker exec "$caddy_id" caddy reload --config /etc/caddy/Caddyfile --force > /dev/null 2>&1; then
    log "Caddy recargado tras cuarentena"
  else
    log "recarga falló; reiniciando Caddy"
    docker restart "$caddy_id" > /dev/null
  fi
fi
