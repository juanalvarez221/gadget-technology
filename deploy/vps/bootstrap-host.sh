#!/usr/bin/env bash
# Prepara un VPS Hostinger (Ubuntu 22.04/24.04) para Gadget Technology.
# Recomendado: KVM 2 (2 vCPU / 8 GB), ubicación Brazil.
# Instala Docker, Compose y el firewall (solo SSH + HTTP/HTTPS).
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
echo "Siguiente:"
echo "  1. git clone <repo> /opt/gadget-technology"
echo "  2. cd /opt/gadget-technology && npm run env:init && nano .env"
echo "     (pega OpenAI, POSTGRES_PASSWORD, etc. — un solo archivo .env)"
echo "  3. export SITE_ADDRESS=tu-dominio.com   # o SITE_ADDRESS en .env"
echo "  4. docker compose -f deploy/vps/docker-compose.yml --env-file .env up -d --build"
echo "  5. Desde tu PC: npm run verify:health -- --target=https://tu-dominio.com"
