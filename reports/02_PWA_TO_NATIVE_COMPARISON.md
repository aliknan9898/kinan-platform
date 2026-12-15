# 02 — PWA → native comparison

Source of truth: `public/shop.html` (routes at line 919). Visual evidence: `reports/screenshots/cmp_*.jpg`
(left = PWA in Chromium at 390 px, right = Flutter app rendered by `mobile/tool/qa/native_shots_test.dart`, both
against the same local QA backend and data). The flutter harness renders with the test font set: emoji appear as
empty boxes there, a harness limit, not checked on a device yet.

Legend: ✅ done and checked · 🟡 partial · ❌ not done · ➖ intentionally excluded (store policy).

| # | PWA route | App route / screen | Visual parity | Functional parity | Tests | Remaining differences |
|---|---|---|---|---|---|---|
| 1 | `#/` home | `/` `HomeScreen` (Shop tab) | ✅ (cmp_home_*) | ✅ feed, departments, deal rows, country bar | widget + harness | Gift-card banner ➖; gallery search |
| 2 | `#/search/:q` | `SearchResultsScreen` | ✅ (cmp_search) | ✅ | widget | Recent queries and matching shops |
| 3 | `#/s/:id` shop | `ShopScreen` | ✅ (cmp_shop) | ✅ hero, products, return policy | widget | — |
| 4 | `#/p/:id` product | `ProductScreen` | ✅ (cmp_product, _ar, _dark) | ✅ gallery, options, qty, stock, add/buy, share, save, landed price, arrival, shipping, returns, reviews, similar | 3 widget + repo | Points line and wallet-refund line ➖; Bought together and landed currency added |
| 5 | `#/cart` | `CartScreen` (Cart tab) | ✅ (cmp_cart, _ar) | ✅ lines, qty, remove, delivered total, parcel groups, country checks | 3 widget | Bundle / consolidation saving lines ❌ (the v1 estimate does not return them); site footer ❌ |
| 6 | `#/add/:spec` share-a-cart link | — | ❌ | ❌ | — | Not implemented (needs `/api/catalog/lines` + deep-link path) |
| 7 | `#/checkout` | `/checkout` `CheckoutScreen` | 🟡 address and shipping panels | ✅ address, shipping, Stripe PaymentSheet | widget (existing) | Packing options pending. See cmp_cx_checkout.jpg · CX-03 — Added saved address selection, address sheet, coupon and shipping summary. Payment flow unchanged. |
| 8 | `#/pay/:id` | "Pay now" on order page → Stripe PaymentSheet | 🟡 | ✅ same idempotency key per page | widget | Native sheet instead of web page (expected) |
| 9 | `#/shops` | `ShopsScreen` | ✅ | ✅ | widget | — |
| 10 | `#/c/:cat` department | `CategoryScreen` | ✅ (cmp_dept) | ✅ | widget | — |
| 11 | `#/x/:id(/g)` collection | `CollectionScreen` | ✅ | ✅ | widget | — |
| 12 | `#/wallet` | — | ➖ | ➖ | compliance scan | App Store 3.1.3 (stored value) |
| 13 | `#/points` | — | ➖ | ➖ | compliance scan | App Store 3.1.3 |
| 14 | `#/deals` | `DealsScreen` | ✅ | ✅ countdowns | widget | — |
| 15 | `#/giftcards` | — | ➖ | ➖ | link test | 3.1.3; link no longer claimed by the app (commit `1117818`) |
| 16 | `#/photo` | PhotoScreen | 🟡 | Gallery and quotes | widget | Device picker unverified · CX-05 — Gallery search, ranked results, quotes and preview. No camera access. |
| 17 | `#/photo/item/:id` | PhotoScreen | 🟡 | Product preview | — | Preview purchase not wired |
| 18 | `#/request` | `/request` | 🟡 | List, create and accept quotes | widget | Live estimates pending · CX-06 — Signed-in requests and quote acceptance into cart. |
| 19 | `#/saved` | `/saved` `SavedScreen` | ✅ | ✅ list, price drop, remove | widget | — |
| 20 | `#/track` | `/track` | 🟡 | Guest lookup and parcel history | widget | Device verification pending · CX-04 — Lookup by order reference and email from guest Orders or Help. |
| 21 | `#/orders` | `/orders` `OrdersScreen` (Orders tab) | ✅ layout per `ordersList()` (cmp_orders_guest for the guest state) | 🟡 list, open, empty state | 2 widget | Finished-order selection and stored badge · CX-02 — Select and confirm hiding finished orders, then refresh. Stored orders show a warning badge. |
| 22 | `#/orders/:id` | `/order` `OrderDetailScreen` | 🟡 head, lines, totals, address in PWA style; shipment cards older style | 🟡 status, pay, cancel, lines, totals (coupon), address, consolidation, shipments, return | widget + decode + links tests | Device verification pending for gallery, sharing and external links · CX-01 — Added journey, direct parcels, storage, inspection, reports, threads, reviews and authenticated PDF sharing. Device checks pending. |
| 23 | `#/account` | `/account` `AccountScreen` | ✅ (cmp_account_guest) | ✅ profile, password, addresses, saved, preferences, help, legal, sign out, delete | 4 widget | Saved cards ❌; currency persistence and push control added; "use my location" ❌ (needs permission approval) · CX-07 — Recent searches and erasure, shop suggestions, product pairs, currency persistence, landed chip, footer and notification preference. |
| 24 | `#/signin` | `SignInPanel` (in Account / gates) | ✅ | ✅ e-mail, register, Google, Apple (iOS), forgot | widget | — |

App-only screens (no PWA page): `DeleteAccountScreen` (Apple 5.1.1(v)), `ReturnRequestScreen` + `ReturnsScreen`
(native photo picker), `SignInRequiredScreen` (deep links to signed-in pages).

## Counts
- PWA routes: **24**. Excluded by store policy (➖): **3** → **21 in scope**.
- ✅ visually and functionally done: **13** (1, 2, 3, 4, 5, 9, 10, 11, 14, 19, 21*, 23, 24).
  *21 includes selection for finished orders.
- 🟡 partial: **7** (7, 8, 16, 17, 18, 20, 22).
- ❌ not implemented: **1** (6, requires owner approval).

## Design system
Tokens were extracted from the CSS in `public/shop.html` into `mobile/lib/core/theme/app_theme.dart` (`context.k`:
paper, surface, ink, ink2, muted, line, jade, jadeInk, jadeSoft, marigold, ok, warn, bad, chip, soft — light and dark)
and `KinanType` (display, h1–h3, body). Components in `mobile/lib/core/ui/kinan_ui.dart` mirror PWA classes:
`.panel` → KPanel, `.btn` → KButton, `.pill` → KPill, `.empty` → KEmptyState, `details.panel.flat` → KFold,
`.acct-section` → KDisclosure, `.acrow` → KLinkRow, `.seg` → KSegmented, `.field` → KField.

## OS differences
| Area | Android | iOS |
|---|---|---|
| Back | system / predictive back (Flutter default route pop) | edge swipe back (MaterialPageRoute Cupertino transition on iOS) |
| Sign in | Google | Apple + Google (same prominence, guideline 4.8) |
| Wallet pay | Google Pay in Stripe PaymentSheet | Apple Pay (`merchant.shop.kinan.app`) |
| Photos for returns | Android Photo Picker (no permission) | PHPicker (no full library access) |
| Push | FCM, default channel declared in the manifest | APNs through FCM (APNs key not configured yet) |

CX-08 — Shell shows offline connectivity and restores the active tab. No offline writes.

CX-09 — Shopping flow added under integration_test with a shared mock widget test. APK and AAB commands exited 1. No Android device or emulator detected.

CX-09 — Device execution pending. The mock journey stops at checkout and never submits an order.

### 390 px review with local fixtures

| PWA left, Flutter right | Differences observed |
|---|---|
| [Checkout](screenshots/cmp_cx_checkout.jpg) | Address fields follow the same order. Native uses Add address, no location access, and more compact field labels. |
| [Requests](screenshots/cmp_cx_request.jpg) | Quantity stacks under price. The native form uses shorter copy and character counters. |
| [Guest tracking](screenshots/cmp_cx_track.jpg) | Native form is shorter, without the web footer, reference hint or secondary sign-in link on this page. |

These are fixture comparisons. They do not verify device plugins, authenticated production sessions or physical device layout.

- **N-01** — Pre-extraction unsigned prod APK and AAB verified for both apps. Manifest guards passed. Seller dependencies resolved against cached versions. See report 06 for output.

- **N-02** — Plugin-free kinan_core plus device adapters. Both packages analyzed cleanly and both app suites passed (159 + 16). Gradle found nine redundant removals. After removal the merged seller manifest contains INTERNET and the app-scoped receiver guard only. No post-extraction APK claimed.

- **N-03** — Local host lacks KVM and an Android device. Branch-only API 34 CI runs a dev-server catalogue check then the fixture checkout journey stopping before submission. Device result: first run (5f345f1) failed — the cart quantity stepper overflowed by 31 px on the emulator; fixed in 8889c08; re-run 49391455534 on the API 34 emulator: **2/2 passed** (catalogue from the isolated local server; home → checkout, stopping before the order).
