# Test report (23 December 2026, development branch at `054a943`)

Everything here ran with invented data on a local or CI machine. No production data, payment, supplier order or real account was used.

## Results

| Check | Result |
|---|---|
| Server tests (`npm test`) | 962: 948 passed, 0 failed, 14 skipped (they need PostgreSQL) |
| PostgreSQL tests (`npm run test:pg`), before the email-code merge | 189 passed, 0 skipped |
| GitHub Actions: Tests (with PostgreSQL 16) and the CI of all six apps | 7 of 7 passed |
| Phone app tests | Shop 203, Seller 70, Ship 20, Admin 18, Warehouse 37, Reels 36, all passed |
| One order and one account through every app (`test/cross-app-journey.test.js`) | 8 passed |
| Browser checks of the shop (cart, checkout, home, product, routes, tracking, shell, PR 10) | 8 of 8 passed; shell after correcting an outdated link in the check |

The Shop, Seller and Admin counts are from a local run before the last change to the shared avatar control; their CI ran again after it and passed.

## Android builds (this machine)

Release build, `prod` settings, debug-signed. Merged permissions were checked for each.

| App | Test APK |
|---|---|
| Shop | 77 MB |
| Seller | 60 MB |
| Ship | 56 MB |
| Admin | 56 MB |
| Warehouse | 76 MB |
| Reels | 57 MB |

The APK holds three processor types; the store's bundle delivers one.

App Bundles of Warehouse and Reels: built (68 MB and 56 MB, debug-signed, so not for upload).

## iOS

- Shop, Seller, Ship, Admin: archived without signing on macOS CI on the branch merged in #251 (`faac277`). Seller, Ship and Admin have changed since (Google sign-in on iOS) and were **not** archived again.
- Warehouse and Reels: **never built for iOS**.

## Pictures, web beside phone

Reels and Warehouse, English and Arabic, 390 px wide. The figure is average pixel likeness after a light blur. It is a rough guide: large plain areas raise it. The pictures were also compared by eye.

| Screen | English | Arabic |
|---|---|---|
| Reels: feed | 98.7 % | 98.7 % |
| Reels: quick buy | 96.4 % | 97.1 % |
| Reels: interests | 96.2 % | 97.0 % |
| Warehouse: home | 92.0 % | 93.1 % |
| Warehouse: sign-in | 93.8 % | 93.9 % |

Known differences: icons are Material icons; the phone app shows `$14.50` where the web shows `US$14.50`; the Warehouse sign-in card also offers Google and sits in the middle of the screen. The other four apps were not compared picture by picture here.

## Shop page speed

Local server, slow 4G and a four times slower processor, median of 2 runs. Compare branches with it; it is not the speed of the live site.

| Page | Largest content | Layout shift |
|---|---|---|
| Home | 3.4 s | 0.04 |
| Product | 2.9 s | 0.08 |

## Not tested

- Any real phone or emulator: camera, scanner, back button, keyboard, screen readers.
- Sign-in with the owner's real account, and real Google accounts.
- Push notifications (no Firebase values), payments (paused), phone app speed.

## Sign in with Apple in Reels and Ship (added later the same day)

- Server: 965 tests, 951 passed, 0 failed, 14 skipped (PostgreSQL). `test/apple-signin-apps.test.js` uses a stand-in for Apple.
- Apps, all checked again with the corrected `scripts/apps.sh`: Shop 203, Seller 70, Ship 24, Admin 18, Warehouse 37, Reels 40, all passed.
- Not tested: the real Apple sheet, a real Apple ID, an iPhone.

## Delete account inside Reels and Ship

- Server: 965 tests, 951 passed, 0 failed, 14 skipped (PostgreSQL). `test/mobile-api.test.js` now also checks Reels data and questions.
- Reels 47 and Ship 28 app tests, all passed: password, Apple, Google, another account, blocked, refund balance, no answer, Arabic, staff.
- Not tested: a real deletion with a real Apple or Google account, or on a phone.

## Android parity round (31 December 2026, app code at `53a2358`)

Tests (`scripts/apps.sh check`): Shop 259, Seller 87, Ship 57, Admin 25, Warehouse 62, Reels 59, and the four shared packages, all passed.

Release builds with `prod` settings and `KINAN_VERIFY_BUILD=1`, so debug-signed: Google Play refuses them until the owner's upload key exists.

| App | App Bundle | Test APK | Version | Permissions beyond `INTERNET` |
|---|---|---|---|---|
| Shop | 81.9 MB | 79.8 MB | 1.0.0 (1) | notifications, biometrics, NFC, vibrate, network state, wake lock |
| Seller | 61.0 MB | 62.2 MB | 1.0.0 (1) | none |
| Ship | 59.3 MB | 60.2 MB | 1.0.1 (2) | none |
| Admin | 58.4 MB | 59.3 MB | 1.0.0 (1) | none |
| Warehouse | 72.3 MB | 80.9 MB | 1.0.0 (1) | camera, network state |
| Reels | 59.2 MB | 60.3 MB | 1.0.0 (1) | none |

Read from the built files, all six: target Android 16 (API 36), minimum Android 7 (API 24), 64-bit code, 16 KB memory pages (libraries and APK), not debuggable, no backup, and the merged-manifest and compliance checks.

Still on the website only:

- Shop: saved cards, invitation codes, buy-for-me, paying extra shipping from the wallet. Wallet, points and gift cards are left out on purpose (`mobile/tool/check_store_compliance.py`).
- Seller: identity check, product photos from the phone, search by photo, AI listing help, payouts, eBay, supplier payment.

Seller again at `29804e2` (supplier links and spreadsheet upload added): 110 tests passed; App Bundle 61.4 MB, test APK 62.7 MB; same target, minimum, memory-page and permission checks passed. Real supplier connections and the phone's file picker were not tried.
- Admin: most management pages.
- Ship: offers that need a customs form. Warehouse: MaltaPost booking.

Not tested: a real phone or emulator, push notifications (no Firebase values), opening `https://kinan.shop` links in the app (`ANDROID_CERT_SHA256` is not set), real payments. iOS was not built.
