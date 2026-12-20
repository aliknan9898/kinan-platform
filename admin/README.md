# KINAN Admin (Flutter, Android + iOS)

Native staff app for KINAN, matching the website's admin (`public/admin.html`) and the `/api/admin/*` routes. It
shares the design system, networking, secure session storage and localisation with the Shop, Seller and Ship apps
through `../packages/kinan_core` and `../packages/kinan_device`.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` · `python3 -I tool/check_admin_compliance.py`.

Batch 1 screens:
- D1 sign-in: owner with Google, employees with email and password; non-staff accounts are refused.
- D2 overview: 30-day revenue with the change against the previous 30 days, KPIs, 14-day chart, alerts.
  Employees without the Overview section get "My sections" instead.
- D9 staff and access (owner only): staff list with online state, per-section None / View / Manage, Money sections
  confirmed before granting, account suspension, activity log.
- D10 settings: language, appearance, sign out.

Later batches: orders, approvals, tasks, notifications and exceptions, returns and requests, money (read-only until
the owner approves money actions).

The application id `shop.kinan.admin` is a proposal: register it, sign, or upload only with the owner's approval.
