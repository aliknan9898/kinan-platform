# App link verification files (kinan.shop)

The backend serves both files itself (`src/services/system/appLinks.js`), built from **public** identifiers set as
Render environment variables (owner action, see `mobile/docs/NATIVE_SETUP.md`):

| File (served at) | Template | Variables |
|---|---|---|
| `https://kinan.shop/.well-known/apple-app-site-association` | `apple-app-site-association` | `APPLE_TEAM_ID`, optional `IOS_APP_BUNDLE_IDS` (default `shop.kinan.app`) |
| `https://kinan.shop/.well-known/assetlinks.json` | `assetlinks.json` | `ANDROID_CERT_SHA256` (Play App Signing key, plus the upload key for internal tests), optional `ANDROID_APP_PACKAGE` |

Until the variables are set, both URLs answer **404** (never a half-filled file that Apple / Google would cache).
The templates show the exact JSON with placeholders: `APPLE_TEAM_ID` (10 characters, Apple Developer → Membership)
and `PLAY_APP_SIGNING_SHA256` (Play Console → Setup → App signing, `AA:BB:…` form). `test/native-push-links.test.js`
checks that these templates and the server's output stay identical.

Rules both platforms enforce: HTTPS, status 200, `Content-Type: application/json`, **no redirect**, the AASA file has
no `.json` extension. Claimed paths (same list everywhere — AASA, Android intent filter, app allowlist):
`/p/*` product, `/s/*` shop, `/orders/*` order (the site redirects to `/#/orders/<id>` without the app), `/shop`.
