#!/usr/bin/env bash
# Despliegue de producción desde GitHub con respaldo previo, migraciones,
# verificación de salud y rollback automático.
#
# Uso (en el VPS, como root):
#   bash /opt/gadget-technology/deploy/vps/deploy.sh            # origin/main
#   bash /opt/gadget-technology/deploy/vps/deploy.sh <commit>   # versión puntual
#
# Rollback manual (código e imagen previos al último deploy):
#   cd /opt/gadget-technology && git reset --hard "$(cat .deploy/previous)" \
#     && docker tag gadget-technology:rollback gadget-technology:latest \
#     && docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d
#
# Las migraciones son solo hacia adelante: deben ser compatibles con la versión
# anterior de la app (agregar, no romper), así el rollback de código es seguro.
set -Eeuo pipefail

# Todo vive dentro de main(): bash lo lee completo antes de ejecutar, así el
# `git reset` que reemplaza este archivo no altera el deploy en curso.
main() {
  local APP_DIR="${APP_DIR:-/opt/gadget-technology}"
  local REF="${1:-origin/main}"
  local HEALTH_URL="${HEALTH_URL:-https://gadgettechnology.com.co/api/health/ready}"
  local compose=(docker compose -f deploy/vps/docker-compose.yml --env-file .env)

  log() { echo "[$(date -u +%FT%TZ)] $*"; }

  cd "$APP_DIR"
  exec 9>/run/gadget-deploy.lock
  flock -n 9 || { log "otro deploy en curso"; exit 1; }

  git fetch --prune --quiet origin
  local target previous
  target="$(git rev-parse --verify "$REF^{commit}")"
  previous="$(git rev-parse HEAD)"
  log "deploy $(git rev-parse --short "$previous") -> $(git rev-parse --short "$target")"

  local infra_changed=0 caddyfile_changed=0
  git diff --quiet "$previous" "$target" -- deploy/vps/docker-compose.yml deploy/vps/Caddyfile \
    || infra_changed=1
  git diff --quiet "$previous" "$target" -- deploy/vps/Caddyfile || caddyfile_changed=1

  wait_healthy() {
    local id status="unknown"
    id="$("${compose[@]}" ps -q "$1")"
    for _ in $(seq 1 60); do
      status="$(docker inspect -f '{{.State.Health.Status}}' "$id" 2>/dev/null || echo unknown)"
      [[ "$status" == "healthy" ]] && return 0
      sleep 3
    done
    log "$1 no quedó healthy ($status)"
    return 1
  }

  # Recrea lo que cambió, en orden y sin dejar el borde caído: Caddy sirve
  # también a los sitios hermanos, así que solo se toca cuando la app nueva ya
  # está sana (~1 s de corte). El Caddyfile se monta como archivo: si cambió,
  # Caddy debe recrearse para verlo, previa validación con los imports vecinos.
  # Llamada como `apply_stack || rollback`: ahí bash desactiva `set -e`, por
  # eso cada paso corta explícitamente con `|| return 1`.
  apply_stack() {
    if [[ "$infra_changed" == "1" ]]; then
      if [[ -f deploy/vps/edge-guard.sh ]]; then
        bash deploy/vps/edge-guard.sh || return 1
      fi
      "${compose[@]}" up -d --no-deps postgres || return 1
      wait_healthy postgres || return 1
    fi
    "${compose[@]}" up -d --no-deps app || return 1
    wait_healthy app || return 1
    if [[ "$caddyfile_changed" == "1" ]]; then
      "${compose[@]}" up -d --no-deps --force-recreate caddy || return 1
    elif [[ "$infra_changed" == "1" ]]; then
      "${compose[@]}" up -d --no-deps caddy || return 1
    fi
  }

  rollback() {
    log "ROLLBACK a $(git rev-parse --short "$previous")"
    git reset --hard --quiet "$previous"
    if docker image inspect gadget-technology:rollback > /dev/null 2>&1; then
      docker tag gadget-technology:rollback gadget-technology:latest
    fi
    apply_stack || true
    exit 1
  }

  # Se usa el script de respaldo de la versión destino: funciona también en
  # el primer deploy, cuando el árbol actual aún no lo tiene.
  log "1/6 respaldo de base y comprobantes"
  bash <(git show "$target:deploy/vps/backup-db.sh")

  log "2/6 imagen actual -> gadget-technology:rollback"
  if docker image inspect gadget-technology:latest > /dev/null 2>&1; then
    docker tag gadget-technology:latest gadget-technology:rollback
  fi
  mkdir -p .deploy && echo "$previous" > .deploy/previous

  # El código de producción es exactamente el de GitHub. Lo que solo vive en
  # el servidor (.env, QR bancario, imágenes subidas) no está versionado y se
  # conserva.
  log "3/6 código"
  git reset --hard --quiet "$target"
  install -m 0644 deploy/vps/cron/gadget-ops /etc/cron.d/gadget-ops

  log "4/6 build"
  "${compose[@]}" build app || rollback

  log "5/6 migraciones"
  "${compose[@]}" run --rm --no-deps \
    -v "$APP_DIR/scripts/db:/app/scripts/db:ro" \
    -v "$APP_DIR/db:/app/db:ro" \
    app node scripts/db/migrate.mjs || rollback

  log "6/6 arranque y salud"
  apply_stack || rollback

  local ready=""
  for _ in $(seq 1 10); do
    ready="$(curl -fsS --max-time 10 "$HEALTH_URL" 2>/dev/null || true)"
    [[ -n "$ready" ]] && break
    sleep 3
  done
  [[ -n "$ready" ]] || { log "health/ready no responde (503 o caído)"; rollback; }

  log "OK $(git log -1 --format='%h %s')"
  echo "$ready"
}

main "$@"
