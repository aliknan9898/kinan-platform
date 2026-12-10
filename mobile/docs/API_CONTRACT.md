# Backend contract for the app (kinan-platform) — gaps to close

Checked against `src/server.js` / `src/auth.js` / `src/services/account.js` on `main` (Phases 1–2). Each change on the backend needs owner approval.

| Topic | Backend today | App today | Needed |
|---|---|---|---|
| API base | `https://kinan.shop/api/...` (no version) | `API_PREFIX=/api` | Optional `/api/v1` alias; then set `API_PREFIX=/api/v1` in `config/*.json` (no code change). |
| Session | One opaque bearer token per sign-in, 30 days (`SESSION_TTL`), no refresh endpoint | Refresh-ready interceptor; with no refresh token a 401 signs out to guest mode | `POST /api/auth/refresh {refresh_token}` → `{token, refresh_token}` with rotation + short-lived access tokens. |
| Idempotency | `Idempotency-Key` honoured on `POST /api/buyer/checkout` | Key on every POST/PUT/PATCH/DELETE; auto-retry of POST only when marked retry-safe | Honour the key on other money-relevant POSTs (wallet, RMA, account delete). |
| Sign in with Apple | `POST /api/auth/apple {identity_token, nonce (raw), name, authorization_code}`; Apple revoke runs on deletion (best effort) | Done: raw nonce to the backend, SHA-256 to Apple; entitlement in `ios/Runner/Runner.entitlements` | Enable the capability on the App IDs (owner, Apple Developer). |
| Google | `POST /api/auth/google/native {id_token}` (503 when not configured) | Done (google_sign_in 7) | Public client IDs in `config/*.json` (`GOOGLE_SERVER_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`) + iOS URL scheme (reversed iOS client ID) in `Info.plist`. |
| E-mail / password | `POST /api/auth/register` (no session in the answer) → `POST /api/auth/login` | Done (register, then log in) | — |
| One-time codes | **Phone SMS only**: `POST /api/auth/phone/start` / `verify` (countries in `PHONE_LOGIN_PREFIXES`) | Done | There is **no e-mail code login**. If wanted: `POST /api/auth/email/start` / `verify`. |
| Account deletion | `GET`/`POST /api/buyer/account/delete {confirm:'DELETE', password?, forfeit_wallet?}`; password-less accounts need a session < 15 min | Done; the path is one constant (`AccountDeletionRepositoryImpl.path`) | The brief named `DELETE /api/v1/account/me` — it does not exist. Optional alias; then change the constant. |
| Deleted accounts' orders | User record is replaced (`deleted+id@deleted.invalid`); **orders keep name / phone / address** until `redactDeletedOrders` runs, which is **off** until `ORDER_PII_RETENTION_DAYS` is set | Screen says records are kept as UK law requires (normally 6 years) — it does not claim anonymisation | Owner + accountant: set `ORDER_PII_RETENTION_DAYS` (e.g. 2190) so personal details on old orders are removed after the retention period. |
| Guest cart merge | `PUT /api/buyer/cart` replaces the whole cart (≤100 lines, qty 1..999) | Merge in the app: same item → larger quantity, guest lines first | Owner decision: max (current) vs sum of quantities. |
| Guest shipping quote | `POST /api/shipping/quote {items, country_code}` (public), `fee` in store-currency major units | Converted to minor units at the boundary | Currency in the answer would remove the dependency on `GET /api/config/public`. |
| Push | `POST /api/push/devices` stores **Expo** push tokens | Phase 2+ | FCM / APNs device tokens (a Flutter app has no Expo token). |
| Staging | No staging service in `render.yaml` | `config/staging.json` URL empty → staging build refuses to start | A staging backend + URL. |
| Errors | `{error, code?, details?, error_id?}` | Parsed into `ApiException` | — |
