# CLAUDE.md — Kinan Ship app (Flutter)

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, Clean Architecture, one Dio, money in minor units, SecureTokenStore only, erasers + tests, ARB strings,
`EdgeInsetsDirectional`, fake HTTP in tests, App Store 3.1.3 word list). Additions for `ship/`:

- Source of truth: `public/ship.html`, `public/assets/ship.js`, `public/assets/i18n-ship.js` and the `/api/ship/*`
  routes (`src/ship/`).
- Who may use it is the server's decision (`/api/ship/config` 404 → opening soon). Never open it in the app alone.
- Payments go through Stripe Checkout in the browser only. Real payments, refunds or live carrier bookings in tests
  are forbidden; use the fake adapter.
- Delete account is in the app (`packages/kinan_account`, stores require it). A sign-in while signed in only confirms who
  the person is: another account is refused (`sameAs`). New data kept per customer must be erased here and in `src/services/accounts/account.js`.
- iOS capability: Sign in with Apple only (`Runner.entitlements`), shown when `apple_apps` in `/api/config/public` lists
  this app. Code in `packages/kinan_apple`, which staff apps must not use.
- Shared code comes from `packages/kinan_core` and `packages/kinan_device`. A change there must keep `mobile/` and
  `seller/` green too.
- Android manifest: INTERNET only; `tool/check_ship_compliance.py` enforces it.
- The application id `shop.kinan.ship` is a proposal; never register it, sign, or upload without approval.
- Checks before a commit (from `ship/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test` · `python3 -I tool/check_ship_compliance.py`.
