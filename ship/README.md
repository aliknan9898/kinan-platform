# Kinan Ship (Flutter, Android + iOS)

Native app for Kinan Ship, matching the website's `/ship` page (`public/ship.html`, `public/assets/ship.js`) and the
`/api/ship/*` routes. It shares the design system, networking, secure session storage and localisation helpers with
the shop and seller apps through `../packages/kinan_core` and `../packages/kinan_device`.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` · `python3 -I tool/check_ship_compliance.py`.

Screens: opening soon + staff sign-in (while the server keeps Kinan Ship to a staff preview, `/api/ship/config`
answers 404 to everyone else), shipment form and price comparison, offers sorted by price or speed, booking form,
booking status (progress, tracking, label and invoice, payment), bookings made on this phone, settings.

Payment opens Stripe Checkout (`pay_url`) in the browser; no card data passes through the app. Booking tokens are kept
in the Keychain / Keystore and erased on sign-out. Google sign-in is not in the app yet (website only).

The application id `shop.kinan.ship` is a proposal: register it, sign, or upload only with the owner's approval.
