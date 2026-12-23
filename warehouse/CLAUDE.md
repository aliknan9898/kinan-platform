# CLAUDE.md — Kinan Warehouse app (Flutter)

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, Clean Architecture, one Dio, SecureTokenStore only, erasers + tests, ARB strings, `EdgeInsetsDirectional`,
fake HTTP in tests, App Store 3.1.3 word list). Additions for `warehouse/`:

- Source of truth: `public/warehouse.html`, `public/assets/warehouse.js` and the `/api/warehouse/*` routes.
- Shipping an order can buy a real label. Never do it against production; tests use the fake adapter or a temporary
  local backend.
- Customer data on screen is what the server sends (name, destination); keep nothing of it on the phone.
- Android manifest: INTERNET and CAMERA only; `tool/check_warehouse_compliance.py` enforces it.
- Shared code comes from `packages/kinan_core` and `packages/kinan_device`. A change there must keep every app green.
- The application id `shop.kinan.warehouse` is a proposal; never register it, sign, or upload without approval.
- Checks before a commit (from `warehouse/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test` · `python3 -I tool/check_warehouse_compliance.py`.
