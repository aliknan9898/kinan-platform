# 03 — Implemented changes

Branch `feat/mobile-native-pwa-parity`, pushed to GitHub. **Not merged, nothing deployed, no store upload.**

| Commit | Scope |
|---|---|
| `4b8ed85` | Removed the WebView storefront shell; the native Flutter app boots again. Android intent-filter and the app's AASA copy no longer claim `/giftcards`. |
| `f219a66` | PWA design system: colour tokens (light / dark), `KinanType`, spacing / radius, `kinan_ui.dart` components, saved preferences (language, theme, delivery country), real catalogue JSON shapes. |
| `3df35ea` | Storefront shell (top bar, search, delivery-country bar, 4-tab bar), home, shops, departments, collections, deals with countdowns, search results. |
| `9e5f4a9` | Product page (gallery, options with Arabic option names, quantity / stock, add / buy, share, save, landed price per country, arrival dates incl. Christmas, shipping panel, returns, reviews, similar), saved items, visual QA harness `mobile/tool/qa/native_shots_test.dart`. |
| `cea8bb1` | Cart (lines, quantity, remove, delivered total, parcel groups, `POST /api/cart/check` country blocks, checkout gate). |
| `a621687` | Sign-in card (e-mail / register, Google, Apple on iOS, forgot password), Account page (profile rename, password change, address book ≤ 10, saved items, shops, language / currency / theme, help, legal, sign out, delete account), Saved screen. |
| `29a07b3` | Orders list in the PWA layout (`ordersList()`), order page head in every state, pending-payment panel. |
| `1117818` | **Backend, one line:** `src/services/appLinks.js` `LINK_PATHS` no longer lists `/giftcards`, so the server's universal-link files match the app templates again (`test/native-push-links.test.js` was failing on CI). Takes effect only after an owner-approved merge and deploy. |

## Main new / rewritten files (mobile/)
- `lib/core/ui/kinan_ui.dart`, `lib/core/ui/site_links.dart`, `lib/core/theme/app_theme.dart`
- `lib/features/catalog/presentation/{home_screen,catalog_screens,product_screen,store_top_bar,product_tile}.dart`
- `lib/features/catalog/domain/storefront.dart`, `data/catalog_repository_impl.dart`
- `lib/features/cart_checkout/presentation/cart_screen.dart`, `domain/delivery_estimate.dart`, `data/delivery_estimate_repository_impl.dart`
- `lib/features/auth/presentation/sign_in_panel.dart`
- `lib/features/account_compliance/{domain/account_profile.dart,data/account_profile_repository_impl.dart,presentation/account_screen.dart,presentation/address_sheet.dart,presentation/saved_screen.dart}`
- `lib/features/orders_tracking/presentation/orders_screens.dart`, `domain/order_summary.dart`, `data/orders_repository_impl.dart`
- `lib/core/network/kinan_api_client.dart` (`credentialCheck` flag: a wrong current password returns 401 without signing the user out)
- `lib/l10n/app_en.arb`, `app_ar.arb` (Arabic taken from the PWA's own dictionary where it exists)

## Not changed
- `public/shop.html` and every other PWA file: unchanged (`git diff main -- public` is empty).
- Database, production environment, Render, Stripe, suppliers: untouched.
