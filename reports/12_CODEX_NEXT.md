# 12 — تسليم Codex: ما تبقّى لإكمال المشروع (تطبيق المتسوّق + تطبيق البائع)

> 2026-12-15 seller update · [Report 13](13_SELLER_REVIEW.md) supersedes seller backlog and historical counts below. Shared packages are already separated. S-01–08 have native flows, including selected cancelled orders. S-10 screenshots predate the latest layout fixes. Five primary views captured in EN/AR light and dark with synthetic data. Next compare nested forms and device screenshots. Verify the merged Android manifest on an authorized build, then validate iOS packaging. Do not dispatch the production-backed test APK. S-11–15 remain approval-only.


> **للمالك:** انسخ "الرسالة الجاهزة" في آخر هذا الملف وألصقها في ChatGPT Codex. التعليمات بالإنجليزية لأنها أدق
> للبرمجة. المهام التي تحتاج حساباتك أو مفاتيحك أو موافقتك مذكورة في القسم 5 وليست لـ Codex.

State at hand-off — branch `feat/mobile-native-pwa-parity`, last commit `9496ea0`:

| App | Folder | analyze | tests | CI |
|---|---|---|---|---|
| KINAN Shop (buyer) | `mobile/` | clean | 159 passed | mobile-ci green |
| Kinan Seller | `seller/` | clean | 57 passed locally + 4 visual checks | See report 13 and the branch checks |
| Backend | `src/` | — | CI "Tests" green | — |

Already done (do not redo): buyer CX-01 … CX-08 (Codex), seller phase 1 (Claude: sign-in, temporary password,
terms, verification gate, dashboard, products pause/live/remove, orders, earnings, account). Details:
`reports/02_PWA_TO_NATIVE_COMPARISON.md`, `reports/09_CHATGPT_HANDOFF.md`, `reports/11_SELLER_APP.md`.

## 1. Rules (read first, every task)
- Read `AGENTS.md`, `mobile/AGENTS.md`, `mobile/CLAUDE.md`, `seller/AGENTS.md`. Every **MUST** rule applies.
- Branch `feat/mobile-native-pwa-parity` only. Never commit to `main`, never merge, never deploy, never touch
  production, Render, databases, Stripe live mode, signing keys or store consoles.
- Source of truth: `public/shop.html` (buyer) and `public/seller.html` (seller). Do not edit them. Read the server
  route in `src/server.js` / `src/services/` before coding so the JSON is exact.
- Clean Architecture (domain → repository interface → data impl + path constant → provider in `<feature>_module.dart`
  → screen). Money in integer minor units. One Dio. Tokens only in SecureTokenStore. EN + AR strings in ARB.
  `EdgeInsetsDirectional`. Tests use the fake `HttpClientAdapter` — no real network.
- No new permissions, no wallet / points / gift-card / subscription / voucher words (even in comments).
- Code in `mobile/lib/core` is shared by both apps: after changing it run the checks in **both** folders.
- Root `.gitignore` ignores `data/`; the apps re-include `lib/**/data/`. Before pushing, confirm new files are
  tracked: `git status --short` must not hide a new `data/` folder.
- Checks before every commit:
  - `mobile/`: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` ·
    `python3 -I tool/check_store_compliance.py` · `python3 -I tool/check_native_config.py`
  - `seller/`: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` ·
    `python3 -I tool/check_seller_compliance.py`
- One commit per task (`feat(mobile): …` / `feat(seller): …`), push, then update the report rows. Never claim an
  APK / AAB / IPA without a successful build, and never claim a device test that did not run.

## 2. Priority P0 — needed before any store build

### N-01 — Android SDK licences, then real builds (both apps)
Last attempt stopped at "licenses not accepted". Fix: `yes | sdkmanager --licenses`, then
`sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`, `export ANDROID_HOME=…`.
- `mobile/`: `KINAN_VERIFY_BUILD=1 flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json`
  then `python3 -I tool/check_merged_manifest.py`; also `flutter build apk --release --flavor prod …`.
- `seller/`: same commands from `seller/`. Then inspect the merged manifest
  (`build/app/intermediates/merged_manifest/prodRelease/…/AndroidManifest.xml`): only INTERNET (+ normal permissions
  added by libraries) — no CAMERA, media, POST_NOTIFICATIONS or AD_ID.
- Acceptance: exact command output recorded in `reports/06_*` and `reports/11_SELLER_APP.md`. Do not upload anything.
  Delete debug-signed bundles after the check.

### N-02 — Shared core package without plugins (seller CX-S01)
Today `seller` depends on all of `mobile`, so it links image_picker, firebase_messaging, flutter_stripe,
google_sign_in and sign_in_with_apple without using them (Apple may ask for camera purpose strings or Sign in with
Apple). Create `packages/kinan_core` holding the plugin-free code of `mobile/lib/core` (theme, ui, money, network,
config, error, session state, preferences interface). `mobile` and `seller` both depend on it; `seller` lists only
flutter_secure_storage, shared_preferences, url_launcher. Then in `seller`: drop `material` dependency /
`FlutterFragmentActivity` if Stripe is gone (keep AppCompat theme only if still needed), remove the now-useless
`tools:node="remove"` lines only if the merged manifest proves they are unneeded.
Acceptance: both apps' checks green; `seller/pubspec.lock` has no firebase / stripe / image_picker / google_sign_in.
Add `packages/kinan_core` to both CI workflows' `paths`.

### N-03 — Run the device journeys (buyer CX-09)
`mobile/integration_test` exists but never ran on a device. On an emulator (API 34+):
`flutter test integration_test --flavor dev --dart-define-from-file=config/dev.json` against a local backend
(`npm start` with a temporary `DATA_DIR`, never production). The journey must stop before payment.

## 3. Seller app — phase 2 (in this order)

| ID | Website function (`public/seller.html`) | Server routes | Notes |
|---|---|---|---|
| S-01 | `settings()` | `PATCH /api/seller/me` (shop_name, description, return_policy, default_markup_pct, auto_pay…) | Read the PATCH handler for allowed fields. Logo/cover upload: phase 3 (needs photo picker). |
| S-02 | `#/` stats chart | `GET /api/seller/stats?days=7..90` | Line/bar chart with the shop design system; no chart lib with network calls. |
| S-03 | `#/edit/:id` | `GET /api/seller/products/:id`, `PATCH /api/seller/products/:id`, `POST …/:id/resync` | Price per option, title; margin like `marginPct()` / `costInSale()` (uses `cfg.cny_rate`). |
| S-04 | `#/catalog` Kinan catalogue | `GET /api/seller/kinan-catalog`, `GET …/:id`, `POST …/:id` | Browse + add to shop. Respect `supplierGate`. |
| S-05 | order messages | `GET/POST /api/seller/orders/:id/messages` | Thread UI like the buyer app's order threads. |
| S-06 | order list actions | `POST /api/seller/orders/hide`, `/hide-cancelled`, `/:id/hide` | Select + confirm, like buyer CX-02. |
| S-07 | `statement.pdf` | `GET /api/seller/statement.pdf?from&to` (Bearer) | Download + share sheet, like the buyer invoice PDF. |
| S-08 | `#/manual` manual product | `POST /api/seller/products/manual`, `PUT …/:id/manual` | Text fields only first; photos need S-12. |
| S-09 | iOS privacy manifest + flavors (CX-S02) | 🟡 | Runner resource added in 9c1e7b9; unsigned archive builds in CI (seller-ci run 49509298452 on fccc52a). Still verify the Xcode privacy report, plugin reasons and per-flavor schemes on a Mac. |
| S-10 | Screenshots (CX-S03) — ✅ done (reports/screenshots/cmp_seller_*.jpg, reports/11_SELLER_APP.md §9) | — | `seller/tool/qa` like `mobile/tool/qa/native_shots_test.dart`; EN/AR, light/dark, vs seller.html at 390 px. Save to `reports/screenshots/seller_*.jpg`. |

**Needs the owner's approval first — prepare a plan in the report, do not wire:**
- S-11 `POST /api/seller/orders/:id/pay` and `/sync` (pays a supplier — money).
- S-12 Photos (product images, logo): Android Photo Picker needs no permission, but it adds a feature with data;
  update Data Safety / privacy manifest. Camera for identity check (CX-S08) needs CAMERA — owner approval.
- S-13 Payout methods and withdrawals (`/api/seller/payouts`, `/payout-methods…`, Stripe Connect onboarding) — money.
- S-14 eBay (`/api/seller/ebay…`) and supplier imports (AliExpress, CJ, Banggood, Taobao links) — external accounts.
- S-15 Seller push notifications — needs a Firebase app for `shop.kinan.seller` (owner).

## 4. Buyer app — remaining
- B-01 CX-10 share-a-cart link `#/add/:spec` — needs owner approval for the server part; skip unless approved.
- B-02 After N-02, re-run `mobile/tool/qa/native_shots_test.dart` and refresh `reports/screenshots/cmp_*`.
- B-03 Keep `reports/02` honest: any row still 🟡/🟠 gets a reason and the task id that closes it.

## 5. Owner-only (Codex must NOT do these)
Approve app ids (`shop.kinan.app`, proposed `shop.kinan.seller`) · create upload keys / `key.properties` · Apple
Developer + Play Console accounts and listings · Firebase projects (push) and APNs key · Google/Apple sign-in client
IDs · Stripe publishable key for prod · staging URL · merge to `main` (auto-deploys Render) · any store upload.

## 6. Report back (Arabic, after each session)
Commits (SHA + one line), checks run with exact results for both apps, builds with real output, what is still
missing and why, production impact (must be none), decisions needed from the owner.

---

## الرسالة الجاهزة لـ Codex (انسخها كما هي)

```
You are working in the kinan-platform repository, branch feat/mobile-native-pwa-parity (pull it first).
Read AGENTS.md, mobile/AGENTS.md, mobile/CLAUDE.md, seller/AGENTS.md, then reports/12_CODEX_NEXT.md.
Do the tasks in reports/12_CODEX_NEXT.md in this order: N-01, N-02, N-03, then S-01 to S-10, then B-02, B-03.
Do NOT wire S-11 to S-15 or B-01: they need the owner's approval; write a short plan for them in reports/11_SELLER_APP.md instead.
For each task: read the website function and the server route first, follow section 1 of the file, run the checks
for BOTH mobile/ and seller/ when shared code changes, make one commit per task, confirm new data/ folders are tracked,
push the branch, and update reports/02, reports/09 and reports/11.
Never commit to main, never merge, never deploy, never edit public/shop.html or public/seller.html, never add
permissions, secrets, or wallet/points/gift-card/subscription features. Never claim a build or device test that did not run.
At the end, report to me in Arabic: commits, tests and builds with real results, what is still missing and why,
production impact (must be none), and decisions you need from me.
```
