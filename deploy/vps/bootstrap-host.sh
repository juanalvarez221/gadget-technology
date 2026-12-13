#!/usr/bin/env bash
# Prepara un VPS Hostinger (Ubuntu 22.04/24.04) para Gadget Technology.
# Recomendado: KVM 4 (o KVM 2 mínimo), ubicación Brazil.
# Instala Docker, Compose y el firewall (solo SSH + HTTP/HTTPS).
#
# Tras el bootstrap: ver deploy/vps/GO_LIVE.md
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Ejecuta como root (sudo)."
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive

apt-get update -y
apt-get install -y ca-certificates curl git ufw

# Motor Docker + plugin Compose
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

systemctl enable --now docker

# Firewall del host: denegar todo lo entrante excepto SSH y web
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

echo "Docker listo: $(docker --version)"
echo "Compose: $(docker compose version 2>/dev/null || echo 'plugin ausente')"
echo ""
echo "Siguiente (detalle en deploy/vps/GO_LIVE.md):"
echo "  1. git clone <repo> /opt/gadget-technology"
echo "  2. cd /opt/gadget-technology && cp scripts/env.plantilla .env && nano .env"
echo "     INVENTORY_MODE=eleventa  CRON_SECRET=…  SITE_ADDRESS=dominio"
echo "  3. export SITE_ADDRESS=tu-dominio.com"
echo "  4. docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build"
echo "  5. Migrar DB + admin:grant"
echo "  6. PC tienda: copiar scripts/eleventa-bridge → C:\\GadgetSync\\"
echo "  7. npm run verify:health -- --target=https://tu-dominio.com"
