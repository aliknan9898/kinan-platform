# 12 — Kinan Ship app (Flutter, `ship/`)

Native Android + iOS app matching `/ship` (`public/ship.html`, `public/assets/ship.js`, `i18n-ship.js`) and `/api/ship/*`.
Branch `feat/ship-app`. Application id `shop.kinan.ship` is a **proposal** (not registered, not signed, not uploaded).

| Area | Status | Notes |
|---|---|---|
| Access gate (server 404 → opening soon) | ✅ | Same rule as the website; tested open / closed / not-allowed |
| Staff sign-in (email + password) | ✅ | Tokens in SecureTokenStore only |
| Google sign-in | ❌ | Website only for now; Google-only accounts cannot sign in in the app |
| Shipment form, swap, parcels (up to server limit), goods | ✅ | Per-field server errors under the fields |
| Offers: price / speed sort, DDP, duties split, choose → book | ✅ | |
| Booking form (sender, receiver, declarations, legal links) | ✅ | Postcodes from the quote are locked, like the website |
| Payment | 🟡 | Opens Stripe Checkout `pay_url` in the browser; status re-read when the app returns. Not tested against live Stripe |
| Test payment (demo mode) | ✅ | Only when the server offers `demo_payment` |
| Status: progress, tracking, events, collection number | ✅ | |
| Label / invoice | ✅ | PDF → share sheet; carrier redirect → browser |
| Bookings on this phone | ✅ | Keychain/Keystore; eraser on sign-out (tested) |
| Settings: language (EN/AR RTL), appearance (light default), legal | ✅ | |
| Android test APK | 🟡 | Built by `ship-ci.yml` (`test_apk`), debug-signed, not for stores |
| iOS IPA | ⛔ | Not built/signed (needs owner's Apple account and approval) |
| Store publishing | ⛔ | Needs owner approval |

Checks: `dart format` · `flutter analyze` (0 issues) · `flutter test` (11 passed) · `tool/check_ship_compliance.py` (passed).
Production impact: none (no server, database, Stripe or Render change).
