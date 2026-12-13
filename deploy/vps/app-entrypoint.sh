#!/bin/sh
# Runtime: ensure upload volumes are writable, then drop to nextjs.
# Extra args (docker compose run … node scripts/…) replace the default server.
set -e
UPLOADS="${PRODUCT_UPLOAD_DIR:-/app/public/products/uploads}"
PROOFS="${PAYMENT_PROOF_UPLOAD_DIR:-/app/storage/payment-proofs}"
mkdir -p "$UPLOADS" "$PROOFS"

run_as_nextjs() {
  if command -v setpriv >/dev/null 2>&1; then
    exec setpriv --reuid=1001 --regid=1001 --init-groups -- "$@"
  fi
  exec runuser -u nextjs -- "$@"
}

if [ "$#" -eq 0 ]; then
  set -- node server.js
fi

if [ "$(id -u)" = "0" ]; then
  chown -R nextjs:nodejs "$UPLOADS" "$PROOFS" || true
  # Comprobantes: datos bancarios de clientes, solo la app los lee.
  chmod 750 "$PROOFS" || true
  run_as_nextjs "$@"
fi
exec "$@"
