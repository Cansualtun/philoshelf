#!/usr/bin/env bash
set -euo pipefail
set -a
# shellcheck disable=SC1091
source /etc/philoshelf/philoshelf.env
if [[ -f /etc/philoshelf/newsletter.env ]]; then source /etc/philoshelf/newsletter.env; fi
set +a
export DATA_DIR="${DATA_DIR:-/var/lib/philoshelf/data}"
exec /root/.nvm/versions/node/v24.11.1/bin/node /var/www/philoshelf/current/apps/api/server.mjs
