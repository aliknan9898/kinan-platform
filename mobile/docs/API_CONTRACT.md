# Backend contract for the app (kinan-platform) — gaps to close

Checked against `src/server.js` / `src/auth.js` on `main` (Phase 1). Each change on the backend needs owner approval.

| Topic | Backend today | App today | Needed |
|---|---|---|---|
| API base | `https://kinan.shop/api/...` (no version) | `API_PREFIX=/api` | Optional `/api/v1` alias; then set `API_PREFIX=/api/v1` in `config/*.json` (no code change). |
| Session | One opaque bearer token per sign-in, 30 days (`SESSION_TTL`), no refresh endpoint | Refresh-ready interceptor; with no refresh token a 401 signs out to guest mode | `POST /api/auth/refresh {refresh_token}` → `{token, refresh_token}` with rotation + short-lived access tokens. |
| Idempotency | `Idempotency-Key` honoured on `POST /api/buyer/checkout` | Key on every POST/PUT/PATCH/DELETE; auto-retry of POST only when marked retry-safe | Honour the key on other money-relevant POSTs (wallet, RMA, account delete). |
| Sign in with Apple | `POST /api/auth/apple` | Phase 2 | Token revocation on account deletion (Apple REST `revoke`). |
| Google | `POST /api/auth/google/native` | Phase 2 | — |
| Account deletion | `GET`/`POST /api/buyer/account/delete` | Phase 2 | — |
| Push | `POST /api/push/devices` stores **Expo** push tokens | Phase 2+ | FCM / APNs device tokens (a Flutter app has no Expo token). |
| Staging | No staging service in `render.yaml` | `config/staging.json` URL empty → staging build refuses to start | A staging backend + URL. |
| Errors | `{error, code?, details?, error_id?}` | Parsed into `ApiException` | — |
