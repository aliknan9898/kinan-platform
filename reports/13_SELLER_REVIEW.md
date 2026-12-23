# 13 · Kinan Seller native review

## ملخص للمالك

راجعت تطبيق البائع على فرع التطوير فقط. ارتفع العدد من 35 إلى 55 اختبارًا ناجحًا. شملت الإصلاحات عزل الجلسات والتسعير وسجل الأرباح والتحديد الجماعي ومعلومات الشحن والعرض العربي والخط الكبير. أضفت ملف خصوصية iOS، ويحتاج إلى تحقق على Mac. لم أفعّل أي دفع أو استيراد أو صلاحية جديدة. لم أنفذ بناء متجر أو نشرًا. لا تُعدّ نتائج المحاكاة اعتمادًا نهائيًا للمتاجر.

Production impact: none

## Follow-up · navigation and visual review

أُضيف اختصار المظهر والحساب وزر الإضافة في شريط التنقل. اجتاز التطبيق 57 اختبارًا و4 اختبارات لالتقاط الصور ببيانات وهمية. هذه مقارنة بالصور السابقة للموقع وليست شهادة تطابق تام.

The original report below describes the review through e5636a3. This follow-up compares the first viewport of the archived web panels in `cmp_seller_*.jpg` with new 390 × 844 Flutter captures. No website session was started. The datasets differ, so ignore names, amounts, row counts and missing product imagery in the fixtures. Archived full-page web captures may place fixed navigation below this crop.

| Severity | Finding and remedy | Commit |
|---|---|---|
| P2 | `seller/tool/qa/native_shots_test.dart:31` requires actual HTTP. Added `seller/tool/qa/fake_shots_test.dart:32` and extracted `seller/test/support/backend.dart`. The QA run uses fake GET responses only, bundled fonts and the seller icon. | 6afd66e |
| P2 | `seller/lib/routing/seller_shell.dart:40–56` lacked the theme toggle and shop shortcut in `public/seller.html:210`. Reuse the saved theme and Account tab. | d9109fa |
| P2 | `seller/lib/routing/seller_shell.dart:69–91` omitted Add from the mobile navigation in `public/seller.html:190,212`. Open the existing picker without changing tab or submitting. The English label Dashboard wrapped at 390 px, so compact layouts use Home. | c344639 |

The five screens below show archived web English, new English light, Arabic light, English dark and Arabic dark from left to right. The dashboard still uses a read-only supplier notice. Product selection is page-scoped. The orders privacy note precedes the list. Earnings explains the flow vertically. Account retains native preferences and omits restricted integrations. No new permissions, publishing endpoints, payments or production changes.

### Dashboard

![dashboard comparison](screenshots/review_seller_dashboard.jpg)

### Products

![products comparison](screenshots/review_seller_products.jpg)

### Orders

![orders comparison](screenshots/review_seller_orders.jpg)

### Earnings

![earnings comparison](screenshots/review_seller_earnings.jpg)

### Account

![account comparison](screenshots/review_seller_account.jpg)

### Follow-up checks

From seller/, `KINAN_QA_OUT=/tmp/seller-qa flutter test tool/qa/fake_shots_test.dart` returned `00:02 +4: All tests passed!` after allowing the test runner to bind a local socket. The following are the exact result lines before each commit. Test progress omitted.

#### 6afd66e

```text
$ dart format --line-length 140 lib test
Formatted 58 files (0 changed) in 0.16 seconds.
$ flutter analyze
Analyzing seller...
No issues found! (ran in 0.8s)
$ flutter test
00:09 +55: All tests passed!
$ python3 -I tool/check_seller_compliance.py
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
Seller privacy manifest and Runner resource reference OK.
```

#### d9109fa

```text
$ dart format --line-length 140 lib test
Formatted lib/routing/seller_shell.dart
Formatted test/features/seller_flows_test.dart
Formatted 58 files (2 changed) in 0.23 seconds.
$ flutter analyze
Analyzing seller...
No issues found! (ran in 1.5s)
$ flutter test
00:11 +56: All tests passed!
$ python3 -I tool/check_seller_compliance.py
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
Seller privacy manifest and Runner resource reference OK.
```

#### c344639

```text
$ dart format --line-length 140 lib test
Formatted lib/routing/seller_shell.dart
Formatted 58 files (1 changed) in 0.17 seconds.
$ flutter analyze
Analyzing seller...
No issues found! (ran in 1.9s)
$ flutter test
00:11 +57: All tests passed!
$ python3 -I tool/check_seller_compliance.py
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
Seller privacy manifest and Runner resource reference OK.
```

#### Visual report commit

```text
$ dart format --line-length 140 lib test
Formatted 58 files (0 changed) in 0.21 seconds.
$ flutter analyze
Analyzing seller...
No issues found! (ran in 1.1s)
$ flutter test
00:11 +57: All tests passed!
$ python3 -I tool/check_seller_compliance.py
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
Seller privacy manifest and Runner resource reference OK.
```

## Follow-up · Claude verification of the Codex review (2026-12-15)

ملخص: تحققت من عمل Codex: كل الفحوص ناجحة، ومراجعة الالتزامات الحساسة (التقريب، الإزالة، هوية الخيارات، الجلسة) سليمة. أصلحت خطأين: مسح اللغة والمظهر عند الخروج، واتجاه رقم الطلب في النص العربي. وأعدت بناء صور المقارنة لأن النسخة السابقة أظهرت العربية معكوسة بسبب طريقة تجميع الصور، لا بسبب التطبيق.

| Severity | Finding and remedy | Status |
|---|---|---|
| P2 | `seller/lib/features/auth/seller_auth_module.dart` (from `9f1e826`): sign-out erased `kinan_lang` and `kinan_theme`, so an Arabic seller got the next launch in English. seller.html keeps both in localStorage after logout. Erase only the other saved keys; the logout test now asserts language and theme stay and recent search is erased. | fixed |
| P2 | `order_card.dart`, `earnings_screen.dart`: in Arabic, "#REF" merged with the date ("1# · ABCD1234"). Wrap the reference in a left-to-right isolate (`orderRefLabel`), with a unit test. | fixed |
| P2 | `reports/screenshots/review_seller_*.jpg` showed Arabic letters in reverse order. A fresh `tool/qa/fake_shots_test.dart` run renders Arabic correctly, so the earlier composites were distorted when assembled. Rebuilt: archived web viewport, EN light, AR light, EN dark, AR dark. | fixed |

Reviewed without change: `9036578` (integer rounding matches JavaScript `Math.round`), `141f2b8` (removal uses the same `POST /api/seller/products/remove` the app already called), `c8914ad` (unchanged option names send the original props, so the server keeps the SKU id).

Checks from seller/: `dart format` 0 changed · `flutter analyze` No issues found · `flutter test` **58 passed** · `check_seller_compliance.py` passed · `fake_shots_test.dart` 4 passed. mobile/: `flutter analyze` No issues found. Release build verification on `fccc52a`, seller-ci run 49509298452 (manual dispatch, owner-approved): analyze-test ✅, android-bundle ✅ (prod AAB with R8, debug-signed, not kept; merged-manifest check passed: INTERNET only), ios-archive ✅ (`flutter build ipa --no-codesign` on macos-15 with the PrivacyInfo resource from `9c1e7b9`; xcarchive present). Not verified: Xcode privacy report, signed IPA, device runs.

## Scope and evidence

Base `748fcee`, branch `feat/mobile-native-pwa-parity`. Flutter 3.50.3 and Dart 3.14.3 on Linux. Only seller code and reports changed. The comparison uses source, the existing S-10 notes and fake-adapter widget tests. No new screenshots, browser sessions, production access, real supplier requests, device runs, signing or uploads. This is not a pixel-match certification. Shared packages and mobile were unchanged.

## Findings

Locations below are changed lines in each named commit. Paths are relative to seller/. The file inventory at the end covers generated translations and supporting files.

| Severity | Location | Finding and remedy | Commit |
|---|---|---|---|
| P1 | `lib/features/auth/data/seller_auth_repository_impl.dart:65`<br>`lib/features/auth/seller_auth_module.dart:9`<br>`lib/routing/seller_tab.dart:9` | Rejected restored sessions retained credentials, preferences survived logout, and shop/tab state could survive an account switch. Revoke rejected sessions, clear preference keys and dispose scoped state. | `9f1e826` |
| P1 | `lib/features/products/domain/product_prices.dart:60` | Binary floating point and half-away rounding gave the wrong negative margin at a half point. Use integer ratios and ties toward positive infinity. | `9036578` |
| P2 | `lib/features/products/presentation/manual_product_screen.dart:54` | Raw single Option envelopes appeared as JSON. Render the string and preserve the original identity on unchanged submissions. | `c8914ad` |
| P1 | `lib/features/earnings/data/seller_earnings_repository_impl.dart:37`<br>`lib/features/earnings/domain/seller_earnings.dart:32`<br>`lib/features/earnings/presentation/earnings_screen.dart:4` | The ledger omitted sales, commission, cost and refund context. Decode entry currency and show a signed breakdown and a dedicated empty state. | `5724785` |
| P2 | `lib/features/auth/data/seller_auth_repository_impl.dart:97`<br>`lib/features/auth/domain/seller_account.dart:36`<br>`lib/features/dashboard/dashboard_module.dart:6`<br>`lib/features/dashboard/presentation/dashboard_screen.dart:37` | Dashboard lacked seller notices and counted payment alerts for platform-managed supply. Read public configuration and show conditional notices only. | `d7fff18` |
| P2 | `lib/features/products/presentation/products_screen.dart:43` | Product removal was one row at a time. Add page selection, confirmation with eBay warning and server count. Limit selection to current results. | `141f2b8` |
| P2 | `lib/core/seller_paths.dart:24`<br>`lib/features/orders/data/seller_orders_repository_impl.dart:83`<br>`lib/features/orders/domain/seller_order.dart:94`<br>`lib/features/orders/presentation/orders_screen.dart:27` | Cancelled orders could only be hidden singly or all at once. Add confirmed subset selection using eligible rows. | `f44ffdc` |
| P1 | `lib/features/account/presentation/shop_settings_form.dart:63`<br>`lib/features/auth/presentation/gate_screens.dart:153`<br>`lib/features/catalog/data/kinan_catalog_repository_impl.dart:18`<br>`lib/features/catalog/presentation/kinan_catalog_screen.dart:40`<br>`lib/features/earnings/presentation/statement_panel.dart:58`<br>`lib/features/orders/presentation/order_messages.dart:51`<br>`lib/features/products/data/seller_products_repository_impl.dart:81`<br>`lib/features/products/presentation/manual_product_screen.dart:203`<br>`lib/features/products/presentation/product_prices_screen.dart:107`<br>`lib/features/products/products_module.dart:39` | Late callbacks could access disposed controllers, providers or date pickers. Guard completion and await configuration before dependent loads to prevent orphan errors. | `00663a2` |
| P2 | `lib/features/account/presentation/shop_settings_form.dart:13`<br>`lib/features/orders/presentation/order_card.dart:167` | Account status and the standard supplier error bypassed translation. Add ARB keys and route both through serverLabel. | `cfce88b` |
| P1 | `lib/features/dashboard/presentation/dashboard_screen.dart:91`<br>`lib/features/orders/presentation/order_card.dart:63` | Dashboard fixed cards, attention and order rows overflowed at large scale. Size to content and stack at narrow widths. | `cfc97f7` |
| P2 | `lib/features/catalog/catalog_module.dart:9`<br>`lib/features/catalog/data/kinan_catalog_repository_impl.dart:7`<br>`lib/features/dashboard/data/seller_dashboard_repository_impl.dart:7`<br>`lib/features/dashboard/presentation/dashboard_screen.dart:16`<br>`lib/features/earnings/earnings_module.dart:9`<br>`lib/features/orders/orders_module.dart:9`<br>`lib/features/orders/presentation/orders_screen.dart:14`<br>`lib/features/products/data/seller_products_repository_impl.dart:8`<br>`lib/features/products/presentation/products_screen.dart:16`<br>`lib/features/products/products_module.dart:10`<br>`tool/check_seller_compliance.py:57` | Seven imports bypassed feature boundaries. Use module entry points, remove the catalogue dependency on the prices implementation and check relative imports. | `4a7f5e2` |
| P1 | `ios/Runner.xcodeproj/project.pbxproj:10`<br>`ios/Runner/PrivacyInfo.xcprivacy:1`<br>`tool/check_seller_compliance.py:68` | Runner lacked a privacy resource. Add the manifest, resource phase membership and static checks. | `9c1e7b9` |
| P2 | `lib/features/account/presentation/shop_settings_form.dart:119` | Non-finite markup bypassed numeric comparisons. Reject it before submission. | `3a43a24` |
| P1 | `test/features/seller_flows_test.dart:82` | Transport retries and non-success responses lacked seller-specific coverage. Verify stable keys and rejection across eight HTTP statuses. | `10b4068` |
| P2 | `lib/features/orders/data/seller_orders_repository_impl.dart:50`<br>`lib/features/orders/domain/seller_order.dart:30`<br>`lib/features/orders/presentation/order_card.dart:172` | Only the primary purchase was visible. Decode parcel numbers, carrier, events, errors and payment deadline as text. Translate fixed tracking messages. | `2b0ee6b` |
| P2 | `lib/main.dart:30` | Invalid-build UI exposed technical details in hard-coded English. Use localized generic text and directional padding. | `2d8402e` |
| P2 | `test/features/seller_flows_test.dart:55` | Two drag gestures missed their targets. Centre the target and assert hit testing before tapping. | `14e2ec7` |
| P1 | `lib/core/seller_ui.dart:4`<br>`lib/features/orders/data/seller_orders_repository_impl.dart:83`<br>`lib/features/orders/domain/seller_order.dart:54`<br>`lib/features/orders/presentation/order_card.dart:4`<br>`lib/features/products/data/seller_products_repository_impl.dart:71`<br>`lib/features/products/domain/product_prices.dart:14`<br>`lib/features/products/presentation/product_prices_screen.dart:15` | Supplier costs were raw major-unit numbers. Convert at the boundary to Money and retain exact rate conversion. | `151adef` |
| P2 | `lib/features/account/presentation/account_screen.dart:32` | Account had no pull refresh. Reload the shop and verify the second fake request. | `00bdf8e` |
| P1 | `lib/core/seller_ui.dart:169`<br>`lib/features/catalog/presentation/catalog_add_screen.dart:4`<br>`lib/features/catalog/presentation/kinan_catalog_screen.dart:153`<br>`lib/features/dashboard/presentation/dashboard_screen.dart:57`<br>`lib/features/earnings/presentation/earnings_screen.dart:95`<br>`lib/features/orders/presentation/order_card.dart:11`<br>`lib/features/products/presentation/product_prices_screen.dart:15`<br>`lib/features/products/presentation/products_screen.dart:274` | Display formatting used floating division. Format the sign, grouped units and fractional digits separately for two-decimal currencies. | `10a63e6` |
| P1 | `lib/features/auth/presentation/sign_in_screen.dart:43` | Keyboard resubmission could issue concurrent logins. Guard the in-flight request. | `502e45f` |
| P1 | `lib/features/account/presentation/account_screen.dart:25`<br>`lib/features/catalog/presentation/catalog_add_screen.dart:159`<br>`lib/features/catalog/presentation/kinan_catalog_screen.dart:97`<br>`lib/features/products/presentation/manual_product_screen.dart:217` | Narrow settings, catalogue and manual forms overflowed. Stack controls and replace fixed catalogue cells with content-sized tiles. Exercise ten nested or gated views. | `4a781d7` |
| P1 | `lib/routing/seller_root.dart:19` | An expired session could leave a pushed editor above sign-in. Pop to the root and check profile and token erasure on a fake 401. | `4c238db` |

### Remaining findings and approvals

Paths here are repository-relative. No P0 established in the tested scenarios. Every item below is **not fixed** unless a separate commit above covers part of it.

| Severity | Evidence | Status and next action |
|---|---|---|
| P1 | `src/server.js:963–973`, `public/seller.html:407` | ⛔ needs owner approval for server or web changes. The existing removal endpoint also attempts to end linked eBay listings. There is no new eBay endpoint call in Flutter. The app warns before removal. Add linked-item disclosure on web and return per-item failure details before treating a partial removal as fully successful. |
| P2 | `seller/tool/qa/seed_seller_backend.js:37–39,63`, `public/seller.html:896`, `src/services/catalog.js:169–181` | The QA seed serializes Option, the web form copies props verbatim and the server matches old SKUs by exact props. ⛔ needs owner approval for web parity. Keep the original text for unchanged options, format only unambiguous single-string envelopes and verify SKU preservation. No catalogue migration. |
| P1 | `src/server.js:621–641,981`, `src/services/messages.js:29` | The seller endpoints do not demonstrate checkout-style server replay protection. Transport retries preserve keys. A fresh user submission outside message retry can get a fresh key. ⛔ needs owner approval for server work. Persist a scoped seller, route, key and payload digest with the result, reject mismatched replay and test concurrent requests before enabling ambiguous retries. |
| P1 | `.github/workflows/seller-ci.yml:135`, `seller/android/app/build.gradle.kts:65` | The optional test APK targets production. ⛔ needs owner approval for a staging host. Use the existing staging flavor, isolated fixtures, a CI host allowlist rejecting production and empty hosts, and a visible staging badge. Keep prod config untouched. |
| P1 | `src/server.js:1012–1020`, `src/services/orders.js:540–548` | ⛔ needs owner approval S-11. Pay moves money. Sync can create warehouse records and trigger messages. Separate tracking reads from side effects, test with fake suppliers, then review confirmation, limits and audit history. |
| P1 | `src/server.js:846–850,859`, `public/seller.html:1413,1511` | ⛔ needs owner approval S-12. For logo, cover, sections, product photos and KYC, define retention and deletion, use a scoped picker, review permission text, and test denial before enabling live selfie capture. |
| P1 | `src/server.js:1031–1038` | ⛔ needs owner approval S-13. Keep payout accounts, Stripe and withdrawals on web. Design verification, idempotency, confirmation and sandbox reconciliation before implementation. |
| P1 | `src/server.js:881–885,978,1201,1236,1282–1288` | ⛔ needs owner approval S-14. Keep supplier link, CSV publishing, CJ, AliExpress, Banggood, Taobao and eBay flows disabled in native code. Review scopes, preview, approval state, duplicate prevention and rollback with synthetic listings. |
| P1 | `seller/android/app/src/main/AndroidManifest.xml:2` | ⛔ needs owner approval S-15. Register a separate seller push app only after approval. Plan opt-in, token rotation, logout revocation and privacy disclosures. |
| P1 | `seller/ios/Runner/Info.plist:9`, `seller/tool/check_merged_manifest.py:7` | 🟡 Native packaging not verified. Validate Runner target membership, archive privacy report and flavor schemes in Xcode. On an authorized Android build inspect the actual merged release manifest. No SDK signing or CI artifact job requested. |
| P2 | `seller/lib/core/pdf_share.dart:24` | 🟡 PDF share is mocked. The finally block removes the temporary file on normal completion. Process termination and OS share copies need device review. Test interruption, cold-start cleanup and revocation of access. |
| P2 | `seller/lib/features/products/data/seller_products_repository_impl.dart:27`, `seller/lib/features/earnings/data/seller_earnings_repository_impl.dart:18` | 🟡 Normal records carry server currency. Legacy missing fields still default to USD in some decoders. Verify malformed records and config mismatch before introducing other currencies. Shared legacy JSON conversion uses Money.fromMajor, which still rounds a server number via multiplication. |
| P2 | `seller/lib/features/dashboard/dashboard_module.dart:14` | 🟡 A failed optional configuration read suppresses the supplier prompt. Pull to refresh retries it. Public modules expose selected codecs and widgets. The import guard checks relative imports, not arbitrary package aliases. |

## Screen comparison

✅ covered in local tests · 🟡 device or edge cases open · 🟠 partial · ❌ absent · ⛔ approval required · ➖ not applicable.

| Website location | Native behavior and gaps |
|---|---|
| Dashboard 285–334 | ✅ six KPIs, attention, recent five, 30-day stats and refresh. Optional failed stats disappear as on web. ✅ supplier and eBay notices only. ⛔ connection, selling and supplier payment. |
| Products 363–421 | ✅ counts and all, active, review, rejected, paused filters, price ranges, notes, empty and filtered states, paging, row controls, page selection, count and confirmation. Web server limits page size to 30. The removal route accepts up to 500. |
| Price editor 967–1064 | ✅ per-SKU decimal prices, cost, margins, markup, stock, price floor and existing resync. 🟠 imported content editing, AI copy and photo tools remain on web. No new publishing route. |
| Catalogue 427–478 | ✅ search, department, page, added state, competitors, suggested prices and price validation. Existing catalogue submission exercised with fakes only. 🟡 real supplier availability untested. |
| Manual 890–966 | ✅ existing text, Arabic fields, source, links, category, weight, photos by URL, price, stock, cost and SKU preservation. ⛔ native photo upload. ❌ native AI and supplier preview tools. |
| Orders 1072–1176 | ✅ open and cancelled groups, pagination, order lines, revenue, cost, thread, single hide, selected and all confirmations, cancellation rules and read-only parcels. 🟠 carrier links and graphical journey remain web-only. ⛔ sync and pay. |
| Earnings 1213–1326 | ✅ balances, recent ledger with refund, commission, cost, net, date, order and state, payout history and PDF date presets. History is stacked, capped at 100 entries and 50 payouts by the API. 🟡 OS share sheet. ⛔ withdrawal, methods and onboarding. |
| Settings 1327–1509 | ✅ name 80, description 600, returns 1500, finite markup 0–500, commission/status, storefront link, preferences, refresh, sign-out. ⛔ branding, sections and automatic supplier payment. |
| Sign-in 1668–1715 | ✅ email, password, role checks including owner and Kinan staff, reset link and registration handoff. ❌ in-app registration and external identity buttons. ➖ PWA installation. |
| First password 235–251 | ✅ current and new password, 10-character threshold and confirmation. Server checks reuse. Wrong current credentials are isolated from session expiry. |
| Terms 1652–1667 | ✅ version, policy links, explicit acceptance and reload. |
| Verification 1510–1651 | 🟠 pending, submitted, rejection reason and web handoff. ⛔ document scan and selfie. |

## Contracts and safeguards

- Auth uses POST auth/login with app seller, GET me, POST auth/logout, GET/PATCH seller/me, POST seller/password with current and password, POST seller/terms with boolean accept. The app sends shop_name, description, return_policy and numeric default_markup_pct. Role exceptions follow seller.html line 182.
- Seller reads use dashboard, stats with days, products with page/status, products/:id, kinan-catalog with q/dept/page, kinan-catalog/:id, orders with page, orders/:id/messages, earnings and statement.pdf with from/to. Public config supplies the rate, catalogue currency and platform flag. IDs are URI-encoded.
- Existing product writes send PATCH status or a prices map, POST resync, POST catalogue prices, POST manual or PUT manual edits with variants, and POST products/remove with a string ID array. Order writes send text, single hide, hide-cancelled or hide with IDs. No use of products/bulk for removal. No real seller calls.
- One shared Dio, keyed mutation interceptor and secure token storage. Automatic retries reuse the request. Message retries retain the key for unchanged text. Fake removal rejected 401, 403, 404, 409, 422, 429, 500 and 503 without replay. This does not test every error on every route. Expired editor sessions return to login. Logout attempts server revocation first, then token, profile and local preference erasure. No sensitive request logging added.
- Both ARBs contain 344 matching non-metadata keys. Unknown dynamic status text falls back to server text. English and Arabic tabs exercised at 320×900 with 1.3 and 2.0 scaling. Additional English views exercised at 320×2200 to expose lower controls. No claim about every Arabic detail view, keyboard, screen reader or real device. Errors use shared retry views or inline messages. Pull refresh is for data lists and Account, not unsaved forms.
- Android source requests INTERNET only, backups off, target 36. No forbidden store terms flagged. iOS display name Kinan Seller, no camera or photo prompts added. Draft privacy and Data Safety answers include linked identity, contact email, user ID, messages, shop content, sales history and financial data for app functionality. HTTPS in production, no tracking declared. Validate service sharing, retention, diagnostics and erasure with the owner before filing. No account creation in the binary. If added, implement authenticated in-app deletion and a web deletion route before release under 5.1.1(v). Reassess digital purchases separately under 3.1.3.

## Verification

Run from seller/ before each commit. Each row gives the exact terminal result lines for the first three commands. The last column identifies the full compliance output below. Per-test progress and repeated paths omitted.

```sh
dart format --line-length 140 lib test
flutter analyze
flutter test
python3 -I tool/check_seller_compliance.py
```

| Revision | Format | Analysis | Tests | Compliance |
|---|---|---|---|---|
| 748fcee | Formatted 57 files (0 changed) in 0.19 seconds. | No issues found! (ran in 14.0s) | 00:08 +35: All tests passed! | 1 |
| 9f1e826 | Formatted 57 files (3 changed) in 0.15 seconds. | No issues found! (ran in 9.6s) | 00:07 +36: All tests passed! | 1 |
| 9036578 | Formatted 57 files (2 changed) in 0.15 seconds. | No issues found! (ran in 8.5s) | 00:07 +36: All tests passed! | 1 |
| c8914ad | Formatted 57 files (2 changed) in 0.15 seconds. | No issues found! (ran in 11.2s) | 00:12 +36: All tests passed! | 1 |
| 5724785 | Formatted 57 files (6 changed) in 0.15 seconds. | No issues found! (ran in 5.9s) | 00:11 +36: All tests passed! | 1 |
| d7fff18 | Formatted 57 files (5 changed) in 0.19 seconds. | No issues found! (ran in 3.7s) | 00:07 +36: All tests passed! | 1 |
| 141f2b8 | Formatted 57 files (2 changed) in 0.14 seconds. | No issues found! (ran in 3.3s) | 00:08 +37: All tests passed! | 1 |
| f44ffdc | Formatted 57 files (4 changed) in 0.17 seconds. | No issues found! (ran in 3.0s) | 00:08 +37: All tests passed! | 1 |
| 00663a2 | Formatted 57 files (2 changed) in 0.15 seconds. | No issues found! (ran in 2.7s) | 00:08 +38: All tests passed! | 1 |
| cfce88b | Formatted 57 files (4 changed) in 0.14 seconds. | No issues found! (ran in 1.3s) | 00:08 +38: All tests passed! | 1 |
| cfc97f7 | Formatted 57 files (3 changed) in 0.14 seconds. | No issues found! (ran in 0.9s) | 00:09 +42: All tests passed! | 1 |
| 4a7f5e2 | Formatted 57 files (0 changed) in 0.26 seconds. | No issues found! (ran in 1.2s) | 00:10 +42: All tests passed! | 2 |
| 9c1e7b9 | Formatted 57 files (0 changed) in 0.18 seconds. | No issues found! (ran in 0.8s) | 00:09 +42: All tests passed! | 3 |
| 3a43a24 | Formatted 57 files (1 changed) in 0.16 seconds. | No issues found! (ran in 0.8s) | 00:09 +42: All tests passed! | 3 |
| 10b4068 | Formatted 57 files (1 changed) in 0.15 seconds. | No issues found! (ran in 0.9s) | 00:09 +51: All tests passed! | 3 |
| 2b0ee6b | Formatted 57 files (0 changed) in 0.15 seconds. | No issues found! (ran in 1.5s) | 00:09 +51: All tests passed! | 3 |
| 2d8402e | Formatted 57 files (2 changed) in 0.15 seconds. | No issues found! (ran in 1.2s) | 00:09 +51: All tests passed! | 3 |
| 14e2ec7 | Formatted 57 files (1 changed) in 0.15 seconds. | No issues found! (ran in 0.8s) | 00:08 +51: All tests passed! | 3 |
| 151adef | Formatted 57 files (6 changed) in 0.16 seconds. | No issues found! (ran in 1.1s) | 00:09 +51: All tests passed! | 3 |
| 00bdf8e | Formatted 57 files (2 changed) in 0.16 seconds. | No issues found! (ran in 1.0s) | 00:09 +52: All tests passed! | 3 |
| 10a63e6 | Formatted 57 files (3 changed) in 0.14 seconds. | No issues found! (ran in 1.1s) | 00:09 +53: All tests passed! | 3 |
| 502e45f | Formatted 57 files (1 changed) in 0.14 seconds. | No issues found! (ran in 0.8s) | 00:09 +54: All tests passed! | 3 |
| 4a781d7 | Formatted 57 files (5 changed) in 0.23 seconds. | No issues found! (ran in 1.4s) | 00:10 +54: All tests passed! | 3 |
| 4c238db | Formatted 57 files (2 changed) in 0.24 seconds. | No issues found! (ran in 1.3s) | 00:10 +55: All tests passed! | 3 |
| report commit | Formatted 57 files (0 changed) in 0.24 seconds. | No issues found! (ran in 1.4s) | 00:10 +55: All tests passed! | 3 |

Compliance 1

```text
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
```

Compliance 2

```text
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
```

Compliance 3

```text
Seller compliance check passed (81 files scanned; INTERNET-only manifest; no secrets).
Seller feature boundaries OK.
Seller privacy manifest and Runner resource reference OK.
```

Additional results and recovered attempts

- `flutter pub get --offline` and `flutter pub get --enforce-lockfile` succeeded after fetching the pinned SDK and dependencies. Initial sandbox startup failed on the read-only Flutter home, dependency access and binding the test runner to loopback. Used a temporary writable home and permitted loopback execution. App networking remained fake.
- A combined preflight exposed two large-text overflows and an offscreen tap. An intermediate analysis reported `10 issues found. (ran in 1.0s)` before `flutter gen-l10n` regenerated tracking getters. An expanded run reported `+51 -3: Some tests failed.` in settings, catalogue and manual. Reproduced with `flutter test --name 'shop settings:|Kinan catalogue:|manual product: checked'`. Fixed before committing. Earlier successful runs included two missed drag warnings until 14e2ec7. Final suite had no such warnings.
- `python3 -I tool/check_merged_manifest.py` exited 1 with `Build the seller prodRelease first`. No release artifact available. No Android or iOS build, manual workflow dispatch or mobile tests performed.
- GitHub workflow results are reported with the pushed SHA in the delivery message. A documentation commit cannot include its own SHA.

## Changed app files

- `seller/ios/Runner.xcodeproj/project.pbxproj`
- `seller/ios/Runner/PrivacyInfo.xcprivacy`
- `seller/lib/core/seller_paths.dart`
- `seller/lib/core/seller_ui.dart`
- `seller/lib/features/account/presentation/account_screen.dart`
- `seller/lib/features/account/presentation/shop_settings_form.dart`
- `seller/lib/features/auth/data/seller_auth_repository_impl.dart`
- `seller/lib/features/auth/domain/seller_account.dart`
- `seller/lib/features/auth/presentation/gate_screens.dart`
- `seller/lib/features/auth/presentation/sign_in_screen.dart`
- `seller/lib/features/auth/seller_auth_module.dart`
- `seller/lib/features/catalog/catalog_module.dart`
- `seller/lib/features/catalog/data/kinan_catalog_repository_impl.dart`
- `seller/lib/features/catalog/presentation/catalog_add_screen.dart`
- `seller/lib/features/catalog/presentation/kinan_catalog_screen.dart`
- `seller/lib/features/dashboard/dashboard_module.dart`
- `seller/lib/features/dashboard/data/seller_dashboard_repository_impl.dart`
- `seller/lib/features/dashboard/presentation/dashboard_screen.dart`
- `seller/lib/features/earnings/data/seller_earnings_repository_impl.dart`
- `seller/lib/features/earnings/domain/seller_earnings.dart`
- `seller/lib/features/earnings/earnings_module.dart`
- `seller/lib/features/earnings/presentation/earnings_screen.dart`
- `seller/lib/features/earnings/presentation/statement_panel.dart`
- `seller/lib/features/orders/data/seller_orders_repository_impl.dart`
- `seller/lib/features/orders/domain/seller_order.dart`
- `seller/lib/features/orders/orders_module.dart`
- `seller/lib/features/orders/presentation/order_card.dart`
- `seller/lib/features/orders/presentation/order_messages.dart`
- `seller/lib/features/orders/presentation/orders_screen.dart`
- `seller/lib/features/products/data/seller_products_repository_impl.dart`
- `seller/lib/features/products/domain/product_prices.dart`
- `seller/lib/features/products/presentation/manual_product_screen.dart`
- `seller/lib/features/products/presentation/product_prices_screen.dart`
- `seller/lib/features/products/presentation/products_screen.dart`
- `seller/lib/features/products/products_module.dart`
- `seller/lib/l10n/seller_ar.arb`
- `seller/lib/l10n/seller_en.arb`
- `seller/lib/l10n/seller_localizations.dart`
- `seller/lib/l10n/seller_localizations_ar.dart`
- `seller/lib/l10n/seller_localizations_en.dart`
- `seller/lib/l10n/server_labels.dart`
- `seller/lib/main.dart`
- `seller/lib/routing/seller_root.dart`
- `seller/lib/routing/seller_tab.dart`
- `seller/test/features/seller_decode_test.dart`
- `seller/test/features/seller_flows_test.dart`
- `seller/test/support/fixtures.dart`
- `seller/test/support/seller_test_app.dart`
- `seller/tool/check_seller_compliance.py`
