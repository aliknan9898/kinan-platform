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
| Debug / release APK | ⛔ not built here | The Android SDK cannot be downloaded in this session: `dl.google.com` is blocked by the network policy (`CONNECT tunnel failed, response 403`). |
| AAB (unsigned) | ⛔ not built here; CI job exists | `mobile-ci.yml` job `android-bundle` (ubuntu) runs on pull requests or manual dispatch. On pushes it is skipped (only `analyze-test` runs, which passed on `29a07b3`). |
| AAB (signed) | ⛔ needs owner | Job `android-signed-bundle` needs the `release` environment secrets (upload key) and owner approval. |

## Missing for Play
- `google-services.json` / Firebase values (`FIREBASE_*` in `config/prod.json` are empty) → push will not register.
- `GOOGLE_SERVER_CLIENT_ID` empty → Google sign-in will not work in prod builds.
- Upload key + Play App Signing enrolment, store listing, Data Safety form, content rating, test on real devices.
