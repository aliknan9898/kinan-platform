# Pre-coding readiness checklist (before the UI screens)

Everything below is created by the owner in the provider's console. **Nothing in this list is committed to git or
pasted into chat.** "Public" values may sit in `config/*.json`; "secret" values live only in Render or GitHub secrets.

| # | Item | Create it in | Put it in | Secret? |
|---|---|---|---|---|
| 1 | **Apple Merchant ID** `merchant.shop.kinan.app` (description: KINAN COMMERCE LTD) | Apple Developer → Identifiers → Merchant IDs | Already referenced in `ios/Runner/Runner.entitlements` and `PaymentSheetRequest.appleMerchantId`, so only create it with exactly this ID. | public |
| 2 | **Apple Pay Payment Processing Certificate** | Stripe Dashboard → Settings → Payment methods → Apple Pay → *Add new application*: download Stripe's CSR → upload it to Apple (Merchant ID → Create Certificate) → upload Apple's `.cer` back to Stripe | Stripe only | held by Stripe |
| 3 | **App ID capabilities** for `shop.kinan.app` (+ `.dev`, `.staging`): Push Notifications, Associated Domains, Sign in with Apple, **Apple Pay (merchant ID #1)** | Apple Developer → Identifiers | Signing fails until they match the entitlements | — |
| 4 | **APNs auth key (`.p8`)** + its Key ID + Team ID | Apple Developer → Keys (Apple Push Notifications service) | Firebase console → Project settings → Cloud Messaging → Apple app configuration. Not on Render, not in the repo. | **secret** |
| 5 | **Apple Team ID** (10 characters) | Apple Developer → Membership | Render env `APPLE_TEAM_ID` (Universal Links file) | public |
| 6 | **Firebase app values**: `apiKey`, `projectId`, `messagingSenderId`, Android `appId`, iOS `appId` | Firebase console → Project settings → Your apps | `config/<flavor>.json` → `FIREBASE_*` | public (client IDs) |
| 7 | `google-services.json` / `GoogleService-Info.plist` | — | **Not needed and not committed**: the app initialises Firebase from the values in #6 (`FirebasePushMessaging.initialize`), no Google Services Gradle plugin. `tool/check_native_config.py` fails if either file appears in the tree. | — |
| 8 | **FCM service account JSON** (role: Firebase Cloud Messaging API Admin) | Google Cloud → IAM → Service accounts → Keys | Render env `FCM_SERVICE_ACCOUNT_JSON` | **secret** |
| 9 | **Android upload keystore** `upload-keystore.jks` | Your computer: `keytool -genkeypair -v -keystore upload-keystore.jks -keyalg RSA -keysize 4096 -validity 10000 -alias upload` | Local: `android/key.properties` (gitignored, from `key.properties.example`). CI (optional): GitHub → Settings → Environments → `release` (with required reviewer = owner) → secrets `ANDROID_UPLOAD_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Keep two offline backups. | **secret** |
| 10 | **Play App Signing certificate SHA-256** | Play Console → App integrity (after the first upload) | Render env `ANDROID_CERT_SHA256` (App Links file) | public |
| 11 | **Stripe publishable key** (`pk_live_…`) | Stripe Dashboard → Developers → API keys | Render env `STRIPE_PUBLISHABLE_KEY` (already used by the website). The app reads it from `GET /api/config/public`, so it is **not** in `config/*.json` and a key rotation needs no app release. Never the secret key. | public |
| 12 | **Google Pay production access** | Google Pay & Wallet Console → Google Pay API → integrate with Android app → submit screenshots of the payment sheet | — (Stripe is the gateway; until approved, Google Pay works with test keys only) | — |
| 13 | **Return evidence bucket** (private, no public URL; lifecycle rule for retention, e.g. delete after 400 days: owner + accountant decision) | Cloudflare R2 | Render env `RMA_R2_BUCKET`; keys `RMA_R2_ACCESS_KEY_ID` / `RMA_R2_SECRET_ACCESS_KEY` (object read/write on that bucket only), or the existing `R2_ACCOUNT_ID` | **secret** keys |
| 14 | **App Store Connect API key** (Team Key, role Admin: cloud signing needs it), and the app entry `shop.kinan.app` (New App, SKU `kinan-shop`) | App Store Connect → Users and Access → Integrations; Apps → New App | GitHub → Settings → Environments → `release` (required reviewer = owner) → secrets `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY` (the whole `.p8` text) | **secret** |

## Decisions and switches (production changes, each needs the owner's approval)
- `DELIVERY_DAYS_UNIT=business` and the UK / EU day ranges in Admin → Shipping, if "7–12 business days" is the promise
  (today Europe defaults to `8–14`, counted as calendar days). The app shows whatever the backend sends.
- Merge `feat/integrated-erp-logistics` and set `ERP_ENABLED=1` for returns and consolidation groups in the app.
- Deploy the backend from this branch before shipping an app that calls `/api/v1/*` (merging to `main` deploys).
- App Store privacy labels / Play Data Safety: add **Payment info** (processed by Stripe, not stored by KINAN) and
  **Purchase history**; Stripe's SDK ships its own privacy manifest.
- iOS flavor schemes (`docs/FLAVORS.md`) on a Mac before TestFlight. CI archives the default scheme only.

## Verified in CI on every pull request (`.github/workflows/mobile-ci.yml`)
`flutter analyze` · `flutter test` · format · native config · store compliance (no wallet / credits / digital-goods
wording, Apple Pay / Google Pay wiring) · prod `.aab` release build with R8 + merged-manifest permission check ·
iOS Release archive without signing.

## Signed iPhone build for TestFlight (manual, owner's approval each time)
Needs #1, #3, #5 and #14. Actions → mobile-ci → Run workflow → `signed_ios` + `apple_team_id`. The job signs with Apple's
cloud certificate, checks the signed capabilities (`tool/check_signed_entitlements.py`), then uploads. The build is
marked for internal testers only: Apple does not accept it for external testing or the App Store. Push also needs #4 and #6.
