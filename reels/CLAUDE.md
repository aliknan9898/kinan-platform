# CLAUDE.md — Kinan Reels app (Flutter)

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, Clean Architecture, one Dio, money in minor units, SecureTokenStore only, erasers + tests, ARB strings,
`EdgeInsetsDirectional`, fake HTTP in tests, App Store 3.1.3 word list). Additions for `reels/`:

- Source of truth: `public/reels.html`, `public/assets/reels.{js,css}` and the `/api/reels/*` routes
  (`src/services/storefront/reels.js`). The side icons are at the right and the texts at the bottom left in both languages.
- A guest's taste stays on the phone. The server reads at most 6000 characters of it per request
  (`GuestTaste.toFeedJson`, tested).
- No payment in this app: "Buy" opens the shop.
- Delete account is in the app (`packages/kinan_account`, stores require it). A sign-in while signed in only confirms who
  the person is: another account is refused (`sameAs`). New data kept per customer must be erased here and in `src/services/accounts/account.js`.
- iOS capability: Sign in with Apple only (`Runner.entitlements`), shown when `apple_apps` in `/api/config/public` lists
  this app. Code in `packages/kinan_apple`, which staff apps must not use.
- Shared code comes from `packages/kinan_core` and `packages/kinan_device`. A change there must keep every app green.
- Android manifest: INTERNET only; `tool/check_reels_compliance.py` enforces it.
- The application id `shop.kinan.reels` is a proposal; never register it, sign, or upload without approval.
- Checks before a commit (from `reels/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test` · `python3 -I tool/check_reels_compliance.py`.
