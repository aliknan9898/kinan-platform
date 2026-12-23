# KINAN Admin (Flutter, Android + iOS)

Native staff app for KINAN, matching the website's admin (`public/admin.html`) and the `/api/admin/*` routes. It
shares the design system, networking, secure session storage and localisation with the Shop, Seller and Ship apps
through `../packages/kinan_core` and `../packages/kinan_device`.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` · `python3 -I tool/check_admin_compliance.py`.

Tabs: Home, Orders, Inbox, More. Each tab, pane and entry appears only when the account has its section.
- D1 sign-in: owner with Google, employees with email and password; non-staff accounts are refused.
- D2 overview: 30-day revenue with the change against the previous 30 days, KPIs, 14-day chart, alerts.
  Employees without the Overview section get "My sections" instead.
- D3 orders: status filters, order detail (items, totals, shops, history).
- D4 approvals: sellers' products waiting for review; approving (publishes) asks first, rejecting needs a reason.
- D5 tasks: open tasks, new task, start, mark done.
- D6 notifications (mark read) and exceptions.
- D7 returns (read-only) and item requests (answer in words or decline; prices are quoted on the website).
- D8 money, read-only: ledger totals and recent postings, seller withdrawals.
- D9 staff and access (owner only): online state, per-section None / View / Manage, Money sections confirmed
  before granting, suspension, activity log.
- D10 settings: language, appearance, sign out.

Anything that moves money (cancel, refund, supplier purchase, withdrawals, wallet changes, price quotes) is not in
the app: those screens point to the same place in Admin on the website until the owner approves each action.

The application id `shop.kinan.admin` is a proposal: register it, sign, or upload only with the owner's approval.
