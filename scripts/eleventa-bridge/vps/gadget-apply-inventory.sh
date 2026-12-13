#!/bin/bash
# Recibe CSV por stdin, aplica inventario al API local (desde el propio VPS).
set -euo pipefail
INBOX_DIR=/var/gadget-sync
INBOX="$INBOX_DIR/inbox.csv"
mkdir -p "$INBOX_DIR"
cat > "$INBOX"
chmod 600 "$INBOX"

ENV_FILE=/opt/gadget-technology/.env
SECRET=$(grep -E '^CRON_SECRET=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '\r' | tr -d '"' | tr -d "'")
if [ -z "$SECRET" ]; then
  echo "CRON_SECRET missing" >&2
  exit 1
fi

# Desde el VPS el dominio publico responde (Caddy).
RESP=$(curl -fsS \
  -H "Authorization: Bearer ${SECRET}" \
  -H "Content-Type: text/csv; charset=utf-8" \
  --data-binary @"$INBOX" \
  https://gadgettechnology.com.co/api/cron/eleventa-sync)

echo "$RESP"
