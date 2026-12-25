# CLAUDE.md — KINAN Shop mobile app (Flutter)

> Proprietary (KINAN COMMERCE LTD, UK company 17613327). Applies to everything under `mobile/`. The repository-root
> `CLAUDE.md` still applies in full (branches, approvals, secrets, reporting); this file adds the mobile rules.
> Rules marked **MUST** are release blockers: a change that breaks one is not merged.

## 0. Governance
- Work on a feature branch (`feat/mobile-…`), never on `main`. Never merge, publish to TestFlight / App Store / Google
  Play, change store listings, or create store / signing credentials without the owner's explicit approval per action.
- Every task ends with the root `CLAUDE.md` report (files, SHAs, tests, risks, production impact, decisions) — in
  Arabic for the owner; code, comments and developer docs in English.
- Before a change: read the code it touches and its tests. Add tests with every change. `flutter analyze` must report
  no issues and `flutter test` must pass before a commit.

## 1. Architecture — Clean Architecture, feature-first
```
lib/
  main.dart                 entry point (reads the build's flavor config, then ProviderScope)
  app.dart                  root widget, theme, routing shell
  core/                     shared, feature-independent code only
    config/                 AppConfig + Flavor (compile-time defines, validated at start-up)
    network/                Dio factory, ApiClient, interceptors (idempotency, auth refresh, retry, safe logging)
    storage/                TokenStore (secure storage only)
    error/                  ApiException (the one error type of the data layer)
    di/                     Riverpod providers for core services
  features/
    auth/  catalog/  cart_checkout/  orders_tracking/  rma_returns/  account_compliance/
      data/         datasources (ApiClient calls), models (JSON), repositories (implementations)
      domain/       entities (pure Dart), repository interfaces, use cases
      presentation/ screens, widgets, providers (Riverpod notifiers)
```
- Dependencies point inwards: `presentation → domain ← data`. `domain` imports no Flutter, Dio or JSON code.
- Features never import each other's `data/` or `presentation/`. Another feature is reached only through its
  `domain/` or its `<feature>_module.dart` (public providers). Shared state moves to `core/` (e.g. `core/session`
  holds `AuthState`, used by every feature). Cross-feature wiring lives in `lib/composition.dart`.
- Screens hold no business logic and never call `ApiClient` / Dio directly: screen → notifier → use case →
  repository → data source.
- JSON models map the backend's snake_case exactly (see `docs/API.md` in the repository root); entities are the app's
  own types. Money is never a `double` in domain code: use integer minor units + ISO currency.

## 2. State management & networking
- **Riverpod** (`flutter_riverpod`). No global singletons, no `setState` for data that comes from the API.
- **One Dio** from `core/network/api_client.dart` (`dioProvider` / `apiClientProvider`). Never `Dio()` or
  `http` elsewhere. Interceptor order is fixed: idempotency → auth → retry → safe log. The only other client is
  `createUploadDio()` (`uploadDioProvider`): bare, no interceptors, https pre-signed storage URLs only, so the
  session token never reaches a storage host.
- Repositories call the backend through `KinanApiClient` (`core/network/kinan_api_client.dart`): every path is in
  `KinanPaths`, answers are read with `JsonReader` (a wrong type → `ApiException` code `BAD_RESPONSE`). App-specific
  routes live under `/api/v1` (`src/routes/mobileV1.js`, `docs/API.md`) and use integer minor units.
- **Idempotency**: every POST / PUT / PATCH / DELETE gets an `Idempotency-Key` (UUID v4) once; all retries reuse it.
  A user-triggered repeat of the same action (e.g. checkout after an error) MUST pass the same key again.
- **Retries**: automatic only when the request cannot have reached the server, or for safe methods. A non-idempotent
  POST is retried after a timeout / 5xx ONLY with `RetryInterceptor.retrySafe` AND only for endpoints the backend
  de-duplicates by key (today: `POST /api/buyer/checkout`). Payment and account-deletion calls are never auto-repeated
  otherwise.
- **Auth**: Bearer token from `TokenStore`. 401 → one shared refresh (when a refresh token exists) → retry once;
  refresh rejected / no refresh token → clear the session, emit `SessionEvents.expired`, fall back to guest mode.
  A refresh that fails for an unknown reason (offline) never signs the customer out.
- Errors: the data layer throws `ApiException` only; UI shows `message` (backend text, already customer-facing) or a
  localized fallback per `ApiErrorKind`. Never show stack traces, URLs or `error_id`-less 5xx details.

## 3. Security (MUST)
- **No server secrets in the app — ever.** Not in code, define files (`config/*.json`), assets, native config, CI
  logs or commits: `STRIPE_SECRET_KEY` / `sk_…` / `rk_…`, `STRIPE_WEBHOOK_SECRET`, `SFC_*` / `FOURPX_*` tokens,
  WorldFirst / Wise credentials, `WAREHOUSE_WEBHOOK_SECRET`, `DATABASE_URL` or any DB credential, admin passwords,
  supplier API keys. The app only ever holds public values (API URL, Stripe **publishable** key, OAuth client IDs).
  Everything money-, supplier- or carrier-related happens on the backend.
- User tokens live ONLY in `SecureTokenStore` (`flutter_secure_storage`: iOS Keychain `first_unlock_this_device`,
  Android Keystore). Never SharedPreferences, files, logs, analytics, crash reports or URLs.
- Android backups exclude app data (`allowBackup=false`, `data_extraction_rules.xml`).
- HTTPS only. Cleartext exists only in the `dev` flavor, only to `10.0.2.2` / `localhost`. `AppConfig` refuses a prod
  build that points anywhere but `https://kinan.shop`.
- Sign-out and account deletion wipe EVERY local trace through `localDataErasersProvider` (tokens, profile cache,
  cart, push token, Google SDK account). A feature that stores anything on the phone MUST add its eraser in
  `lib/composition.dart` and a test.
- Logging: `SafeLogInterceptor` (dev / staging) prints method, path, status, time — never bodies, query strings,
  headers or personal data. No `print` (`avoid_print`).
- Payment card data never touches app code: Stripe's SDK (PaymentSheet / Apple Pay / Google Pay) collects it.
- Untrusted content (product HTML, seller text) is rendered as text or sanitized — never in an unrestricted WebView.
- Deep links / universal links are validated against an allowlist of paths before navigation (`core/deep_link/deep_link_parser.dart`: https, `kinan.shop` only, strict id / `GRP-` / `RMA-` / tracking formats). Push `data` goes through the same parser. The allowlist, the Android intent-filter, `LINK_PATHS` in `src/services/system/appLinks.js` and `deploy/well-known/` change together. Signed-in-only targets wait for sign-in.

## 4. Apple App Store (MUST)
| Rule | Guideline | How the app complies |
|---|---|---|
| Guest browsing | 5.1.1(v) | Catalogue, search and product pages work signed out. Sign-in is asked only at checkout, orders, returns, account. |
| Sign in with Apple | 4.8 | Offered on iOS wherever Google Sign-In (or any third-party login) is offered, same prominence. Backend: `POST /api/auth/apple`. |
| Account deletion | 5.1.1(v) | In-app flow (Account → Delete account): explain consequences, confirm, call `GET`/`POST /api/buyer/account/delete`, sign out locally. No "e-mail us" substitute. Sign in with Apple users: revoke the Apple token server-side. |
| Physical goods payments | 3.1.3(e) | Goods are paid with Stripe PaymentSheet (cards, Apple Pay merchant `merchant.shop.kinan.app`, Google Pay). NO In-App Purchase for physical goods. The app offers no stored value, store credit, points, top-ups, gift cards or subscriptions and calls no wallet / points endpoint (`tool/check_store_compliance.py`, CI). The account-deletion screen discloses a leftover refund balance (backend field `wallet_balance`) as "refund balance". Anything digital MUST use IAP — ask the owner first. |
| Privacy manifest | — | `ios/Runner/PrivacyInfo.xcprivacy`: no tracking; collected types (name, e-mail, phone, address, purchase history, user ID, photos for returns) for App Functionality. Update it, the App Store privacy labels and Play Data Safety together. Declare every required-reason API (e.g. `UserDefaults` → CA92.1) a plugin starts using. |
| No tracking without ATT | 5.1.2 | No ad SDKs / IDFA. Adding any analytics or attribution SDK needs owner approval and a privacy review. |
| Permissions | 5.1.1 | Ask at the moment of use with a specific `NS…UsageDescription`; photos for returns via the system picker (PHPicker), no full library access. |

## 5. Google Play (MUST)
- **targetSdk ≥ 36** (Play requires API 36 for new apps and updates since 31 Aug 2026). `android/app/build.gradle.kts`
  sets `targetSdk = 36` and `compileSdk = maxOf(flutter.compileSdkVersion, 36)`; raise both every year before Google's
  deadline. minSdk is 24 (Firebase). `tool/check_native_config.py` (run in CI) fails below 36.
- **Minimal permissions**: the app manifest declares `INTERNET` only and strips storage / media / camera / AD_ID with `tools:node="remove"`; firebase_messaging adds `POST_NOTIFICATIONS`, `WAKE_LOCK`, `ACCESS_NETWORK_STATE`. Never add location, contacts, phone, SMS, call log, broad storage or
  `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`. Return (RMA) photos and videos use the **Android Photo Picker**
  (`image_picker` / `ActivityResultContracts.PickVisualMedia`), which needs no permission. Every new permission needs
  owner approval and a Data Safety update.
- **Data Safety** form matches the privacy manifest above; data is encrypted in transit; account deletion is offered
  in-app and on the web (`https://kinan.shop` account page) — Play requires a web link too.
- Release builds: R8/minify, upload-key signing from `key.properties` (never committed), Play App Signing.

## 6. Environments (flavors)
| Flavor | App / bundle id | Define file | API |
|---|---|---|---|
| dev | `shop.kinan.app.dev` | `config/dev.json` | `http://10.0.2.2:3000/api` (local backend, emulator) |
| staging | `shop.kinan.app.staging` | `config/staging.json` | staging URL — **not set yet** (the build refuses to start) |
| prod | `shop.kinan.app` | `config/prod.json` | `https://kinan.shop/api` |

Run: `flutter run --flavor <f> --dart-define-from-file=config/<f>.json`. `AppConfig` refuses to start when FLAVOR,
the native flavor and the URL disagree. iOS flavor wiring: `docs/FLAVORS.md`.

## 7. Localization & accessibility
- English and Arabic from the first screen; RTL layouts use `EdgeInsetsDirectional` / `AlignmentDirectional`; no
  hard-coded strings in widgets (ARB files). Dynamic type, 48dp touch targets, semantics labels on icons.

## 8. Testing
- Unit tests for every use case, repository and interceptor; widget tests for each screen's states (loading,
  empty, error, guest vs signed-in); fake HTTP via a custom `HttpClientAdapter` — never real network or real
  accounts. No production data or credentials in tests or fixtures.
- Commands (from `mobile/`): `flutter analyze` · `flutter test` · `dart format --line-length 140 lib test`.
