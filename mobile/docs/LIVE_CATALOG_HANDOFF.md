# Handoff — live global catalogue in KINAN Shop (Flutter)

Status: **backend and web shop done** (PR #162, branch `feat/aliexpress-live-catalog`). The Flutter part below is
specified but **not implemented**: the session that built the backend had no Flutter SDK, and `mobile/CLAUDE.md`
requires `flutter analyze` (no issues) and `flutter test` (pass) before any Dart commit.

Implement on a new branch `feat/mobile-live-catalog` created from `feat/aliexpress-live-catalog`. Do not merge or
publish without the owner's approval.

## Backend contract (see `docs/API.md` → "Live AliExpress catalogue")

| Call | Use |
|---|---|
| `GET /api/config/public` → `live_catalog: bool` | Show live results only when `true` |
| `GET /api/live/search?q=&page=` | `{ q, page, items[{ id, live, title, image, min_price, currency, rating }], has_more }` |
| `GET /api/live/:id` | Live product `{ id, live:true, title, description, images, skus[{ mp_sku_id, props, opts?, image?, price, in_stock, low_stock }], min_price, available }` **or** `{ id, live:false, redirect }` → open the normal product screen with `id` |
| `GET /api/live/:id/delivery?sku=` | `{ country, available, min_days, max_days, fee, currency, reason? }` |
| `POST /api/live/:id/cart` `{ sku }` (buyer) | `{ listing_id, mp_sku_id, price, currency }` → add `CartLine(listingId: listing_id, mpSkuId: mp_sku_id, …)` |

`X-Kinan-Country` (or `?country=`) carries the delivery country, as for `/api/catalog`. Prices are **major units**
of `currency` → `JsonReader.moneyFromMajor`. Live ids start with `lv_` and fit the router's `[\w-]` pattern.

Errors: `404` (off / not available), `409` (out of stock / under review), `422` (not sold by Kinan), `503`
(catalogue busy — show "try again", never auto-retry the POST), `429` (rate limit).

## Files to add / change

1. `lib/core/network/kinan_api_client.dart` — `KinanPaths`:
   `liveSearch = 'live/search'`, `liveProduct(id)`, `liveDelivery(id)`, `liveCart(id)` (all with `Uri.encodeComponent`).
2. `lib/features/catalog/domain/product.dart` — entities: `LiveCard { id, live, title, imageUrl?, price: Money }`,
   `LivePage { items, hasMore, page }`, `LiveProduct { id, title, description?, images, variants: List<ProductVariant> }`,
   `LiveRedirect { listingId }` (sealed result `LiveProductResult`), `LiveCartItem { listingId, mpSkuId, price: Money }`.
   Extend `CatalogRepository` with `liveSearch`, `liveProduct`, `liveDelivery`, `materializeLive`.
3. `lib/features/catalog/data/catalog_repository_impl.dart` — implementations with `JsonReader`; `liveEnabled()` reads
   `live_catalog` from `config/public` (default `false` when missing).
   `materializeLive` → `postObject(..., idempotencyKey: <one UUID per user tap>)`. **Not** in `RetryInterceptor.retrySafe`.
4. `lib/features/catalog/catalog_module.dart` — `liveEnabledProvider` (FutureProvider, false on error),
   `livePageProvider.family<(String q, int page)>`, `liveProductProvider.family<String>`.
5. `lib/features/catalog/presentation/search_screen.dart` — under the shop's results (and in place of the empty
   message when the shop has none), a "More from our global catalogue" section when `liveEnabledProvider` is true;
   "Show more" loads the next page while `hasMore` (max 10 pages). A live card opens `LiveProductScreen`; a card with
   `live:false` opens the normal `ProductScreen`.
6. `lib/features/catalog/presentation/live_product_screen.dart` (new) — gallery, title, variant picker, qty,
   delivery line, "Add to cart". Guests → existing sign-in flow first. On success add the `CartLine` through
   `cartControllerProvider` (same as `product_screen.dart` line ~81); if `price` differs from the shown price, show
   "Price updated". Then open `ProductScreen(listingId)`.
7. Routing: `lib/routing/app_routes.dart` + `lib/core/deep_link/app_route.dart` — route `/lv/:id`
   (and deep link `kinan.shop/#/lv/:id`).
   Per `mobile/CLAUDE.md` §3 the deep-link allowlist (`core/deep_link/deep_link_parser.dart`: strict `lv_[A-Za-z0-9_-]{20,77}`),
   the Android intent-filter, `LINK_PATHS` in `src/services/appLinks.js` and `deploy/well-known/` change together —
   or leave deep links out of this first version.
8. l10n (`lib/l10n/*.arb`, en + ar): `liveSectionTitle`, `liveShowMore`, `livePriceUpdated`, `liveBusy`,
   `liveNotAvailable`, `liveDeliveryDays`, `liveNotDeliverable`. Arabic RTL checked.

## Acceptance criteria

- With `live_catalog: false` the app makes **no** `/api/live/*` call and looks exactly as today.
- Search shows shop results first, live results below; scrolling never blocks on live results.
- Supplier never visible: no AliExpress name, id or link anywhere in the UI or logs.
- Add to cart: one POST per tap (button disabled while pending), same idempotency key on a user retry, the cart line
  uses the returned `listing_id` / `mp_sku_id`, checkout works unchanged.
- 503 → localized "busy, try again" with a retry button; 404/422 → "not available"; no stack traces.
- Money stays `Money` (minor units) in domain code.

## Tests (required)

- `test/features/catalog/catalog_repository_test.dart`: parse search page, product, redirect, delivery, cart answer;
  `live_catalog` missing → false; wrong types → `BAD_RESPONSE`.
- Widget tests: section hidden when off; shown and paginates when on; live product → add to cart adds the right
  `CartLine`; 503 shows the busy message; guest is sent to sign-in.
- `flutter analyze` → no issues; `flutter test` → all pass.
