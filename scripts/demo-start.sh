#!/usr/bin/env bash
# One command: start Kinan locally as an isolated DEMO backend for the five apps, with the demo account seeded.
#   cp .env.demo.example .env.demo   # then put your demo email and password in .env.demo (git-ignored)
#   npm run demo
# The apps reach it at http://<this computer's LAN IP>:${PORT:-3000}/api (Android emulator: http://10.0.2.2:3000/api).
# Clean environment: no production keys, no database URL, no scheduled jobs, sample Ship rates, demo payments.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env.demo ] && set -a && . ./.env.demo && set +a
: "${DEMO_EMAIL:?set DEMO_EMAIL in .env.demo}"
: "${DEMO_PASSWORD:?set DEMO_PASSWORD in .env.demo}"
PORT=${PORT:-3000}
DATA=${DEMO_DATA_DIR:-$PWD/data-demo}
mkdir -p "$DATA"
run() { env -i PATH="$PATH" HOME="$HOME" NODE_ENV=development DATA_DIR="$DATA" RUN_JOBS=0 KINAN_SHIP_MODE=demo \
  PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-http://127.0.0.1:$PORT}" PORT="$PORT" DEMO_EMAIL="$DEMO_EMAIL" DEMO_PASSWORD="$DEMO_PASSWORD" "$@"; }
run node scripts/demo-seed.js
echo "[demo] Kinan demo backend on port $PORT (data: $DATA). Stop with Ctrl+C."
exec env -i PATH="$PATH" HOME="$HOME" NODE_ENV=development DATA_DIR="$DATA" RUN_JOBS=0 KINAN_SHIP_MODE=demo \
  PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-http://127.0.0.1:$PORT}" PORT="$PORT" node src/server.js
