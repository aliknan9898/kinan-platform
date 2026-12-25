# ERP / logistics core (branch `feat/integrated-erp-logistics`)

Status: **not wired into the app.** Nothing in `src/server.js`, the Stripe webhook or checkout calls these modules,
and nothing runs at start-up. Turning it on needs owner approval (see "Enabling").

## Modules (`src/erp/`)
| File | Purpose |
|---|---|
| `migrations/00N_*.sql` (+ `.down.sql`) | Additive, idempotent PostgreSQL schema. Rollbacks are owner-only. |
| `pg.js` | Migration runner + `tx()`. Off unless `ERP_ENABLED=1`. Advisory lock; SHA-256 checksum per file; refuses an applied file that changed. |
| `calc.js` | Pure, exact (BigInt) arithmetic: volumetric / chargeable weight, package quote, USD→GBP, penny-exact allocation. |
| `consolidation.js` | Group lifecycle: `joinGroup` → `registerParcel` → `recordArrival` → `advance`/`sweep` → `packGroup` → `markDispatched`. |
| `ledger.js` | Double-entry postings in GBP: `post` (idempotent per key), `reverse`, `balances`. |

All service functions take a pg client already inside a transaction (`erp.tx(c => ...)`) and are safe to retry.

## Rules worth knowing
- Orders and users stay in `kinan_docs`; ERP tables reference them by text id (`ord_…`, `usr_…`), without foreign keys.
- One `COLLECTING` group per customer + address fingerprint (recipient name included). Closed windows do not block new groups.
- Chargeable weight = max(actual, L×W×H/divisor) rounded **up** to the rate card's weight step.
- Box fee (`consolidation_box_fee_usd`) applies only when 2+ parcels are merged. `repack_total_fee_usd` stores repack fees + box fee.
- Logistics cost is split over the group's orders by the grams each order's parcels weighed (largest remainder, whole pennies).
- Ledger: the database rejects unbalanced groups at COMMIT and any UPDATE/DELETE/TRUNCATE. Correct with `reverse()`.

## Tests
```bash
node --test test/erp-calc.test.js                       # pure, always runs
KINAN_TEST_PG=1 node --test test/erp-migrations.test.js test/erp-services.test.js   # local kinan_test database
```

## Enabling (owner approval required, per action)
1. Set `ERP_ENABLED=1` on Render (applies migrations on first use).
2. Load real SFC / 4PX rate cards and packaging stock.
3. Wire `joinGroup` / ledger posting into the paid-order path, and `sweep` into the scheduled jobs.

## Accounting engine (`src/services/money/ledgerService.js`)
Each posting = a pure `build*Lines()` (exact GBP pennies, balanced by construction) + `post*()` (idempotent write).

| Hook | Debit | Credit | Idempotency key |
|---|---|---|---|
| `postCustomerOrderPaid` | STRIPE_CLEARING (net), STRIPE_FEES | SALES_REVENUE, SHIPPING_COLLECTED | `stripe:<pi>:paid` |
| `postChinaProcurement` | COGS_SUPPLIER (CNH) | WORLDFIRST_CNH_WALLET (CNH) | `procurement:<platform>:<ref>` |
| `postTreasuryTransfer` | target wallet, BANK_FEES, FX_GAIN_LOSS (loss) | WISE_<GBP/EUR/USD>, FX_GAIN_LOSS (gain) | `treasury:<transfer_id>` |
| `postLogisticsAndRepackCost` | SHIPPING_EXPENSE_DDP, REPACKAGING_EXPENSE, PACKAGING_MATERIALS_EXPENSE | CARRIER_PREPAID_USD | `logistics:<package id>` |

- Stripe fee: read from the charge's BalanceTransaction (`stripe.retrieveBalanceTransaction`, read-only). Call
  `resolveStripeSettlement()` **before** opening the DB transaction. Missing permission or not yet settled → fallback
  fee (`ERP_STRIPE_FALLBACK_FEE_PCT` 3.25 + `ERP_STRIPE_FALLBACK_FEE_FIXED_GBP` 0.20), a warning, and `[ESTIMATED]`
  in the description. Network/5xx errors are thrown so the caller retries.
- Procurement is refused unless `reserveAutoPay()` gave AUTO_APPROVED or the owner APPROVED it (`decideProcurement`),
  and never above the approved CNH amount. Caps: `ERP_AUTOPAY_MAX_CNH` 1400, `ERP_AUTOPAY_MAX_GBP` 150,
  `ERP_AUTOPAY_DAILY_CAP_CNH` 7000 (Europe/London day; serialised by an advisory lock).
- Treasury spread over `ERP_MAX_FX_SPREAD_PCT` (5%) is refused unless `allow_large_spread`.
- `checkLowBalances()`: alert when a wallet's balance (own currency) < its average daily spend over the last 3 days.
- `getOrderTrueProfitability()` reads view `erp_order_profitability` (migration 005).

## Repackaging and checkout shipping (`src/services/shipping/repackAndVolumetricEngine.js`)
- `calculateChargeableWeight({ lengthCm, widthCm, heightCm, actualWeightKg, divisor = 8000, stepKg = 0.05 })`:
  `ceil(max(actual, L×W×H/divisor) / step) × step`, computed in whole grams (no float noise such as 0.15000000000000002).
- `optimizeRepackaging(items, { catalog, rateCard, parcelCount, includeCard, includeSticker, fxUsdToGbp })`:
  supplier packaging stripped (volume × 0.78; each side × ∛0.78), +10% wrap buffer, rotation allowed; picks the
  cheapest of PKG-KINAN-BAG-M / BOX-S / BOX-L that fits by size, volume and max weight; +0.18 kg tare; adds
  PKG-KINAN-CARD and PKG-KINAN-STICKER unless disabled. Cost USD = base + chargeable × per_kg + repack (+ box fee
  for 2+ parcels) + branded packaging. Volumetric weight is taken from the carton's own size.
- `estimateCheckoutShipping(cartItems, country, { fxUsdToGbp })`: cheapest active rate card; one supplier parcel per
  seller by default. Item sizes come from the cart line, the listing SKU or the listing (`length_cm`, `width_cm`,
  `height_cm`, `weight_kg`). **Listings have no size fields today**: a cart with any item lacking size or weight is
  refused (`ERP_ITEM_DIMENSIONS_MISSING`) so checkout keeps its current quote rather than under-charging.
- Stock: `packGroup` checks availability (stock minus boxes packed but not dispatched) and records the bill of
  materials (`outbound_package_materials`, migration 006); a missing card/sticker is skipped with a warning, a missing
  carton blocks packing. `markDispatched` decrements stock once; a short stock record is clamped at 0 and raised as a
  critical alert. `dispatchPackage()` sends alerts (Telegram when linked) only after the commit.

## Dual-mode auto-consolidation (`src/services/shipping/autoConsolidationService.js`, `src/workers/consolidationWorker.js`)
- `assignOrderToConsolidationGroup(order)` — call after payment is confirmed. Address fingerprint = SHA-256 of
  (country, normalised postcode, normalised street line1+line2, last 9 phone digits); recipient name and city are ignored,
  so `+44 7700 900123` and `07700 900123` match. Joins the open, unlocked group (`COLLECTING`/`WAITING_PARCELS`) for
  (customer, fingerprint): `expected_parcel_count += parcels`, window = min(max(window, now) + 6 h, SLA). Otherwise opens
  `GRP-XXXXXX` with a 12 h window and 5-day SLA. Returns the warehouse receiver tag `KINAN-Y7422 #GRP-XXXXXX`
  (prefix from `ERP_WAREHOUSE_RECEIVER_PREFIX`). Idempotent per order; concurrent checkouts land in one group.
- `handleInboundParcelArrival(cnTrackingNo, {weightKg,l,w,h})` — parcel → `ARRIVED_WAREHOUSE`, `arrived_parcel_count += 1`,
  then `evaluateAndReleaseGroup`: release (`READY_FOR_REPACK`, `carrier_locked = TRUE`) only when all parcels are in AND
  the window has ended. Once locked, new orders open a new group.
- `allocateConsolidatedCostToOrders(groupId, totalGbp)` — locked groups only. Split by measured parcel weight per order
  (fallback: declared item weight, then even), largest-remainder pennies. Posts per paid order: DEBIT `SHIPPING_COLLECTED`,
  CREDIT `SHIPPING_COST_RECOVERY` (allocated cost), CREDIT/DEBIT `SHIPPING_MARGIN` (gain/loss). Revenue in
  `erp_order_profitability` is unchanged. Re-run with the same total is a no-op; a different total → `ERP_ALLOCATION_LOCKED`.
- Worker: every 15 min `sweep` releases groups whose window ended with all parcels in, moves others to `WAITING_PARCELS`,
  and flags groups past `max_sla_deadline` with parcels missing as `EXCEPTION_HOLD` (one admin alert each). Runs only with
  `ERP_ENABLED=1` and `ERP_CONSOLIDATION_WORKER=1`; it is NOT registered in `src/server.js` (owner approval). Manual tick:
  `node src/workers/consolidationWorker.js --once`.
- Migration 007 replaces the one-open-group index (now: open AND unlocked), adds `order_logistics.item_weight_kg`, and
  counts the shipping reclassification accounts in the profitability view.

## Carrier gateway (`src/services/carriers/`)
- `adapters.js` — one interface for SFC (primary; `SFC_CUSTOMER_CODE=Y7422`, `SFC_APP_KEY`, `SFC_API_TOKEN`,
  `SFC_API_BASE_URL`) and 4PX (fallback; `FOURPX_APP_KEY`, `FOURPX_APP_SECRET`, optional `FOURPX_API_BASE_URL`).
  **Live paths, field names and the 4PX signature are marked VERIFY**: confirm them in each carrier's sandbox before
  going live. Paths/methods are overridable: `SFC_ASN_PATH`, `SFC_ORDER_PATH`, `FOURPX_ASN_METHOD`, `FOURPX_ORDER_METHOD`.
- `CARRIER_MOCK_MODE` — on unless set to `false`: no network, deterministic `MOCK-…` references. `CARRIER_MOCK_FAIL=SFC`
  simulates an SFC outage (exercises the 4PX fallback) on staging. MOCK and LIVE requests never satisfy each other.
- `carrierGateway.submitAdvanceShippingNotice(parcel)` — registers the domestic tracking number (Taobao / 1688 /
  TaoWorld) with the group's receiver tag. The first accepted ASN pins the group's carrier.
- `carrierGateway.dispatchConsolidatedDdpOrder(groupId)` — READY_FOR_REPACK groups only. Sends every inbound tracking
  number, VAS (`removeSupplierPackaging`, `removeSupplierInvoices`, `packagingSku` chosen by the Phase 3 optimiser,
  card + sticker inserts), customs (`UK_EORI_NUMBER` for GB, `EU_IOSS_NUMBER` for the EU, HS codes, declared values in
  the order currency) and the recipient. Falls back SFC → 4PX only for an unpinned group and a retryable failure.
- Exactly-once: `carrier_requests` is claimed (row lock) before the HTTP call and closed after it; the recipient is
  never stored there. A request stuck in SUBMITTING over 2 minutes can be retried; the carrier's duplicate-reference
  check (group code / domestic tracking number) covers a crash between call and commit.
- `POST /webhooks/warehouse` (`warehouseWebhook.js`) — HMAC-SHA256 (`WAREHOUSE_WEBHOOK_SECRET`) over
  `${X-Kinan-Timestamp}.${body}` in `X-Kinan-Signature: sha256=<hex>`, 5-minute window. Events `PARCEL_ARRIVED`
  (→ `handleInboundParcelArrival`) and `PACKAGE_DISPATCHED` (→ `processWarehouseDispatchAndPostLedger`: pack record,
  allocation + shipping margin, logistics expense, packaging stock, DISPATCHED). The event row and its effects commit
  together, so a re-delivered event id never posts twice; failures roll back and answer non-2xx for a retry. After
  commit: stock alerts, the order timeline, one shared shipment and the "shipped" e-mail/push per order on kinan.shop.
  Inert (503) unless `ERP_ENABLED=1` and the secret is set. Costs are booked at `ERP_FX_USD_GBP`.
- Migration 008 adds `carrier_requests` and `warehouse_webhook_events`.

## Reverse logistics (RMA) and admin ERP dashboard (`src/services/orders/rmaService.js`, `src/services/admin/adminErpService.js`)
- **Path 1 `DAMAGED_DEFECTIVE`** — `POST /api/rma` with https photo/video URLs (jpg/png/webp/heic/mp4/mov/webm) within
  `ERP_RMA_RETURN_DAYS` (14) of delivery → `UNDER_REVIEW`. Admin approves a free replacement (zero-value `paid` shop
  order with `replacement_of`) or a full card refund. Nothing is shipped back to China. Every approval opens a
  `supplier_disputes` row (TaoWorld / Taobao / 1688, domestic tracking number, claim in CNH pro rata of COGS).
- **Path 2 `CHANGE_OF_MIND`** (UK/EU destinations only, statutory 14 days):
  - value ≤ `ERP_RMA_LOW_VALUE_GBP` (45.00) → `OFFERED`: 50 % partial refund (keep item; only while card refunds are
    on), 110 % store credit (wallet), or full refund on return (kept so the statutory right is never removed).
  - value > 45 → `AWAITING_RETURN` with a label to the local hub (`ERP_RETURN_HUB_UK` / `ERP_RETURN_HUB_EU`). Hub
    inspection (`RESELLABLE` / `REFURBISH` / `WRITE_OFF`) adds rows to `local_hub_inventory` and fixes the agreed refund
    (`APPROVED` / `FULL_REFUND`). Warehouse staff never move money: the refund is paid by an admin (Refund button, or an
    admin's own inspection).
- **Path 3 `UNDELIVERED_RTS`** — warehouse webhook event `TRACKING_UPDATE` (`FAILED_DELIVERY`, `AVAILABLE_FOR_PICKUP`,
  `RETURNED_TO_SENDER`, `DELIVERED`) stored in `carrier_tracking_events` (deduplicated). Failed/pickup → customer
  reschedule alert (push + e-mail, EN/AR) with a `pickup_deadline` (`ERP_PICKUP_HOLD_DAYS`); RTS → routed to the
  local hub; `DELIVERED` marks the shop order delivered.
- **Each item is compensated once**: lines already in a non-rejected RMA (any type) or a shop return
  (`services/money/money.js`) are refused with `RMA_ALREADY_CLAIMED`.
- **Money**: card refunds go through `stripe.refund` with idempotency key `rma_<code>_<path>_<amount>` and are **off**
  unless `ERP_RMA_CARD_REFUNDS=1` (409 `RMA_CARD_REFUNDS_DISABLED`). The RMA is claimed (`APPROVED`) before the Stripe
  call. A refusal from Stripe reverts it (and withdraws a supplier claim opened for it); an unknown outcome (timeout,
  network) keeps it `APPROVED` (502 `RMA_REFUND_UNCONFIRMED`) so only a retry with the same key can follow.
- **Tracking events** older than the latest one for the parcel are stored but not applied; a parcel already returned
  to the hub is not touched by later events; "delivered" never changes a cancelled or refunded shop order.
- **Replacement**: a zero-value paid shop order handed to the shop's procurement (`orders.procure`, NSS) like any paid
  order; no seller sale is booked (the cost is claimed from the supplier). Ledger: refunds DEBIT `SALES_RETURNS_ALLOWANCES` / CREDIT `STRIPE_CLEARING`; store credit DEBIT
  `SALES_RETURNS_ALLOWANCES` (item value) + `RETURNS_GOODWILL_EXPENSE` (the extra 10 %) / CREDIT
  `STORE_CREDIT_LIABILITY`. View `erp_order_net_profitability` (migration 009) is net of returns.
- **Admin API** (admin role; ledger also finance): `GET /api/admin/consolidation`, `POST …/:id/release` (all parcels
  in), `POST …/:id/split` (ready orders stay, waiting orders and their parcels move to a new group);
  `GET /api/admin/ledger`, `POST /api/admin/ledger/approvals/:orderId`; `GET /api/admin/rma`,
  `POST /api/admin/rma/:id/decide` (`refund|replacement|reject|close`), `POST /api/admin/rma/:id/inspect` (warehouse).
  Customer: `POST/GET /api/rma`, `POST /api/rma/:id/choose`. All answer 503 while `ERP_ENABLED` is off.
- **Dashboard**: `/admin/erp-dashboard` (EN/AR, RTL) — groups with progress, actual vs volumetric weight, net shipping
  margin, Force Release / Split; ledger KPIs, trial balance, auto-pay approvals, packaging stock alerts; RMA queue.
- `erpOrderHooks.onOrderPaid(order)` books payment (real Stripe fee), assigns the consolidation group and checks the
  auto-pay cap in one transaction. **Not yet wired** into the Stripe webhook (owner decision).
- End-to-end test: `test/erp-e2e.test.js`. Deployment checklist: `docs/logistics/ERP_DEPLOYMENT.md`.
