#!/usr/bin/env bash
# Respaldo propio de Gadget: Postgres (pg_dump -Fc verificado) + comprobantes
# de pago. No depende de scripts de otros proyectos del VPS.
#
# Uso (root):  bash /opt/gadget-technology/deploy/vps/backup-db.sh
# Cron:        deploy/vps/cron/gadget-ops (diario)
# Restaurar:   docker compose -f deploy/vps/docker-compose.yml --env-file .env \
#                exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < gadget-AAAAMMDD-HHMMSS.dump
set -Eeuo pipefail
umask 077

APP_DIR="${APP_DIR:-/opt/gadget-technology}"
ROOT="${BACKUP_ROOT:-/opt/gadget-backups}"
DEST="$ROOT/db"
KEEP_DAYS="${KEEP_DAYS:-14}"

log() { echo "$(date -u +%FT%TZ) $*"; }

mkdir -p "$DEST"
chmod 700 "$ROOT" "$DEST"
cd "$APP_DIR"
compose=(docker compose -f deploy/vps/docker-compose.yml --env-file .env)

ts="$(date -u +%Y%m%d-%H%M%S)"
partial="$DEST/.gadget-$ts.dump.partial"
trap 'rm -f "$partial" "$DEST/.proofs-$ts.tgz.partial"' EXIT

"${compose[@]}" exec -T postgres sh -c \
  'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --no-owner' > "$partial"

# Un dump que pg_restore no puede listar no cuenta como respaldo.
"${compose[@]}" exec -T postgres pg_restore --list < "$partial" > /dev/null
mv "$partial" "$DEST/gadget-$ts.dump"

# Comprobantes (evidencia de pagos). Si la app no corre, se omite sin fallar.
if "${compose[@]}" exec -T app tar czf - -C /app/storage/payment-proofs . \
  > "$DEST/.proofs-$ts.tgz.partial" 2>/dev/null; then
  mv "$DEST/.proofs-$ts.tgz.partial" "$DEST/proofs-$ts.tgz"
else
  log "aviso: no se pudieron respaldar los comprobantes (¿app detenida?)"
fi

find "$DEST" -maxdepth 1 -type f \( -name 'gadget-*.dump' -o -name 'proofs-*.tgz' \) \
  -mtime +"$KEEP_DAYS" -delete

count="$(find "$DEST" -maxdepth 1 -name 'gadget-*.dump' | wc -l)"
log "respaldo OK gadget-$ts.dump $(du -h "$DEST/gadget-$ts.dump" | cut -f1) ($count guardados, $KEEP_DAYS días)"
