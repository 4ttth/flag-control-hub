#!/usr/bin/env bash
# CTF Hub launcher for Linux/macOS. Usage: ./start.sh [--no-build]
set -euo pipefail
cd "$(dirname "$0")"

docker info >/dev/null 2>&1 || { echo "Docker is not running." >&2; exit 1; }

if [ ! -f .env ]; then
  pass=$(LC_ALL=C tr -dc 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789' </dev/urandom | head -c 14)
  secret=$(LC_ALL=C tr -dc 'a-z0-9' </dev/urandom | head -c 48)
  printf 'TEAM_PASSPHRASE=%s\nSESSION_SECRET=%s\nHUB_PORT=8080\nINSTALL_SECLISTS=true\n' "$pass" "$secret" > .env
  echo "Created .env"
fi
port=$(grep -E '^HUB_PORT=' .env | cut -d= -f2); port=${port:-8080}

if [ "${1:-}" = "--no-build" ]; then docker compose up -d; else docker compose up -d --build; fi

echo
echo "CTF Hub: http://localhost:$port"
for ip in $(hostname -I 2>/dev/null || ipconfig getifaddr en0 2>/dev/null || true); do
  case "$ip" in 127.*|169.254.*|172.1[6-9].*|172.2?.*|172.3[01].*|*:*) ;; *) echo "Teammates: http://$ip:$port" ;; esac
done
echo "Passphrase: $(grep -E '^TEAM_PASSPHRASE=' .env | cut -d= -f2-)"
