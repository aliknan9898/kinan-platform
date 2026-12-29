# Kinan — multi-seller marketplace powered by Taobao

**Owner:** Ali Almadhoun Mohammed Kinan · © 2026, all rights reserved. Proprietary software — see [LICENSE](LICENSE). Not open source.

One server powers six interfaces, all in English and installable on phones as apps (PWA):

| Interface | User | Status |
|---|---|---|
| Kinan Shop `/` | Customers: browse all shops, search and filter, one cart across sellers, pay (card or wallet), 6-stage tracking, wallet, item requests | Built |
| Seller Center `/seller` | Merchants: connect Taobao, import and edit products, pay purchase orders, earnings | Built |
| Admin dashboard `/admin` | You | Built |
| Warehouse site `/warehouse` | China warehouse staff | Built |
| KINAN Reels `/reels` | Customers: products as short reels, same account and cart as the shop | Built |
| Kinan Ship `/ship` | Anyone sending a parcel: compare delivery prices and speed | Staff preview with example prices, managed in Admin → Kinan Ship, closed to customers (`docs/KINAN_SHIP.md`) |

Each site is a responsive web app with its own manifest and icon, so it can be added to a phone's home screen and runs full-screen like a native app. Each also has a native Android and iOS app (Flutter) on the same API (`docs/API.md`): `mobile/` (Shop), `seller/`, `ship/`, `admin/`, `warehouse/`, `reels/`. None is published in a store yet.

**Phone apps:** [apps and ids](docs/apps/APPS_MATRIX.md) · [build](docs/apps/BUILD_GUIDE.md) · [deploy](docs/apps/DEPLOYMENT_GUIDE.md) · [test report](docs/apps/TEST_REPORT.md) · [audit](docs/apps/PROJECT_AUDIT.md) · [plan](docs/apps/IMPLEMENTATION_PLAN.md) · [fixes](docs/apps/BUG_FIXES.md) · [changes](CHANGELOG.md)

```bash
cp .env.example .env   # fill in the values
npm test               # end-to-end test of the full flow
npm start
```
Node.js 22, no framework. Three packages: `pg` (PostgreSQL), `sharp` (images) and `swagger-ui-dist` (API documentation page).

**Where things are:** the code map is in [GEMINI.md](GEMINI.md), every document is listed in [docs/README.md](docs/README.md).

## How it works

1. A **seller** signs up, you approve them in the admin dashboard, and they connect **their own** Distribution Platform account.
2. In the seller app they paste a Taobao link and set a sale price; the product is submitted **for review**.
3. **You approve or reject it in the admin dashboard** (you see cost and margin per variant). Only approved products appear in the buyer app.
4. A **buyer** orders and pays the platform via Stripe.
5. The server creates a Taobao purchase order **with the seller's account**, channel `PANAMA_DG`, shipped to your warehouse.
6. The seller pays Taobao from their app (or automatically if `auto_pay` is on).
7. When Taobao ships, parcels appear as "Expected" in the warehouse. Staff scan the tracking number, inspect, and shelve.
8. When all parcels arrive, the order becomes "Ready to ship"; it is shipped internationally and the buyer sees the tracking number.
9. After delivery, the seller's net (price minus your commission) becomes payable.

## What the system protects

- The buyer's address never reaches the Taobao merchant or the seller; they only see the warehouse address.
- Buyers never see cost or Taobao IDs.
- Photos of `WITHOUT_MATERIAL` items are never copied; sellers upload their own.
- Taobao and Stripe message signatures are verified on the raw body.
- No duplicate orders: `outer_purchase_id` is saved before the API call.
- Passwords hashed with scrypt; Bearer sessions for apps, HttpOnly cookies for the sites; sign-in attempts are rate-limited.

## Sign in with Google
Customers (Kinan Shop) and sellers (Seller Center) can tap **Continue with Google**. The button appears once these are set:

1. Google Cloud Console → APIs & Services → **OAuth consent screen**: app name *Kinan*, support email, scopes `email`, `profile`, `openid`; publish the app.
2. **Credentials → Create credentials → OAuth client ID → Web application**. Authorized redirect URI: `PUBLIC_BASE_URL/auth/google/callback` (e.g. `https://kinan.shop/auth/google/callback`).
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on the server.

A Google account with the same email as an existing customer or seller is linked to it. New Google sellers start as *pending* until you approve them. The admin dashboard accepts Google only for addresses in `ADMIN_EMAIL` or `ADMIN_GOOGLE_EMAILS` (comma-separated); everyone else is refused. Warehouse staff use email and password.

## AliExpress (second source, ships direct)
Sellers can add products from **Taobao** (→ China warehouse → customer) or **AliExpress** (→ straight to the customer). One cart can mix both; the customer sees two deliveries.

- **Manual mode (default):** sellers add AliExpress products by hand. When one sells, the admin order shows *Open on AliExpress* and the customer's address to copy; you order it, then enter the AliExpress order number, the tracking number, and finally *Mark delivered*.
- **API mode:** set `ALIEXPRESS_APP_KEY` / `ALIEXPRESS_APP_SECRET` (an approved app on openservice.aliexpress.com with the Dropshipping APIs; callback `PUBLIC_BASE_URL/oauth/aliexpress/callback`), then *Connect AliExpress account* on the admin Overview. Sellers can then import by link, and paid orders are placed with the customer's address automatically (`aliexpress.ds.order.create`); status and tracking sync every few minutes. You still pay each order in your AliExpress account. API names are in `src/aliexpress/client.js`, marked VERIFY.
- Earnings: for items Kinan buys itself (AliExpress, manual Taobao), the purchase cost is deducted from the seller's earnings with the commission.

## Kinan Shop ↔ Seller Center ↔ Admin
- **Seller Center → Shop:** the seller's logo, description and return policy (Settings) appear on their shop page and products. Only products the admin approved are shown.
- **Admin → Shop:** wallet credits/deductions (Users → Adjust) appear in the customer's wallet with the reason; replies and prices for item requests (Item requests tab) appear on the customer's request page.
- **Shop → Admin:** new item requests raise an alert on the Overview.
- Wallet refunds: orders paid from the wallet are refunded to the wallet when cancelled.

## Data, email and money

- **Database:** set `DATABASE_URL` and everything is stored in PostgreSQL (table `kinan_docs`; loaded at start-up, written in the background). Without it, data is kept in JSON files in `DATA_DIR`, which is lost on every Render restart.
- **Photos:** uploaded product photos and shop logos are served as cacheable links (`/img/...`) instead of being sent inside every page.
- **Email:** with `BREVO_API_KEY` + `MAIL_FROM` customers get order, shipping and delivery emails, sellers get new-order, approval and payout emails, and everyone can reset their password. Without it, emails are logged (Admin → API `/api/admin/mail`) and the admin can create reset links from **Users → Reset link**.
- **Withdrawals:** sellers request a withdrawal (IBAN, Wise or PayPal) from Earnings; the admin pays it by hand and records it in **Withdrawals**.
- **Returns:** customers request a return within `RETURN_DAYS` of delivery; the admin approves, rejects or refunds (wallet or card) in **Returns**, optionally charging the seller.
- **Shipping:** priced by weight and destination zone (Admin → **Shipping**). AliExpress items are not charged. When the warehouse ships with the real weight, overpayments are credited to the customer's wallet; underpayments become an amount due on the order.
- **Categories:** sellers choose a category; Kinan Shop can be browsed by category.
- **Language:** every page and app follows the phone's language: Arabic (right-to-left), English, French, German, Italian or Spanish, otherwise English. It can be changed only in Settings: Shop → Account, Seller Center → Settings, Admin → Settings, Reels settings, and the Settings button of the warehouse, Kinan Ship and partner pages. The choice is shared by all pages on the device; no header or menu shows a language switch.

## Operations

- **Staff roles** (Admin → Users): *Procurement* buys orders and answers item requests; *Warehouse* uses the warehouse app; *Finance* handles withdrawals, refunds, wallets and reports; *Support* sees orders, returns and requests and can send password links to customers. Every API route checks the role.
- **Reports** (Admin → Reports): profit & loss for any period (revenue − seller earnings − goods Kinan bought − courier costs − refunds/credits), best sellers, sellers, countries, CSV export. Test payments are left out unless ticked. Enter the courier cost when shipping so profit is right.
- **Couriers:** every tracking number gets a "Track parcel" link (DHL, Aramex, FedEx, UPS, SMSA, Cainiao, YunExpress, 4PX, others via 17TRACK). With DHL / Aramex credentials the warehouse can compare live prices, book, and print the label in one step (`src/services/couriers.js`, fields marked VERIFY).
- **Barcode scanning:** the warehouse app reads barcodes with the phone camera (Chrome on Android); Bluetooth/USB scanners work everywhere.
- **Price sync:** Taobao and AliExpress costs refresh every 6 hours. Options that would sell below cost are flagged to the seller and admin; AliExpress ones are paused automatically.
- **Share links:** `/p/<product>` and `/s/<shop>` show a photo, name and price when shared on WhatsApp, Instagram, Facebook or X.
- **Custom domain:** add it in Render → kinan → Settings → Custom Domains, set `PUBLIC_BASE_URL` to it, and add `https://<domain>/auth/google/callback` to the Google OAuth client.

## Before production

- **Database:** set `DATABASE_URL` (PostgreSQL). The free Render database expires after 30 days — upgrade it before then.
- **Seller payouts:** the ledger calculates what each seller is owed. Transfers go through **Stripe Connect** (one account per merchant) or PayPal once their keys are set (`src/services/payouts.js`); otherwise the admin pays by hand and records it.
- **Taobao field names:** some aren't documented in the guides provided; they're all in `src/taobao/apis.js`, marked VERIFY.
- **Taobao after-sales:** customer returns and refunds are built (see *Returns* above); claiming the money back from the Taobao merchant through the API is not. The endpoints are listed in the Taobao manual §6.1.4.
- **Authorization policy:** your app type must allow multiple users to authorize it ("Allow logged-in users"); check the maximum number of sellers allowed.
- **HTTPS certificate:** OV or EV for the Taobao message webhook URL.

## Native store apps
Six Flutter apps live in this repository (see *Phone apps* above), on the API in `docs/API.md`. The web apps also work on phones via "Add to Home Screen".

## Card payments on the store
Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `STRIPE_PUBLISHABLE_KEY`. Without them the store runs in test mode with a "Pay (test)" button.

- **Webhook**: at start-up the server makes sure `https://<site>/webhooks/stripe` exists and receives `payment_intent.succeeded`,
  `charge.dispute.created`, `charge.dispute.closed` and `charge.refunded`. It creates the endpoint when there is none and
  only adds missing events to an existing one; it never deletes an endpoint. Set `STRIPE_WEBHOOK_SECRET` to the endpoint's
  signing secret (Stripe Dashboard → Developers → Webhooks) so every server instance verifies with the same secret; the log
  says so when it is missing.
- **Chargebacks**: a dispute puts the order's seller earnings on hold (`on_hold_dispute`, shown to the seller as on hold);
  won releases them, lost keeps them held (`dispute_lost`) for Kinan to decide. Kinan is alerted on Telegram.
- **Refunds made in the Stripe Dashboard** are recorded on the order (`card_refunded`) and alerted; earnings and stock are
  then adjusted by hand in the admin.
- **Seller payouts with Stripe Connect** are sent in `STRIPE_PAYOUT_CURRENCY`, by default the Stripe account's own currency
  (its balance currency, GBP for the UK account).
- Stripe errors other than card problems are logged and shown to customers as a plain "try again later".

## Legal pages
`/terms` (buyers), `/seller-terms`, `/privacy`, `/legal` (legal notice). They are filled from these settings, so update them once the company is registered:

| Variable | Example |
|---|---|
| `OPERATOR_NAME` | `KINAN COMMERCE LTD` |
| `TRADING_NAME` | `Kinan` |
| `OPERATOR_COUNTRY` | `United Kingdom` |
| `OPERATOR_REGISTERED_IN` | `England and Wales` |
| `OPERATOR_ADDRESS` | 71-75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom |
| `COMPANY_NUMBER` | `17613327` |
| `VAT_NUMBER` | Set only when a VAT registration number has been issued |
| `CONTACT_EMAIL` | Public support / legal contact address |

## Ownership
Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. See `LICENSE` and `NOTICE`.
