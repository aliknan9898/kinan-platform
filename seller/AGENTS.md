# AGENTS.md — Kinan Seller app (Flutter): rules for Codex and other agents

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, Clean Architecture, one Dio, money in minor units, SecureTokenStore only, erasers + tests, ARB strings,
`EdgeInsetsDirectional`, fake HTTP in tests, App Store 3.1.3 word list). Additions for `seller/`:

- Source of truth: `public/seller.html` and the `/api/seller/*` routes in `src/server.js`.
- Shared code comes from `packages/kinan_core` and `packages/kinan_device`. A change there must keep `mobile/` green too: run
  `flutter analyze` and `flutter test` in both folders before a commit.
- Android manifest: INTERNET only; `tool/check_seller_compliance.py` enforces it. CAMERA (identity check, product
  photos) needs the owner's approval first.
- Anything that moves money (payouts, supplier payment) or publishes products needs the owner's approval before it is
  wired, and its server route read first.
- The application id `shop.kinan.seller` is a proposal; never register it, sign, or upload without approval.
- Checks before a commit (from `seller/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test` · `python3 -I tool/check_seller_compliance.py`.
- Status and open tasks: `../docs/archive/reports/11_SELLER_APP.md`, `../docs/archive/reports/10_CODEX_TASKS.md` (CX-S01…S09).
