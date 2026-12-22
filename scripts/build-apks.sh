#!/usr/bin/env bash
# One command: build the five Kinan Android apps as installable test APKs into dist/android/.
#   bash scripts/build-apks.sh                          # against the demo backend on an emulator (http://10.0.2.2:3000)
#   bash scripts/build-apks.sh http://192.168.1.20:3000 # against `npm run demo` on this computer, from a phone on the same Wi-Fi
# They are the "dev" flavor: ids end in .dev, so they install next to the store versions, and each app keeps its own
# sign-in. Without key.properties they are signed with the debug key (test-signed): for testing, never for the stores.
set -euo pipefail
cd "$(dirname "$0")/.."
API=${1:-http://10.0.2.2:3000}
OUT=dist/android
mkdir -p "$OUT"
CFG=$(mktemp)
trap 'rm -f "$CFG"' EXIT
printf '{"FLAVOR":"dev","API_BASE_URL":"%s","API_PREFIX":"/api","ENABLE_HTTP_LOGS":false}\n' "$API" > "$CFG"
# app folder → file name
for pair in mobile:Shop seller:Seller warehouse:Warehouse ship:Ship admin:Admin; do
  dir=${pair%%:*}; name=${pair##*:}
  echo "[apk] KINAN $name ($dir/) → $API"
  # A flaky network (e.g. a rate-limited Maven mirror) gets RETRIES tries; downloaded files are kept between tries.
  for try in $(seq 1 "${RETRIES:-1}"); do
    (cd "$dir" && flutter pub get >/dev/null && flutter build apk --release --flavor dev --dart-define-from-file="$CFG") && break
    [ "$try" -lt "${RETRIES:-1}" ] || exit 1
    echo "[apk] retrying KINAN $name in 90 s"; sleep 90
  done
  cp "$dir/build/app/outputs/flutter-apk/app-dev-release.apk" "$OUT/KINAN-$name.apk"
done
ls -l "$OUT"
