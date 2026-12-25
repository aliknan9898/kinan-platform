# Native setup — owner checklist (iOS, Android, push, deep links)

The short list of keys and certificates (Apple Pay, APNs, Firebase, upload key, Stripe) is `READINESS_CHECKLIST.md`.

Everything in the repository is ready; the items below need accounts or secrets and are done by the owner.
Nothing here is committed: no keys, no `google-services.json`, no `key.properties`.

## 1. Apple Developer
1. App IDs `shop.kinan.app` (+ `.dev`, `.staging`): enable **Push Notifications**, **Associated Domains**,
   **Sign in with Apple**. Signing fails until these match `ios/Runner/Runner.entitlements`.
2. `aps-environment` is `development` in the repo; Xcode switches it to `production` when archiving for
   App Store distribution.
3. Create an **APNs auth key (.p8)** and upload it to Firebase (Project settings → Cloud Messaging → Apple app).
   The backend never holds the APNs key: iOS pushes go FCM → APNs.
4. Team ID (10 characters) → Render env `APPLE_TEAM_ID` (public value).
5. No CocoaPods step: every plugin is a Swift Package that Xcode resolves itself (minimum iOS 15.0 in the Xcode project, required by Firebase).

## 2. Firebase
1. Create the project; add the Android apps (`shop.kinan.app`, `.dev`, `.staging`) and the iOS apps.
2. Copy the **public** IDs into `config/<flavor>.json`: `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`,
   `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_ANDROID_APP_ID`, `FIREBASE_IOS_APP_ID`. Empty values = push off,
   the app still runs.
3. Create a service account with the *Firebase Cloud Messaging API Admin* role; store its JSON (raw or base64) as the
   Render **secret** `FCM_SERVICE_ACCOUNT_JSON`. Never in the app, never in chat.

## 3. Android signing / Play
1. Create the upload keystore locally; copy `android/key.properties.example` to `android/key.properties`
   (gitignored). `bundleProdRelease` fails without it.
2. Enable Play App Signing; copy the **app signing** certificate SHA-256 (Play Console → App integrity) — plus the
   upload key's if you sideload release builds — into Render env `ANDROID_CERT_SHA256` (comma separated).
3. Update Data Safety (photos/videos for returns, purchase history, user ID, contact info; no ads ID).

## 4. Deep links
- Render env: `APPLE_TEAM_ID`, `IOS_APP_BUNDLE_IDS` (default `shop.kinan.app`), `ANDROID_APP_PACKAGE`
  (default `shop.kinan.app`), `ANDROID_CERT_SHA256`. Until set, `/.well-known/*` answers 404 (no broken claims).
- Templates for review: `deploy/well-known/`. Verify after deploy:
  `curl -i https://kinan.shop/.well-known/assetlinks.json` and Google's Digital Asset Links tester; Apple's CDN
  caches the AASA file (up to ~24 h).
- Linked paths: `/p/*` product, `/s/*` shop, `/orders/*` (302 → `/#/orders/:id` on the web), `/shop`.

## 5. Push: FID migration
firebase_messaging 17 deprecates `getToken` / `onTokenRefresh` / `deleteToken` in favour of Firebase Installation
IDs (`register()` / `onRegistered`). The backend sends with FCM HTTP v1 `message.token`, which takes registration
tokens, so the app keeps the token API (`// ignore: deprecated_member_use`). Migrate both sides together when the
backend send path supports FIDs; until then do not remove the ignores.

## 6. Before release
- `PrivacyInfo.xcprivacy` declares **CrashData** (no crash SDK yet) and **DiskSpace E174.1** (not queried yet):
  implement or remove them, and keep App Store privacy labels identical.
- Feature screens replace the deep-link placeholder screens (`LinkTargetScreen`).
- Group / tracking / RMA notifications: the ERP emitters call `push.toUser(user, msg, {data: {kind: 'group' |
  'tracking' | 'rma', ...}})` with the keys in `src/services/system/fcm.js` `DATA_KEYS`.
