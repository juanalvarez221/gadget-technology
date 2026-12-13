#!/bin/bash
# Instala usuario+clave SSH solo para ingest de inventario (forced command).
set -euo pipefail

KEY_DIR=/var/gadget-sync
USER_NAME=gadget-sync
APPLY=/usr/local/bin/gadget-apply-inventory.sh

id -u "$USER_NAME" >/dev/null 2>&1 || useradd --system --home "$KEY_DIR" --shell /bin/bash "$USER_NAME"
mkdir -p "$KEY_DIR" "$KEY_DIR/.ssh"
chmod 700 "$KEY_DIR" "$KEY_DIR/.ssh"

install -m 755 /opt/gadget-technology/scripts/eleventa-bridge/vps/gadget-apply-inventory.sh "$APPLY"

if [ ! -f "$KEY_DIR/gadget-sync_id_ed25519" ]; then
  ssh-keygen -t ed25519 -f "$KEY_DIR/gadget-sync_id_ed25519" -N "" -C "gadget-eleventa-sync"
fi

PUB=$(cat "$KEY_DIR/gadget-sync_id_ed25519.pub")
# Forced command: only apply inventory from stdin. No shell.
echo "command=\"$APPLY\",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $PUB" > "$KEY_DIR/.ssh/authorized_keys"
chmod 600 "$KEY_DIR/.ssh/authorized_keys"
chown -R "$USER_NAME:$USER_NAME" "$KEY_DIR"

# Export private key for the store pack (operator copies to C:\GadgetSync\keys\)
cp -f "$KEY_DIR/gadget-sync_id_ed25519" /tmp/gadget-sync_id_ed25519
cp -f "$KEY_DIR/gadget-sync_id_ed25519.pub" /tmp/gadget-sync_id_ed25519.pub
chmod 600 /tmp/gadget-sync_id_ed25519

echo "SSH_SYNC_READY"
echo "Private key: /tmp/gadget-sync_id_ed25519"
