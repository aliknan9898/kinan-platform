# 01 — Project audit

Branch: `feat/mobile-native-pwa-parity` (pushed; not merged; nothing deployed). Date: 2026-12-13.

## Repository
| Part | Path | Notes |
|---|---|---|
| Backend (Node ≥ 18) | `src/server.js`, `src/db.js`, `src/services/`, `src/routes/mobileV1.js` | Same backend and database for web and app. App-specific routes under `/api/v1` (integer minor units). |
| Storefront PWA (source of truth) | `public/shop.html` (3,311 lines, inline app) | Hash router with 24 routes (`routes` at line 919). **Not modified** by this work. |
| Seller / admin / warehouse PWAs | `public/*.html` | Out of scope for the buyer app. |
| Mobile app | `mobile/` (Flutter 3.50.3 / Dart 3.14) | Clean Architecture, Riverpod, one Dio. Flavors dev / staging / prod. |
| Universal / app links | `src/services/appLinks.js` (`LINK_PATHS`), `mobile/deploy/well-known/`, Android intent-filter | Must change together. |
| CI | `.github/workflows/mobile-ci.yml`, `test.yml`, `quality-gate.yml` | Push: analyze + test. PR / manual: AAB (ubuntu) and unsigned IPA (macos-15). |

## State found at the start of this work
- The app's storefront had been replaced by a **WebView wrapper** around the website (forbidden by the brief). Commit `4b8ed85` removed it and restored the native app.
- Native screens existed for catalogue, cart, checkout, orders, returns, account and deletion, but in a generic Material style (AppBar / Card / AppColors), not the PWA design.
- Firebase, Google sign-in client IDs and store signing were not configured (empty values in `mobile/config/prod.json`).

## Architecture risks (from root CLAUDE.md, unchanged by this work)
- P0: `src/db.js` in-memory cache + async flush — durability of orders / payments not proven at scale.
- P0: Stripe webhook idempotency and ledger consistency need a dedicated review. This work did not touch payments on the server.
- P1: `render.yaml` auto-deploys `main`. A merge of this branch would deploy the one backend change made here (`LINK_PATHS`, see 03).

## What this branch contains (8 commits on top of `main`)
`4b8ed85`, `f219a66`, `3df35ea`, `9e5f4a9`, `cea8bb1`, `a621687`, `29a07b3`, `1117818` — see `03_IMPLEMENTED_CHANGES.md`.
