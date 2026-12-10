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
