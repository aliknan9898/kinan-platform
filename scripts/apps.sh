#!/usr/bin/env bash
# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
# One command for the six Kinan phone apps (mobile = Shop, seller, ship, admin, warehouse, reels) and their shared packages.
#
#   scripts/apps.sh check [app…]   format check, analyze, tests, compliance (npm run apps:check)
#   scripts/apps.sh apk [app…]     installable debug-signed test APK (needs the Android SDK; not for stores)
#   scripts/apps.sh aab [app…]     release App Bundle; signed only when the app's android/key.properties exists
#   scripts/apps.sh ios [app…]     unsigned Release archive (needs macOS and Xcode)
#   scripts/apps.sh run <app>      run on the connected phone against the dev configuration
#
# No app named: all of them. JOBS (default 2) sets how many are checked at the same time. Nothing is ever uploaded.
set -uo pipefail
cd "$(dirname "$0")/.."
APPS=(mobile seller ship admin warehouse reels)
command -v flutter >/dev/null || { echo 'Flutter is not on the PATH (version: FLUTTER_VERSION in .github/workflows/mobile-ci.yml).' >&2; exit 2; }

check() ( # one package; prints a log only when something fails
  # Joined by &&, not `set -e`: bash ignores that inside the `if` below, and a failed step would count as passed.
  cd "$1" &&
    flutter pub get &&
    # shellcheck disable=SC2046
    dart format --line-length 140 --output=none --set-exit-if-changed $(find lib test -name '*.dart' ! -name '*_localizations*.dart' ! -name '*.g.dart' 2>/dev/null) &&
    flutter analyze &&
    { [ ! -d test ] || flutter test --no-pub; } || exit 1
  for f in tool/check_*compliance.py; do [ ! -f "$f" ] || python3 -I "$f" || exit 1; done
)

command=${1:-}; shift || true
targets=("$@")
for a in "${targets[@]}"; do
  [[ -f $a/pubspec.yaml ]] || { echo "Unknown app: $a (choose from: ${APPS[*]})" >&2; exit 2; }
done
case $command in
  check)
    [ ${#targets[@]} -gt 0 ] || targets=(packages/kinan_core packages/kinan_device packages/kinan_apple packages/kinan_account "${APPS[@]}")
    logs=$(mktemp -d); trap 'rm -rf "$logs"' EXIT
    export -f check
    printf '%s\n' "${targets[@]}" | LOGS=$logs xargs -P "${JOBS:-2}" -I{} bash -c '
      log="$LOGS/$(echo "{}" | tr / _)"
      if check "{}" >"$log" 2>&1; then echo "ok    {}  $(grep -aoE "[+][0-9]+( ~[0-9]+)?: All tests passed" "$log" | tail -1)"
      else echo "FAIL  {}"; tail -60 "$log"; exit 1; fi'
    ;;
  apk|aab|ios)
    [ ${#targets[@]} -gt 0 ] || targets=("${APPS[@]}")
    failed=0
    for a in "${targets[@]}"; do
      echo "== $a"
      case $command in
        apk) (cd "$a" && KINAN_VERIFY_BUILD=1 flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json) ;;
        aab) (cd "$a" && flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json) ;;
        ios) (cd "$a" && flutter build ipa --release --no-codesign --dart-define-from-file=config/prod.json) ;;
      esac || { echo "FAIL  $a"; failed=1; }
    done
    exit $failed
    ;;
  run)
    [ ${#targets[@]} -eq 1 ] || { echo 'Name one app.' >&2; exit 2; }
    cd "${targets[0]}" && exec flutter run --flavor dev --dart-define-from-file=config/dev.json
    ;;
  *) sed -n '3,12p' "$0"; exit 2 ;;
esac
