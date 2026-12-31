# Kinan Seller (Flutter, Android + iOS)

Native app for Kinan sellers, matching the Seller Center website (`public/seller.html`). It shares the shop app's
design system, networking, secure session storage and localisation helpers through `../packages/kinan_core`
and `../packages/kinan_device`. Rules: `../mobile/CLAUDE.md` and the repository-root `CLAUDE.md` apply in full.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `flutter analyze` · `flutter test` · `dart format --line-length 140 lib test` · `python3 -I tool/check_seller_compliance.py`.

Phase 1 screens: sign-in, temporary password, Seller Terms, identity-check gate, dashboard, products (pause / go live /
remove), orders, earnings, account. Products are added from the Kinan catalogue, by hand, from a supplier link (Taobao,
Tmall, AliExpress, CJdropshipping, Banggood, or another shop's page into the manual form) or from a CSV file. Opening a
shop, the identity check, product photos from the phone, payout accounts and withdrawals, and eBay stay on the website and are opened with real links. Status: `../reports/11_SELLER_APP.md`.

The application id `shop.kinan.seller` is a proposal: register it only with the owner's approval.
