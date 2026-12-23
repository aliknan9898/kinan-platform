# Kinan Warehouse (Flutter, Android + iOS)

Native app for the warehouse in China, matching the website's `/warehouse` page (`public/warehouse.html`,
`public/assets/warehouse.js`) and the `/api/warehouse/*` routes. It shares the design system, networking, secure session
storage and sign-in helpers with the other Kinan apps through `../packages/kinan_core` and `../packages/kinan_device`.

Run: `flutter run --flavor dev --dart-define-from-file=config/dev.json` (flavors: dev / staging / prod).
Checks: `dart format --line-length 140 lib test` · `flutter analyze` · `flutter test` ·
`python3 -I tool/check_warehouse_compliance.py`.

Screens: staff sign-in, receive a parcel (typed, Bluetooth scanner or camera), the parcels and orders waiting, customer
inspection with photos, pack and ship (label, tracking), account and settings.

Who may enter: the `warehouse` and `admin` roles and the owner. Every other account is signed out at once; the server
checks the role again on every request.

Camera: asked for the first time the person opens the scanner or takes an inspection photo. Everything works without it.

The application id `shop.kinan.warehouse` is a proposal: register it, sign, or upload only with the owner's approval.
