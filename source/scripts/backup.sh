#!/usr/bin/env bash
set -euo pipefail
# Quiesces Incident Hub before copying SQLite database and WAL; downtime is deliberate.
mkdir -p backups
file="backups/incident-hub-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
docker compose stop incident-hub
trap 'docker compose start incident-hub' EXIT
docker compose run --rm --no-deps --entrypoint tar incident-hub -C /data/ops -czf - . > "$file"
tar -tzf "$file"
sha256sum "$file" > "$file.sha256"
echo "$file (test restore on isolated volume before claiming RPO/RTO)"
