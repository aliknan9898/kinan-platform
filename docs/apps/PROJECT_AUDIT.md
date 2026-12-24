# Project audit (23 December 2026)

## What exists

- Node.js server (`src/server.js`, no framework), PostgreSQL with a JSON-file fallback, six web apps in `public/`.
- Four Flutter apps existed (`mobile`, `seller`, `ship`, `admin`). Warehouse and Reels had a web app only.
- CI on GitHub Actions per app. Render deploys `main` automatically.

## Decision: Flutter, not Capacitor

Four tested native apps already used Flutter with shared packages. Moving to Capacitor would have replaced them with web pages and dropped working features, so the two missing apps were built the same way.

## Findings

| # | Finding | State |
|---|---|---|
| 1 | Warehouse and Reels had no phone app | Built |
| 2 | Google sign-in could not return to the Admin, Warehouse or Reels app | Fixed |
| 3 | Seller, Admin and Ship had no Google sign-in on iOS | Fixed in code; not tried on an iPhone |
| 4 | Reels web page could send more guest taste data than the server reads | Fixed |
| 5 | Reels web page in Arabic: progress filled from the wrong side, shop name on the wrong side | Fixed |
| 6 | Shop on iOS has no Google URL scheme or client id | Open: needs the owner's Google ids |
| 7 | Push notifications: Firebase values are empty | Open: needs the owner's Firebase project |
| 8 | App-link verification files return 404 until `APPLE_TEAM_ID` and `ANDROID_CERT_SHA256` are set | Open: needs the store accounts |
| 9 | The Shop app does not know the 6-digit email code. If `SIGNUP_EMAIL_CODE=1` is set, new customers cannot register with a password in the app | Open: keep it off until the app supports it |
| 10 | Seller app has no in-app account deletion; the server offers deletion for customers only | Open: owner decision, it touches payouts and orders |
| 11 | Reels and Ship offered Google on iOS without Sign in with Apple (App Store rule 4.8) | Fixed in code; needs the Apple Developer set-up in `docs/apps/DEPLOYMENT_GUIDE.md`; not tried on an iPhone |
| 11a | Deleting an account was not possible inside Reels (website link) or Ship (nothing) | Fixed: `packages/kinan_account`, used by both |
| 11b | Deleting an account left the customer's Reels interests and likes, and their first name on product questions | Fixed for new deletions; accounts deleted before the release still need a one-time clean-up, with the owner's approval |
| 11c | Kinan Ship bookings of a deleted account keep names and addresses with no end date (`ORDER_PII_RETENTION_DAYS` covers orders only) | Open: the owner decides the period |
| 12 | Shop: a photo is lost when Android closes the app while the camera is open; the person takes it again | Open, minor |
| 13 | `src/db.js` holds records in memory and writes in the background | Open, known P0 in `CLAUDE.md` |
| 14 | `src/phoneAuth.js` falls back to a fixed value when neither `SESSION_SECRET` nor `APP_SECRET` is set | Open: check that one is set in production |
| 15 | iOS: dev and staging share the production bundle id (no separate schemes) | Open, needs Xcode |
| 16 | The Shop's iOS privacy manifest declares disk-space access; no use of it was found in the app | Open, harmless, review before submission |

Payments are paused on the server and Kinan Ship shows "soon" to customers; both are owner settings and were not changed.
