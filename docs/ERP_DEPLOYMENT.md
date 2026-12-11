# ERP / logistics — Render deployment checklist

> Nothing here has been applied to production. Every step marked **[OWNER]** needs the owner's explicit approval for
> that specific action (CLAUDE.md). `render.yaml` auto-deploys `main`, so merging the branch is itself a release.

## 1. Environment variables (Render → kinan service → Environment)
Set secrets only in the Render dashboard, never in git or chat.

| Variable | Value / default | Secret | Notes |
|---|---|---|---|
| `DATABASE_URL` | existing | yes | ERP tables live in the same PostgreSQL database (separate tables, no `orders` table) |
| `ERP_ENABLED` | `0` → `1` at go-live | | Master switch. Off = every ERP route answers 503, no ERP writes |
| `ERP_CONSOLIDATION_WORKER` | `0` → `1` | | Starts the consolidation release / SLA worker in the web process |
| `ERP_WAREHOUSE_RECEIVER_PREFIX` | `KINAN-Y7422` | | Receiver tag printed on supplier parcels (`KINAN-Y7422 #GRP-XXXXXX`) |
| `ERP_PACKAGING_WAREHOUSE` | `SFC-Y7422` | | Warehouse code for branded packaging stock |
| `ERP_AUTOPAY_MAX_CNH` | e.g. `800` | | Per-order auto-pay cap (CNH); above → manual approval |
| `ERP_AUTOPAY_MAX_GBP` | e.g. `90.00` | | Per-order cap in GBP |
| `ERP_AUTOPAY_DAILY_CAP_CNH` | e.g. `8000` | | Daily auto-pay ceiling |
| `ERP_STRIPE_FALLBACK_FEE_PCT` / `_FIXED_GBP` | `1.5` / `0.20` | | Only when Stripe's balance transaction is unavailable |
| `ERP_MAX_FX_SPREAD_PCT` | e.g. `3` | | Alert threshold on Wise/WorldFirst conversions |
| `ERP_FX_USD_GBP` | current rate, e.g. `0.79` | | Books carrier USD costs in GBP — review monthly |
| `CARRIER_MOCK_MODE` | `true` | | Keep `true` until live SFC/4PX endpoints are verified with the carriers |
| `SFC_CUSTOMER_CODE` | `Y7422` | | |
| `SFC_APP_KEY`, `SFC_API_TOKEN` | from SFC | yes | |
| `SFC_API_BASE_URL`, `SFC_ASN_PATH`, `SFC_ORDER_PATH` | from SFC docs | | **VERIFY** with SFC — adapter paths are not yet confirmed |
| `FOURPX_APP_KEY`, `FOURPX_APP_SECRET` | from 4PX | yes | Fallback carrier |
| `FOURPX_API_BASE_URL`, `FOURPX_ASN_METHOD`, `FOURPX_ORDER_METHOD` | from 4PX docs | | **VERIFY** with 4PX |
| `UK_EORI_NUMBER` | KINAN COMMERCE LTD EORI | | Required for GB DDP orders |
| `EU_IOSS_NUMBER` | IOSS number | | Required for EU DDP orders ≤ €150 |
| `WAREHOUSE_WEBHOOK_SECRET` | random ≥ 32 bytes | yes | Shared with SFC/4PX for `POST /webhooks/warehouse` |
| `ERP_RMA_CARD_REFUNDS` | `0` | | `1` lets admins issue Stripe refunds from the RMA queue — **[OWNER]** |
| `ERP_RMA_RETURN_DAYS` | `14` | | |
| `ERP_RMA_LOW_VALUE_GBP` | `45.00` | | Keep-the-item offers threshold |
| `ERP_PICKUP_HOLD_DAYS` | `7` | | Pickup deadline shown in reschedule alerts |
| `ERP_RETURN_HUB_UK`, `ERP_RETURN_HUB_EU` | hub codes | | Local return hubs (never back to China) |
| `ERP_SPLIT_MIN_SLA_DAYS` | `3` | | SLA floor for the group created by "Split Missing Parcels" |

Existing variables used by the flow: `SALE_CURRENCY=gbp`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `PUBLIC_BASE_URL`,
mail/push/Telegram settings.

## 2. Release steps (in order)
1. **[OWNER]** Review the branch `feat/integrated-erp-logistics`; CI green (unit + PostgreSQL step).
2. **[OWNER]** Back up the production database (Render snapshot).
3. **[OWNER]** Merge to `main` with `ERP_ENABLED=0` → deploy is inert for the ERP.
4. **[OWNER]** Run migrations 001–009 (`erp.ensureSchema()` runs automatically on start once `ERP_ENABLED=1`; or run
   them once in a maintenance window). Each file is one transaction with a recorded checksum.
5. Seed `shipping_rate_cards` (SFC / 4PX rates per country) and `packaging_materials_inventory` (KINAN bags, boxes,
   cards, stickers with low-stock thresholds).
6. **[OWNER]** Set `ERP_ENABLED=1`, keep `CARRIER_MOCK_MODE=true`, `ERP_CONSOLIDATION_WORKER=0`; check
   `/admin/erp-dashboard` (ledger balanced, no errors).
7. **[OWNER]** Wire `erpOrderHooks.onOrderPaid` into the Stripe `checkout.session.completed` / `payment_intent.succeeded`
   handler (code change + review) — until then paid orders are not booked in the ERP.
8. **[OWNER]** Give SFC/4PX the webhook URL `https://kinan.shop/webhooks/warehouse` and the shared secret.
9. **[OWNER]** Verify live carrier endpoints with one test ASN, then set `CARRIER_MOCK_MODE=false`.
10. **[OWNER]** Enable `ERP_CONSOLIDATION_WORKER=1`.
11. **[OWNER]** Optionally enable `ERP_RMA_CARD_REFUNDS=1` after testing one refund in Stripe test mode.

## 3. Rollback
Set `ERP_ENABLED=0` (immediate, no data loss). Schema rollback: run the `.down.sql` files 009 → 001 only with
owner approval and after a backup; they drop ERP tables and their data.
