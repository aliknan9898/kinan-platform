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

## Accounting engine (`src/services/ledgerService.js`)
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

## Repackaging and checkout shipping (`src/services/repackAndVolumetricEngine.js`)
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
