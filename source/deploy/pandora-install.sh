#!/usr/bin/env bash
set -euo pipefail
# Run on a private separate amd64 Linux lab node. Review upstream file first.
mkdir -p deploy/pandora-upstream
cd deploy/pandora-upstream
curl -fSsL https://raw.githubusercontent.com/pandorafms/pandora-open/main/extra/docker/docker-compose.yml -o docker-compose.yml
echo 'Review downloaded compose, image versions, ports, volumes and credentials. Restrict console to private network.'
echo 'Then run: docker compose -f docker-compose.yml up -d'
