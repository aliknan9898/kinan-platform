# API for the native apps (Buyer and Seller)

- Base URL: `https://YOUR-DOMAIN`
- All requests and responses are JSON.
- After sign-in, send the token on every request: `Authorization: Bearer <token>`
- Errors: `{ "error": "message" }` with an HTTP status (400 / 401 / 403 / 404 / 409 / 422 / 429 / 502).

## Shared

| Method | Path | Body / response |
|---|---|---|
| POST | `/api/auth/email/start` | `{email, lang?}`: emails a 6-digit code. Only when `SIGNUP_EMAIL_CODE=1` (see `signup_email_code` in `/api/config/public`); then a customer's `/api/auth/register` also needs `code` (428 `email_code_required` without it) |
| POST | `/api/auth/register` | `{role:"buyer"|"seller", email, password, name, shop_name?}` |
| POST | `/api/auth/login` | `{email, password}` → `{token, user}` |
| POST | `/api/auth/logout` | — |
| GET | `/api/me` | Current user |
| GET | `/api/config/public` | `{currency, shipping_flat, payments:"stripe"|"demo"}` |
| POST | `/api/client-error` | `{message, stack?, page?, app?}` → `{ok:true}`. Browser script errors (sent by `assets/common.js`, at most 5 per page view), forwarded to Sentry when `SENTRY_DSN` is set; throttled per visitor, query strings dropped, personal data scrubbed. |

## Buyer app

| Method | Path | Notes |
|---|---|---|
| GET | `/api/catalog?q=&seller_id=&limit=&offset=` | No sign-in needed. Only admin-approved products appear |
| GET | `/api/catalog/:id` | Product details and variants (`skus[].mp_sku_id`, `price`, `in_stock`) |
| POST | `/api/buyer/checkout` | `{items:[{listing_id, mp_sku_id, qty}], shipping_address:{name, phone, country, city, line1, line2?, postal_code?}}` |
| GET | `/api/buyer/orders` | Order list |
| GET | `/api/buyer/orders/:id` | Includes `tracking` once shipped internationally, and `customs` `{cover: all\|part\|none\|unknown, payer: kinan\|customer\|null, estimated, lines[{line_no, covered: true\|false\|null}], paid: {goods, duty, handling, tax, import_fee} or null}` as stored at checkout, in the order's currency (null when cancelled or refunded) |
| POST | `/api/buyer/orders/:id/cancel` | Only before purchasing starts |
| POST | `/api/buyer/orders/:id/demo-pay` | Demo mode only |

**Stripe payment:** the `checkout` response contains `payment.client_secret`. Pass it to the Stripe Mobile SDK (`PaymentSheet`). Do not treat the order as paid based on the app result; the server confirms payment via the Stripe webhook. Then read `/api/buyer/orders/:id`.

Order statuses: `pending_payment` → `paid` → `procuring` → `awaiting_parcels` → `ready_to_ship` → `shipped` → `delivered` (or `cancelled` / `refunded` / `attention`). A human-readable label is in `status_label`.

## Seller app

| Method | Path | Notes |
|---|---|---|
| GET | `/api/seller/me` | Shop and Taobao connection status (`taobao.connected`, `needs_reauth_soon`) |
| PATCH | `/api/seller/me` | `{shop_name?, default_markup_pct?, auto_pay?}` |
| GET | `/api/seller/taobao/connect?return_to=myapp://taobao-connected` | → `{url}`. Open it in the system browser (ASWebAuthenticationSession / Custom Tabs). After connecting, the user is redirected to `return_to` |
| POST | `/api/seller/products/preview` | `{link}` → product with `skus[].cost_cny` and `suggested_price` |
| POST | `/api/seller/products` | `{link, prices:{mp_sku_id: price}, title?, own_images?, images_rights_confirmed?}` — submits for admin review |
| GET | `/api/seller/products` | My products (with `status` and `review`) |
| PATCH | `/api/seller/products/:id` | `{status:"active"|"paused", prices?}` |
| POST | `/api/seller/products/:id/resync` | Refresh cost and stock from Taobao |
| GET | `/api/seller/orders` | My orders (no buyer address) with `purchase.status` and `pay_deadline` |
| POST | `/api/seller/orders/:id/pay` | Submit payment to Taobao from the seller's account |
| POST | `/api/seller/orders/:id/sync` | Refresh status |
| GET | `/api/seller/earnings` | `{pending, payable, paid, entries}` |

**Admin approval (mandatory):** every product a seller imports starts as `pending_review` and does not appear in the buyer app until you approve it in the admin dashboard.

| `status` | Meaning in the seller app |
|---|---|
| `pending_review` | Awaiting admin approval |
| `active` | Live for buyers |
| `paused` | Paused by the seller (can switch back to `active` without new approval) |
| `rejected` | Rejected — reason in `review.reason`; the seller can edit and resubmit |
| `unavailable` | No longer available on Taobao |

Price changes don't need re-approval. Changing the title or photos sends the product back to `pending_review`. A seller trying to activate an unapproved product gets 409.

**Compliance note:** products with `item_type = WITHOUT_MATERIAL` come without photos. Never show Taobao photos for them; let the seller upload their own (`own_images`) and confirm they own the rights.

## Seller deep link
Register a URL scheme in the app (e.g. `myseller://`) and pass it as `return_to`. The server accepts any custom scheme and rejects `javascript:` and `data:`.


## Kinan Shop additions
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/shops` | public | Active shops with at least one live product |
| GET | `/api/shops/:id` | public | One shop, incl. `return_policy` and `sold` (units in paid orders; left out below 10) |
| GET | `/api/catalog?sort=new\|price_asc\|price_desc&min_price=&max_price=&seller_id=&q=` | public | Filters and sorting |
| GET | `/api/buyer/wallet` | buyer | `{ balance, entries[] }` |
| POST | `/api/buyer/orders/:id/pay-wallet` | buyer | Pays the whole order from the wallet |
| GET/POST | `/api/buyer/requests` | buyer | `{ link, note, qty }` — request a Taobao item that isn't listed |
| PATCH | `/api/seller/me` | seller | Also accepts `logo` (data URL ≤ 200 KB), `description`, `return_policy` |
| GET | `/api/admin/customers?q=&sort=newest\|oldest\|name\|balance\|orders\|last_order&page=` | admin, finance, support | `{ currency, total, page, pages, items[] }`, 50 a page. `q` finds the Kinan ID, name, email or phone |
| GET | `/api/admin/customers/:id` | admin, finance, support | One customer's card: Kinan ID, details, wallet, latest orders, addresses. Read only |
| GET/POST | `/api/admin/wallet/:userId` | admin | POST `{ amount, reason }` — negative to deduct |
| GET | `/api/admin/requests` · PATCH `/api/admin/requests/:id` | admin | `{ status: new\|quoted\|listed\|declined, reply, quote, listing_id }` |
| GET | `/api/admin/taxes` | admin | Import duty and tax profile of every market (`vat`, `duty`, `duty_free_upto`, `flat_line`, `fee_line`, `fee_parcel`, `status`: verified / estimated / override) and the pricing rules (net margin: `ae_net_margin_pct` 10% for AliExpress, `net_margin_pct` 5% for other suppliers) |
| PUT | `/api/admin/taxes/:cc` | admin | Override one country's profile, numbers in the sale currency: `{ vat, duty, duty_free_upto, flat_line, flat_line_upto, fee_line, fee_parcel }`, or `{ remove: true }` |

`POST /api/shipping/quote` also returns, for Kinan's own supplier products, `taxes_included: true` (duty and tax of the
country are in the item prices), `consolidation_saving` (what grouping the cart into its real parcels saves; taken off the
total) and `parcels`. `taxes_included` is about the whole cart: it is left out when any item is not covered. `import_cover`
(`all`, `part`, `none`, `unknown`) says how much of the cart is covered, `import_not_covered` lists the indexes of the other items. A parcel that crosses a value threshold adds the difference to `import_fee`.

## Native app additions (Kinan Shop iOS / Android)
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/buyer/checkout` + header `Idempotency-Key: <8–100 chars>` | buyer | Same key from the same customer within 24 h returns the same order (no second order or charge). Same key with a different cart → 409 |
| POST | `/api/auth/phone/verify` | public | Now also returns `token` (Bearer for the apps). `app:"ship"` records no shop terms |
| POST | `/api/auth/phone/start` | public | `{phone, lang?, channel?}`. `channel:"whatsapp"` sends the code on WhatsApp; only while `whatsapp_signin` in `/api/config/public` is true |
| POST | `/api/reports` | public | `{kind: review\|product\|reel\|assistant, id, reason: offensive\|sexual\|illegal\|misleading\|spam\|other, note?, text?}` → `{ok:true}`. `id` is the review id or the product id (a reel is its product); an assistant answer has no id and sends `text`. Opens a task for the team, due in 24 h; 10 reports per visitor every 10 minutes |
| GET | `/auth/google`, `/auth/facebook`, `/auth/apple` | public | Browser sign-in. An app adds `app` and a PKCE `challenge`, and gets a one-time code for `POST /api/auth/google/handoff`. `app_signin` in `/api/config/public` lists the apps each provider is set up for |
| PATCH | `/api/buyer/profile` | buyer | `{name?, lang?: en\|ar\|fr\|de\|it\|es}` |
| POST | `/api/buyer/password` | buyer | `{current, password}` — signs out every other session |
| GET | `/api/buyer/account/delete` | buyer | `{open_orders[], open_returns, wallet_balance, currency, needs_password, can_delete}` |
| POST | `/api/buyer/account/delete` | buyer | `{confirm:"DELETE", password?, forfeit_wallet?}`. No password on the account → the session must be < 15 min old. Errors carry `code`: `bad_password`, `reauth`, `open_orders`, `open_returns`, `wallet_balance`. Orders and invoices are kept, personal data removed |
| GET | `/api/buyer/cart` | buyer | `{items[], changed_at}` — the cart saved with `PUT /api/buyer/cart` |
| POST | `/api/push/devices` | signed in | `{token: "ExponentPushToken[…]", platform: ios\|android, app_version?}` |
| DELETE | `/api/push/devices` | signed in | `{token}` — call before signing out |
| GET | `/api/notifications?app=` | signed in | The bell of one app (`shop`, `seller`, `ship`, `reels`, `warehouse`): `{unread, items: [{id, title, title_ar, body, body_ar, url, announcement, is_read, created_at}]}` |
| POST | `/api/notifications/read` | signed in | `{app, id?}` — without `id`, everything in this app |
| GET / POST | `/api/admin/broadcasts` | admin | Messages written in Admin. POST `{apps[], title, title_ar, body, body_ar, url?, lang?, email?, send_at? (Malta time), request_id?}` |
| DELETE | `/api/admin/broadcasts/:id` | admin | Cancel a scheduled one, or remove a sent one from the inboxes |

- Variant ids in buyer views are public ids (`v_…`); every buyer route accepts them and the old ids.
- `direct[].state` in orders: `ordering | preparing | shipped | delivered | review` (use it instead of `status`).
- `GET /api/catalog/:id/delivery` gives `known: true` with `basis: GB|EU` when delivery to that market was measured.
- `X-Kinan-Lang` accepts en, ar, fr, de, it, es. Messages not yet translated arrive in English.
- Image search, the assistant and other light limits count per signed-in account (per IP when signed out).

## App API v1 (`/api/v1`, KINAN Shop Flutter app)
Stable contract for the app over the existing services (`src/routes/mobileV1.js`). Money is an integer in minor units
next to its ISO currency (`fee_minor` + `currency`). Errors as everywhere: `{error, code?}`.

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/api/v1/checkout/estimate-shipping` | public | `{items[{listing_id, mp_sku_id, qty}], country_code, currency?}` → `{country_code, currency, fee_minor, import_fee_minor, taxes_included, ddp, import_cover, included{duty_minor, handling_minor, tax_minor}?, display{currency, rate, fee_minor}, delivery_window{min_days, max_days, unit: calendar_days\|business_days}?, groups[], note?}`. Same fee as `/api/shipping/quote`. `unit` follows `DELIVERY_DAYS_UNIT` (`business` → business days; default calendar days). |
| GET | `/api/v1/orders/:id/tracking` | buyer (own) | `{order_id, status, status_label, placed_at, delivery_window?, consolidation{group_code, status, parcels_expected, parcels_arrived, package_status}?, shipments[{source: consolidated\|warehouse\|direct, carrier: EUB\|SFC\|4PX\|OTHER, carrier_name, tracking_number, url, stage, events[{at, text, place}]}]}`. `consolidation` is null without the ERP. |
| POST | `/api/v1/rma/uploads` | buyer (own order) | `{order_id, files[{content_type, size_bytes}]}` (1–6; images jpeg/png/webp/heic ≤ 10 MB, videos mp4/mov/webm ≤ 50 MB) → `{uploads[{method:"PUT", upload_url, headers, evidence_url, expires_at}]}`. The phone PUTs straight to private R2 (15 min, type and size signed). 503 `UPLOADS_UNAVAILABLE` until `RMA_R2_BUCKET` + R2 keys are set. ≤ 30 slots per order per day. |
| POST | `/api/v1/rma` | buyer (own order) | `{order_id, type: DAMAGED_DEFECTIVE\|CHANGE_OF_MIND, evidence_urls[], lines?, note?}`; each evidence URL must be the caller's slot for that order (24 h) and uploaded (`RMA_BAD_EVIDENCE` / `RMA_EVIDENCE_MISSING`, 422). Returns the app view of the return: store-credit offers are not included (card refunds only). 503 `RMA_UNAVAILABLE` until the ERP returns engine is present and `ERP_ENABLED=1`. |
| GET | `/api/v1/rma` | buyer | `{returns[]}`, same view. |
| GET | `/api/v1/rma/evidence/:id.:ext` | staff, warehouse | 302 to a 5-minute read link on the private bucket. |

## Kinan Ship (preview)

The API answers 404 to customers (the page `/ship` says "opening soon"). Open to signed-in staff while the preview is on in Admin → Kinan Ship. Details: `docs/KINAN_SHIP.md`.

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/ship/config` | staff preview | `{demo, currency, limits, countries[[code, en, ar]]}` |
| GET | `/api/ship/warehouses` | staff preview | `{warehouses[{name, country, recipient, line1, line2, city, region, postal_code, phone}]}`: every warehouse for an admin, the open ones with the Kinan ID for a customer, none for a visitor. |
| POST | `/api/ship/quotes` | staff preview, rate limited | `{from{country, city, postal_code?}, to{…}, parcels[{weight_kg, length_cm, width_cm, height_cm}], goods{value (EUR), description, items?}}` (`goods` required on customs routes) → `{demo, currency, chargeable_kg, incoterm: "DDP", door_to_door: true, customs_expected, partial, options[{id, carrier, service, shipping_minor, duties_taxes_minor, price_minor, duties_estimated, incoterm, door_to_door, days_min, days_max, pickup, tracked, cheapest, fastest}]}`. Door-to-door DDP offers only (`docs/KINAN_SHIP.md`). 400 carries `details{field: message}`; 503 when no carrier answered. |
| GET | `/api/admin/ship` | admin | Settings, carrier services with `on`, countries. |
| POST | `/api/admin/ship` | admin, audited | Any of `{preview, margin_pct (0–100), min_profit_minor (0–10000), ddp_fee_minor (0–10000), disabled[service id]}`; returns the same view (also `carriers[{id, name, connected, missing}]`, `ddp{eu_ioss, uk_vat}`). |
| POST | `/api/admin/ship/check` | admin | Same body as `/api/ship/quotes`; each option also has `cost_minor`, `profit_minor`, `ddp_fee_minor`, `duty_minor`, `tax_minor`, `fees_minor`; plus `excluded{switched_off, not_door_to_door, not_ddp}` and `prepaid_scheme`. |
| POST | `/api/ship/bookings` | preview, rate limited, optional user | `{quote_id, option_id, lang?: ar|en, sender{name, phone, email, line1, line2?, postal_code}, receiver{…}, accept_terms: true, no_prohibited: true}` → `{ref, token, status, price_minor, pay_url?, demo}`. 400 `details`, 410 quote expired, 409 demo quote with live payments, 502 payment session failed. |
| GET | `/api/ship/bookings/:ref?t=` | token | Booking view: `status`, `status_label`, offer, route, `tracking[]`, `events[]`, `pay_url?`. 404 for a wrong token. |
| POST | `/api/ship/bookings/:ref/demo-pay` | token, demo payments only | `{t}` → marks paid. |
| GET | `/api/ship/bookings/:ref/label?t=&n=` | token | 302 to the carrier label, or the stored DHL label PDF. |
| GET | `/api/ship/bookings/:ref/invoice?t=&lang=ar\|en` | token, once paid | Invoice PDF in one language (default: the booking's `lang`, else English). 409 before payment. |
| GET, POST | `/api/ship/services` | signed in, preview | Services on stored parcels: `{open, prices{inspection, combine}, jobs[]}`. POST `{service: inspection\|combine, parcel_ids[], price_minor, note?}` → request with `pay_url`. 409 when closed, held or the price changed. |
| GET | `/api/ship/services/:id`, `/api/ship/services/:id/photos/:n` | its customer | One request (asks Stripe about a payment), or one inspection photo. |
| POST | `/api/ship/services/:id/decision`, `/cancel`, `/demo-pay` | its customer | `{ok, revision, note?}` on the photos; cancel (paid: our team refunds); demo payments only. |
| POST | `/api/warehouse/orders/:id/label` | warehouse | Buys one courier label and ships the order. 502 when the courier gave no clear answer: the order then has `label_purchase` in the overview, and no other label is bought until it is checked. |
| POST | `/api/warehouse/shipments/:id/duties` | warehouse | `{duties_paid_by: kinan\|customer\|unknown}`: who pays import duty and tax of a box that has left. `/ship` and `/label` take the same optional field. Shown to the customer as `customs.payer`. |
| POST | `/api/warehouse/orders/:id/label/not-booked` | warehouse | A person checked with the courier that nothing is booked; a label can be bought again. If it is booked, send its number to `/api/warehouse/orders/:id/ship`. |
| POST | `/api/warehouse/services/:id/photos`, `/api/warehouse/services/:id/combine` | warehouse | `{images[]}` (1–6) or `{weight_g, location?}`, for a paid request. |
| GET, POST | `/api/admin/ship/services` | admin | Prices in cents (`null` = not offered), `open`, `repack_required`, and the requests. |
| POST | `/api/admin/ship/services/:id/refund`, `/api/admin/ship/services/:id/settle` | admin | Cancel with a full refund; `{action: close\|keep}`. |
| GET | `/api/admin/ship/bookings/:id/invoice?lang=` | admin | Same invoice PDF. |
| GET | `/api/admin/ship/bookings?status=` | admin | Bookings with sender, receiver, goods, history. |
| POST | `/api/admin/orders/:id/settle-shipping` | admin, finance | `{weight_g}`: settles a dispatched order whose shipping settlement waits for a person (missing or implausible weight, or repeated errors) → `{id, result, diff}`; 409 when nothing is open |
| POST | `/api/admin/ship/bookings/:id/book` | admin (recorded in history) | `{auto: true}` (DHL Express with `DHL_LABELS=1`, EasyPost with `EASYPOST_LABELS=1`, or Sendcloud with `SENDCLOUD_LABELS=1` and `hs_code` across a customs border, by the chosen offer) or, booked by hand, `{tracking, label_url?, label_pdf?, cost_minor?, incoterm?}`. A booking in `attention` can be booked by hand too: `incoterm` is then required and must be the one the customer accepted. Refused once a refund was started. |
| GET | `/api/admin/ship/bookings/:id/label?n=` | admin | Label (302 to a link, or the stored PDF). |
| GET | `/api/admin/ship/bookings/:id/customs-invoice` | admin | DHL commercial invoice PDF of a DHL booking. 404 when there is none. |
| GET | `/api/admin/ship/easypost-check` | admin | EasyPost connection check (sample DDP rates; nothing bought). |
| GET | `/api/admin/ship/readiness` | admin | Go-live checklist `{ready, items[{id, state: ok\|todo\|info, …}]}`; no keys or account numbers. |
| POST | `/api/admin/ship/readiness/check` | admin | Runs the DHL and EasyPost checks (sample rates only), returns the checklist. |
| POST | `/api/admin/ship/bookings/:id/delivered` | admin (recorded in history) | Marks delivered. |
| POST | `/api/admin/ship/bookings/:id/cancel` | admin (recorded in history) | `{reason, checked_carrier?}`; refunds when paid. |

## Shipping carriers (page `/carriers`)

Global carrier directory (78 express, postal, e-commerce and regional carriers across 7 regions) used by the public page `/carriers` (aliases `/shipping-carriers`). Source: `src/services/carriers/catalog.js`.

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/api/carriers` | public, rate limited | Query `region`, `type`, `q`. → `{carriers[{key, name, name_ar, region, type, countries, website, services[tracking/rates/labels/consolidation]}], total, regions, types, live_tracking}`. `services` reflects the integrations configured now. |
| GET | `/api/carriers/detect?number=` | public, rate limited | → `{number, candidates[{key, name, name_ar, confidence(high/medium/low/fallback), reason, url}]}`; UPU S10 numbers (check digit verified) go to the destination postal operator; the last candidate is always 17TRACK auto-detection. 400 for anything but 4–40 letters/digits. |
| GET | `/api/admin/carriers` | admin | Integrations (17TRACK, EasyPost, DHL, Aramex, SFC/4PX) with `connected` and the names of missing settings — never their values. |

Settings: `TRACK17_API_KEY` (live tracking, 3,000+ carriers), `EASYPOST_API_KEY` (rates from every carrier enabled in the EasyPost account — FedEx, UPS, USPS, DPD, Canada Post…), `EASYPOST_LABELS=1` (also buy EasyPost labels from the warehouse screen; a production key charges the account). DHL and Aramex keep their own settings (`/api/warehouse/couriers`). EasyPost rates appear in `POST /api/warehouse/orders/:id/rates` with `carrier: "easypost"`, `carrier_label` = the real carrier and `via: "EasyPost"`.

## Product imports (admin)

`GET /api/admin/imports/live`, `GET /api/admin/imports/stream` (server-sent events) and the `auto` / `slug` options of
`POST /api/admin/brand-shops`: see `docs/IMPORT_ENGINE.md`.

## Partner API (B2B, server-to-server)

Self-service: shops apply at `/partners` (`POST /api/partner/apply`, `GET /api/partner/info`); admins review under
`/api/admin/partners/applications` (`…/:id/approve`, `…/:id/reject`); approval emails a one-time link that calls
`POST /api/partner/keys/reveal`. Admins offer products to live partners with `POST /api/admin/partners/products/:id/publication`.
Partners pick products with `/api/partner/v1/selections` (by link or id) and download CSV files for Shopify, WooCommerce
or any platform from `/api/partner/v1/selections/export`.

Approved partner stores use `/api/partner/v1` with their own store keys (`Authorization: Bearer knp_test_…`), not Buyer
or Seller sessions. Contract: `docs/partner-api/openapi.json` (also `GET /api/partner/v1/openapi.json`); quickstart:
`docs/partner-api/README.md`; status and limits: `docs/partner-api/STATUS.md`. Batch 1 is the catalogue; Batch 2 quotes
and orders; Batch 3 shipments, cancellations, returns, documents, signed webhooks and a sandbox simulator. Everything after
the catalogue is sandbox only and needs `PARTNER_ORDERS_ENABLED=1` plus PostgreSQL.
Admin management lives under `/api/admin/partners…` (admin role only, audited), including
`POST /api/admin/partners/orders/:id/simulate`, `…/cancellations/:id/decide`, `…/returns/:id/decide` and
`…/webhooks/deliveries/:id/replay`. Batch 4 adds the KINAN-run Shopify connector (`docs/partner-api/SHOPIFY_RUNBOOK.md`):
Shopify calls `GET /api/partner/connect/shopify/callback` and `POST /api/partner/connect/shopify/webhooks`; admin routes
are under `/api/admin/partners/connections…` and `/api/admin/partners/stores/:id/shopify/…`. The WooCommerce connector
(`docs/partner-api/WOOCOMMERCE_RUNBOOK.md`) adds `POST /api/partner/connect/woocommerce/callback`, `GET …/return`,
`POST …/webhooks/:connection` and the admin routes `/api/admin/partners/stores/:id/woocommerce/{connect,keys}`.

## Live prices only

Admin → Shipping has two switches, both off by default (`live_only`, `live_warehouse` in `PUT /api/admin/settings/shipping`; `src/services/livePrices.js`).

- `live_only`: supplier cost, stock and shipping must have been confirmed within 10 minutes when an order is placed. Fixed fallbacks are refused.
- `live_warehouse`: only a carrier's live rate (SFC) from the China warehouse; zone and country prices are refused.

`POST /api/shipping/quote` and checkout then answer 409 `LIVE_PRICE_UNAVAILABLE` or `NO_DELIVERY_METHOD`. NextSmartShip has no rate request before an order exists, so it cannot be the live source. Prices on product lists stay estimates; the cart and checkout ask again.
