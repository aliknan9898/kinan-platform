# Changelog

## Unreleased (development branch)

### Added
- Customers follow an order in four steps on the website and in the Shop app: Order confirmed, Being prepared, On the way, Delivered.
- MaltaPost and the Malta warehouse are internal: customers, sellers and partners read "Kinan Delivery"; staff and eBay keep the real carrier.
- Identity photos and details of closed shops can be erased automatically (`SELLER_ID_RETENTION_MONTHS`, off by default).
- Privacy Policy: Apple, WhatsApp, direct suppliers, email, AI, error and location providers, seller identity checks; Arabic text at `/privacy/ar`.
- Sign-in choices on the website and in the Shop, Reels and Ship apps: Google and Apple as buttons, Facebook and WhatsApp (6-digit code) as small icons under them. Each is shown only where the server has it set up. The same choices confirm the deletion of an account without a password (in the Shop app a phone account uses its SMS code).
- Kinan Warehouse and KINAN Reels phone apps for Android and iOS.
- Each app shows its own logo on the launch screen: Ship, Seller, Admin, Warehouse and Reels (iOS and Android).
- Delete account inside Reels and Ship, confirmed with the password, Apple or Google.
- Sign in with Apple in Reels and Ship on iOS, shown once the server lists the app.
- Continue with Google on iOS in Seller, Admin and Ship.
- `scripts/apps.sh` and `npm run apps:*`: check, build and run every phone app.
- Server test that follows one order and one account through every app.
- Local test server and side-by-side pictures.

### Changed
- `src/server.js` split by topic into `src/routes/`, `src/http/` and `src/jobs.js`; no change in behaviour (582 routes compared).
- Phone app documents moved to `docs/apps/`; `docs/README.md` lists every document.

### Fixed
- One text with an unreadable character no longer stops every later save to PostgreSQL.
- Simultaneous requests can no longer spend the same wallet balance twice, or run two supplier actions on one order at once.
- A personal points code cannot be put on two unpaid orders; a failed PayPal batch is not reused as the reference of a later payout.
- A damaged local data file is reported instead of being replaced by an empty one.
- See also `docs/apps/BUG_FIXES.md`.

### Merged
- 6-digit email confirmation for new customers, off by default.
