# CLAUDE.md — KINAN Warehouse app (Flutter)

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, one Dio, SecureTokenStore only, erasers + tests, ARB strings, `EdgeInsetsDirectional`, fake HTTP in
tests). Additions for `warehouse/`:

- Source of truth: `public/warehouse.html` and the `/api/warehouse/*` routes in `src/server.js`
  (`WH = ['warehouse', 'admin']`). The server checks the role on every call; a 403 shows "No access".
- Sign-in: email and password with `app: warehouse` (src/auth.js `STAFF_APP`): the server picks the warehouse or
  admin account of that email and never a customer or seller account. Non-staff accounts are signed out at once.
- Duplicate scans are safe: `POST /api/warehouse/receive` answers `duplicate: true` and changes nothing unless the
  person chooses "Update this record". One receive call runs at a time per screen.
- Money: buying a courier label (`/label`) is not in the app; it spends money with the courier and stays on the
  website. "Mark delivered" makes the seller's earnings payable, so it asks for confirmation first.
- Android manifest: INTERNET, CAMERA (optional feature, for scanning and inspection photos) and VIBRATE. The
  application id `shop.kinan.warehouse` is a proposal; never register it, sign, or upload without approval.
- Checks before a commit (from `warehouse/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test`.
