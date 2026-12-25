# CLAUDE.md — KINAN Admin app (Flutter)

Everything in the repository-root `CLAUDE.md` and in `../mobile/CLAUDE.md` applies here in full (branches, approvals,
no secrets, Clean Architecture, one Dio, money in minor units, SecureTokenStore only, erasers + tests, ARB strings,
`EdgeInsetsDirectional`, fake HTTP in tests). Additions for `admin/`:

- Source of truth: `public/admin.html` and the `/api/admin/*` routes in `src/server.js`; permission sections come from
  `src/services/accounts/staffAccess.js` (`lib/core/sections.dart` mirrors it, `test/admin-app-sections.test.js` checks it).
- Who sees what is the server's decision. The app hides tabs and sections a signed-in employee lacks, but every
  route is still checked server-side; a 403 shows "No access" (neutral grey, never green).
- Sign-in: the owner (`OWNER_EMAIL`) with Google (`app=admin_app`, PKCE handoff to `kinanadmin://signin`); employees
  with the email and password the owner gave them. Non-staff accounts are signed out at once.
- Money never moves from this app without the owner's approval of that specific action and a read of its server
  route first. Granting a Money section asks for confirmation. `tool/check_admin_compliance.py` refuses
  money-moving routes.
- Shared code comes from `packages/kinan_core` and `packages/kinan_device`; a change there must keep `mobile/`,
  `seller/` and `ship/` green too.
- Android manifest: INTERNET only. The application id `shop.kinan.admin` is a proposal; never register it, sign, or
  upload without approval.
- Checks before a commit (from `admin/`): `dart format --line-length 140 lib test` · `flutter analyze` ·
  `flutter test` · `python3 -I tool/check_admin_compliance.py`.
