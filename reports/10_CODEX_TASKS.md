# 10 — Work queue for ChatGPT Codex (what Claude could not finish)

> **Superseded:** CX-01 … CX-08 are done. The current queue for both apps is `reports/12_CODEX_NEXT.md`.

> للمالك: هذا الملف مكتوب لـ Codex بالإنجليزية لأنها أدق في التعليمات البرمجية. انسخ له "الرسالة الجاهزة" في
> آخر الملف. كل مهمة صغيرة ومستقلة، ولها معايير قبول. المهام التي تحتاج حساباتك أو مفاتيحك ليست هنا (القسم 6 من
> التقرير 09)، ويجب ألا يقوم بها Codex.

State at hand-off: branch `feat/mobile-native-pwa-parity`, last commit `998687c`, `flutter analyze` clean,
`flutter test` 148/148 passed, CI green. Read `mobile/AGENTS.md` first.

## How to work each task
1. Read the website code named in the task (`public/shop.html`, line numbers are approximate — search the function
   name) and the server route (`src/server.js` or `src/services/…`) to learn the exact JSON.
2. Build domain entity → repository interface method → data implementation (+ `KinanPaths` entry) → provider in the
   feature module → screen. Reuse existing screens and components.
3. Add English + Arabic strings, tests (decode test + widget test), run every check in `mobile/AGENTS.md`.
4. One commit per task: `feat(mobile): …` with a short body saying which website function it mirrors.
5. Update the task's row in `reports/02_PWA_TO_NATIVE_COMPARISON.md` and its TASK in `reports/09_CHATGPT_HANDOFF.md`.

---

## CX-01 — Order page: the remaining website sections (P1)
File: `mobile/lib/features/orders_tracking/presentation/orders_screens.dart` (`_OrderDetail`, `_OrderContents`).
Website: `orderDetail()` ~line 2219, `trackSteps()` ~2218, `returnsBox()`, messages `paintMsgs` ~2276.
Data: `GET /api/buyer/orders/:id` (already decoded in `orders_repository_impl.dart` → extend `OrderDetail`).
Add, in the website's order:
- a. **Journey steps**: `STEPS` / `DIRECT_STEPS` (~line 2183) from `status` + `timeline[]` (`{at, event}`).
- b. **Direct parcels** `direct[]` (`state`, `label`, `items[]`, `tracking[{carrier, number, url}]`): one panel each,
  title "Delivery" if `all_direct` else "Separate parcel"; "Track parcel" opens `url` with `url_launcher`.
- c. **Stored in warehouse** panel when `hold` and not ended (`hold_until`).
- d. **QC photos** `qc{requested, photos, review, note, revision}`: images from
  `GET /api/buyer/orders/:id/qc/:i?v=<revision>` (needs the Bearer header — load through the authenticated Dio,
  e.g. a small repository method returning bytes, then `Image.memory`); buttons "Looks good — ship it" →
  `POST /api/buyer/orders/:id/qc {ok: true, revision}`, "Report a problem" → `{ok: false, revision, note}`.
- e. **Report a delivery problem** (website `#deliveryreport`): parcel select (tracking numbers), reason (4 fixed
  reasons), details ≤ 1500 chars → sent as a message: `POST /api/buyer/orders/:id/messages {thread: 'kinan', text}`
  — copy how the website composes `text`.
- f. **Messages**: `GET /api/buyer/orders/:id/messages` → `{messages[], shops[]}`; send with `{thread, text}`.
- g. **Write a review** when `delivered`: `GET /api/buyer/reviews`, `POST /api/buyer/orders/:id/reviews
  {listing_id, rating, text, photos}` (photos via `image_picker`, max 3, same limits as the website).
- h. **Invoice (PDF)** when not `pending_payment`: download `GET /invoice/<id>.pdf` with the session (Bearer) as
  bytes, save to the app's temp dir and open the share sheet (`share_plus` `XFile`). `path_provider` may be added
  (no permission). The server accepts `Authorization: Bearer` there (`src/server.js` ~1860, `auth.tokenFromRequest`),
  but the path is outside `/api`: build the URL from the site origin (`siteOriginProvider`) and still send it through
  the one authenticated Dio. Without a session the server answers 302, not the PDF. Do NOT open the URL in the browser.
- Skip: "points earned", "Pay from wallet" (`shipping_due`), wallet credit lines (3.1.3).
Acceptance: each listed section renders from a captured JSON fixture; widget tests per section; one request per tap.

## CX-02 — Orders list: select and delete finished orders (P2)
Website: `ordersList()` ~2132, `wireOrderSelect()` ~2152. API: `POST /api/buyer/orders/hide {ids}`.
"Select" button in the page head only when some order is delivered / cancelled / refunded; checkboxes only on those;
"Select all", "Cancel", "Delete (n)"; confirm text "Delete the selected orders from your list? Your receipts and
records are kept."; toast "Deleted from your list"; refresh `ordersListProvider`. Also the "Stored" warn pill when
`hold`. Add `hold` to `OrderSummary`. Acceptance: widget test checks the POST body and that unfinished orders cannot
be selected.

## CX-03 — Checkout in the website layout (P1)
File: `mobile/lib/features/cart_checkout/presentation/checkout_screen.dart`. Website: `checkout()` ~1854–2010.
Rebuild the UI with the design system and the website's section order; pick the address from the account address
book (`addressBookProvider` in `account_compliance_module.dart`; "add address" opens the existing
`showAddressSheet`). Keep **unchanged**: the checkout use case, the idempotency key handling, Stripe PaymentSheet,
`RetryInterceptor.retrySafe` usage. Skip coupons only if the v1 checkout API has no coupon field; skip wallet / points.
Acceptance: all existing checkout tests still pass unchanged in intent; new widget tests; screenshot compared with
the website (see "Visual check").

## CX-04 — Public order tracking for guests (P2)
Website: `trackPage()` ~878. API: `POST /api/track {ref, email}` (see `src/server.js` for the answer).
New screen (route `/track`, reachable from Account → Help and from the Orders tab when signed out). Form: order
reference + e-mail → journey + parcel events. Acceptance: widget tests for success, not found (404 text from the
server), validation.

## CX-05 — Photo search (P2)
Website: `photoSource()` ~2832, `photoPage`, `photoItemPage`, `photoPrices()` ~2913. APIs:
`/api/search/image`, `/api/search/image/products`, `/api/search/image/quotes` (read the server for bodies).
Camera icon in the search field of `StoreTopBar` (`catalog/presentation/store_top_bar.dart`) → `image_picker`
gallery (no permission). Taking a photo with the camera needs owner approval: implement gallery only and leave the
camera choice out. Acceptance: decode tests + widget test of results.

## CX-06 — Product requests (P3)
Website: `requestPage()` ~3110. APIs: `GET/POST /api/buyer/requests`, `POST /api/buyer/requests/:id/accept`.
Signed-in screen `/request` linked from Account. Acceptance: list, create, accept flows tested.

## CX-07 — Small parity gaps (P3, one commit each)
- a. Recent searches (website `kinan_recent_q`, ~line 811, max 6) under the search field — stored with
  `shared_preferences`; **add an eraser** in `lib/composition.dart` + test.
- b. Search suggestions: shops matching the query (`GET /api/shops?q=`) like the website.
- c. "Bought together" on the product page: `GET /api/catalog/:id/together` (website ~1650).
- d. Chosen display currency survives a restart (`core/preferences/app_preferences.dart`) + eraser if personal.
- e. Landed-price chip shows "· £ GBP" like the website (`product_screen.dart`, `_Landed`).
- f. Site footer links (Track order, Catalogue, About, Terms, Seller terms, Privacy, Legal notice) at the end of the
  Account page via `openSitePageProvider` (`core/ui/site_links.dart`).
- g. Notifications on/off switch in Preferences (calls the existing push registry; no new permission).

## CX-08 — Offline banner and state restoration (P1)
`connectivity_plus` is a dependency but unused. Show a thin "You're offline" banner in the shell
(`lib/routing/app_shell.dart`) and keep cached screens usable; add `restorationScopeId` to the app and restorable
tab index. Acceptance: widget test with a fake connectivity stream.

## CX-09 — Builds and device tests (P0, needs a machine with the Android SDK)
- Android: `flutter build apk --release --flavor prod --dart-define-from-file=config/prod.json` and
  `flutter build appbundle …` (unsigned is fine). If the SDK cannot be downloaded in your sandbox, say so with the
  exact error — do not claim a build.
- Add `integration_test/` with one flow: home → product → add to cart → cart → checkout screen (stop before payment;
  backend mocked). Do not run payments.
- iOS needs macOS: do NOT trigger the `ios-archive` CI job (paid minutes) without the owner's approval.

## CX-10 — Share-a-cart link `#/add/:spec` (P3, needs owner approval before the server part)
Website `addLink()` ~1769, API `GET /api/catalog/lines?items=`. Adding the path `/add/*` requires changing together:
`mobile/lib/core/deep_link/deep_link_parser.dart`, Android intent-filter, `src/services/appLinks.js` `LINK_PATHS`,
`mobile/deploy/well-known/`, and `test/native-push-links.test.js` must pass. Ask the owner first.

## Seller app (seller/) — read reports/11_SELLER_APP.md first

Same rules as above, run from `seller/`: `flutter analyze`, `flutter test`, `dart format --line-length 140 lib test`,
`python3 -I tool/check_seller_compliance.py`. Source of truth: `public/seller.html` and `/api/seller/*` in `src/server.js`.

### CX-S01 — Shared core package without plugins (P0 before any iOS store build)
Move the plugin-free parts of `mobile/lib/core` (theme, ui widgets, money, network, config, session state) into
`packages/kinan_core`; `mobile` and `seller` both depend on it. `seller` then lists only the plugins it uses
(flutter_secure_storage, url_launcher, shared_preferences). Acceptance: both apps green; `seller` no longer links
image_picker / firebase / stripe / google_sign_in / sign_in_with_apple; revert `FlutterFragmentActivity` only if Stripe is gone.

### CX-S02 — iOS privacy manifest and Info.plist for the seller app (P1, needs Xcode)
Add `seller/ios/Runner/PrivacyInfo.xcprivacy` (no tracking; e-mail, name, user ID, purchase/sales history for App
Functionality; UserDefaults CA92.1) to the Runner target; iOS flavor schemes like `mobile/docs/FLAVORS.md`.

### CX-S03 — Screenshots against the website (P1)
Same method as `reports/screenshots/cmp_*`: each seller screen in EN and AR, light and dark, next to `seller.html`.

### CX-S04 — Add product: Kinan catalogue import (P2)
`#/catalog` (`GET /api/seller/catalog…`, publish via `POST /api/seller/products`). Prices in minor units; respect
`supplierGate`. No camera. Tests with the fake adapter.

### CX-S05 — Edit product price / title / options (P2)
`#/edit/:id` (`PATCH /api/seller/products/:id`). Show the margin like `marginPct()`.

### CX-S06 — Order actions (P2)
Website order buttons (supplier pay / sync / messages) — check each server route and its money effect; anything that
pays a supplier needs the owner's approval before it is wired.

### CX-S07 — Payout accounts and withdrawal (P2, money — owner approval before wiring)
`POST /api/seller/payouts`, `/api/seller/payout-methods`. Never auto-retry; use one Idempotency-Key per tap.

### CX-S08 — Identity check in the app (P3, needs owner approval for CAMERA)
`GET/POST /api/seller/verification`, document + live selfie. Adds CAMERA (Android) and `NSCameraUsageDescription`
(iOS) — update Data Safety and the privacy manifest. If shop sign-up moves into the app, add in-app account deletion.

### CX-S09 — Builds (P0, machine with the Android SDK / a Mac)
`flutter build appbundle --release --flavor prod --dart-define-from-file=config/prod.json` with `KINAN_VERIFY_BUILD=1`,
then the merged-manifest check (INTERNET only); `flutter build ipa --no-codesign` on a Mac. Report real results only.

## Visual check (every UI task)
`flutter test tool/qa/native_shots_test.dart` renders app screens to PNG; the website screenshots come from a local
backend (`npm start` with a temporary `DATA_DIR`) in Chromium/Playwright at 390 px. Compare side by side like
`reports/screenshots/cmp_*.jpg`. Note: the Flutter test renderer shows emoji as boxes; that is not a bug.

## Do NOT
- touch `public/shop.html`, production, Render, the database, Stripe live mode, signing keys, store consoles;
- add wallet / points / gift-card / subscription features or words;
- add permissions; mark a task done without its tests passing; claim an APK / AAB / IPA without a successful build.

---

## الرسالة الجاهزة لـ Codex (انسخها كما هي)

```
You are working in the kinan-platform repository, branch feat/mobile-native-pwa-parity.
Read AGENTS.md, mobile/AGENTS.md, mobile/CLAUDE.md, then reports/10_CODEX_TASKS.md.
Do the tasks in reports/10_CODEX_TASKS.md in this order: CX-01, CX-03, CX-02, CX-08, CX-04, CX-05, CX-06, CX-07, CX-09.
Skip CX-10 (needs owner approval).
For each task: follow "How to work each task", run every check in mobile/AGENTS.md, make one commit per task,
push the branch, and update reports/02 and reports/09.
Never commit to main, never merge, never edit public/shop.html, never add permissions or wallet/points/gift-card
features, never add secrets.
At the end, report to me in Arabic: commits, tests run with results, what is still missing and why, production impact (must be none).
```
