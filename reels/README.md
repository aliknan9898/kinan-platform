# Kinan Reels (Flutter, Android + iOS)

Native app for Kinan Reels, matching the website's `/reels` page (`public/reels.html`, `public/assets/reels.js`,
`public/assets/reels.css`) and the `/api/reels/*` routes. It shares the design system, networking, secure session storage
and sign-in helpers with the other Kinan apps through `../packages/kinan_core` and `../packages/kinan_device`.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` ·
`python3 -I tool/check_reels_compliance.py`.

Screens: interests (first start), the feed, search, quick buy, settings, sign-in. Signing in is optional: a guest's taste,
history and cart stay on the phone, join the account at sign-in, and are erased on sign-out.

The cart is the customer's own Kinan cart (`/api/buyer/cart`). Paying happens in the shop: "Buy" opens kinan.shop in the
browser with the products in the link. The browser has its own sign-in.

The application id `shop.kinan.reels` is a proposal: register it, sign, or upload only with the owner's approval. On iOS
the app also offers Sign in with Apple (App Store guideline 4.8), once the server lists it (`docs/apps/DEPLOYMENT_GUIDE.md`).
