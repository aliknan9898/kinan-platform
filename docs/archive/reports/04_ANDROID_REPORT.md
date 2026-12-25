# 04 — Android report

## Configuration (checked by `mobile/tool/check_native_config.py`: passed)
- applicationId `shop.kinan.app` (dev `.dev`, staging `.staging`), namespace `shop.kinan.app` — unchanged.
- `compileSdk = max(flutter, 36)`, `targetSdk = 36`, `minSdk = max(flutter, 24)`.
- Manifest: `INTERNET` only; storage / media / camera / AD_ID removed with `tools:node="remove"`; firebase_messaging
  adds `POST_NOTIFICATIONS`, `WAKE_LOCK`, `ACCESS_NETWORK_STATE`. `allowBackup=false`, data-extraction rules.
- `android:enableOnBackInvokedCallback="true"` (predictive back). App links intent-filter for `kinan.shop` paths
  matching `LINK_PATHS`.
- Splash: `flutter_native_splash` resources incl. night variants. Default FCM notification channel in the manifest.
- Release: R8 / minify; signing from `key.properties` (not in the repository).

## Build status
| Artifact | Status | Evidence |
|---|---|---|
| Release APK for testing (debug-signed) | ✅ built in CI 2026-12-15 (owner request) | `mobile-ci` run 49435104312, job `test-apk` on `abe88c8`: `app-prod-release.apk` 77.4 MB, sha256 `703341ff9f451a7c5ee9a24358c1850ac932e2f014cb9c79aae2431ae3277a08`, merged-manifest check passed. Kept as private artifact `kinan-shop-test-apk` until 2026-12-22. Signed with the CI debug key: for side-loading tests only, Play refuses it. Not tested on a phone by Claude. |
| AAB (debug-signed, verify only) | ✅ built in CI 2026-12-15 (owner approval) | `mobile-ci` run 49431800029, job `android-bundle` on `77c96d3`: success. Not kept. |
| AAB (signed) | ⛔ needs owner | Job `android-signed-bundle` needs the `release` environment secrets (upload key) and owner approval. |

## Missing for Play
- `google-services.json` / Firebase values (`FIREBASE_*` in `config/prod.json` are empty) → push will not register.
- `GOOGLE_SERVER_CLIENT_ID` empty → Google sign-in will not work in prod builds.
- Upload key + Play App Signing enrolment, store listing, Data Safety form, content rating, test on real devices.
