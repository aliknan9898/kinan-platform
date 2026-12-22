# The five Kinan Android apps: demo backend, build and install

| App | Folder | Android id (dev build) | Accent | Signs in as |
|---|---|---|---|---|
| KINAN Shop | `mobile/` | `shop.kinan.app.dev` | #036747 | customer account |
| KINAN Seller | `seller/` | `shop.kinan.seller.dev` | #48278C | seller account (approved shop) |
| KINAN Warehouse | `warehouse/` (new) | `shop.kinan.warehouse.dev` | #7A3E0B | warehouse or admin staff account |
| KINAN Ship | `ship/` | `shop.kinan.ship.dev` | #10264D | staff account, while the Ship preview is on |
| KINAN Admin | `admin/` | `shop.kinan.admin.dev` | #172923 | staff account (sections by role) |

All five share one backend, `packages/kinan_core` (theme, network, session) and `packages/kinan_device`, and the
design tokens in `design/tokens/kinan-design-tokens.json` (IBM Plex Sans Arabic, Bricolage Grotesque, Instrument Sans).
Each app is its own Flutter project with its own icon, name, sign-in and secure token store, so all five install
side by side and never share a session.

## One email for all five apps (demo only)

The server picks the account that belongs to the app (`src/auth.js`): Shop → the customer account, Seller → the
seller account, Admin / Warehouse / Ship → the staff account (`STAFF_APP`). A customer or seller account can never
sign in to a staff app, and every route still checks its own role on the server. Nobody picks a role at sign-in.

`scripts/demo-seed.js` creates, for one email and password, a customer account, a seller account with an active,
verified shop, and one admin staff account (staff emails are unique; the warehouse and Ship preview routes accept
admin). It adds four products, one paid order with its parcel on the way to the warehouse, and switches the Ship
preview on with sample rates. It refuses to run with `NODE_ENV=production`, a `DATABASE_URL`, on Render, in the
default `data/` folder, or for an owner (Google-only) address, and never changes an account it did not create. The
password comes from `.env.demo` (git-ignored): it is never in the repository or in an APK.

```bash
cp .env.demo.example .env.demo     # put the demo email and password in it
npm run demo                       # seeds, then starts the backend on port 3000 (data in ./data-demo)
```

## Build the five APKs

Needs Flutter 3.50.3 and the Android SDK (API 36).

```bash
npm run build:apks                                   # emulator: the apps reach the computer at http://10.0.2.2:3000
bash scripts/build-apks.sh http://localhost:3000     # USB phone: run `adb reverse tcp:3000 tcp:3000` first
```

Output: `dist/android/KINAN-Shop.apk`, `KINAN-Seller.apk`, `KINAN-Warehouse.apk`, `KINAN-Ship.apk`,
`KINAN-Admin.apk`. These are the `dev` flavor, signed with the debug key (test-signed): for testing only, never for the
stores. Plain HTTP is allowed in the dev flavor only, and only to `10.0.2.2` and `localhost`; staging and prod builds
are HTTPS only and point at `https://kinan.shop`.

## Install

```bash
adb install -r dist/android/KINAN-Shop.apk
adb install -r dist/android/KINAN-Seller.apk
adb install -r dist/android/KINAN-Warehouse.apk
adb install -r dist/android/KINAN-Ship.apk
adb install -r dist/android/KINAN-Admin.apk
```

Or copy the files to the phone and open them (allow "Install unknown apps" for the file manager).

## Main workflow with the demo data

1. Shop: sign in, browse the demo shop's products, see the paid demo order.
2. Warehouse → Scan: scan or type `KNDEMO0001`; the parcel is received and the order becomes ready to ship.
3. Warehouse → Dispatch: record the shipment (carrier + tracking). Shop shows the tracking.
4. Warehouse → Dispatch → Mark delivered (asks first): the seller's earnings for it become payable.
5. Seller and Admin show the order and the earnings.

## What each app has today

| Area | Status |
|---|---|
| Shop: catalogue, search, product page, cart, Stripe checkout, orders and tracking, returns, account and deletion | in the app (existing) |
| Shop: wallet, points, gift cards | not in the app, by the owner's rule (web only) |
| Seller: dashboard, products, orders, earnings, account | in the app (existing) |
| Seller: product import by URL, Taobao connect, withdrawals | on the website |
| Warehouse: dashboard, receive (shelf, weight, quality check, note), quick scan (camera, Bluetooth/USB scanner, typing), duplicate-scan protection, sound and vibration, inventory search, link unmatched parcels, inspection photos, record shipment, combine orders in one box, mark delivered | in the app (new) |
| Warehouse: buy courier labels | on the website (spends money with the courier) |
| Ship: quotes, sample vs live rates, bookings, demo payment, labels and invoices | in the app (existing; preview rules unchanged) |
| Admin: overview, orders, inbox, approvals, returns, requests, money (read-only), staff, settings | in the app (existing) |
| Admin: refunds, supplier payments, payouts | on the website (move money) |
