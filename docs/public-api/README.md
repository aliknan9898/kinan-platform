# KINAN Public & Partner API v1

Illustrated guide: [Arabic](kinan-api-guide-ar.pdf) · [English](kinan-api-guide-en.pdf) (rebuilt with `scripts/api-guide.js`).

Interactive reference: `/api/docs` (Swagger UI) · machine-readable: `/api/v1/openapi.json` (OpenAPI 3.0, generated from the route table) · admin: **Admin → API Control Center**.

## Switch it on

The API is **off** by default and needs PostgreSQL.

| Variable | Meaning |
|---|---|
| `PUBLIC_API_ENABLED=1` | Opens `/api/v1` and `/api/docs`. The first request creates the tables (`src/publicApi/migrations`, additive only). |
| `PUBLIC_API_LIVE_ENABLED=1` | Allows production keys. Orders and label purchase in production **stay locked in code** (`PRODUCTION_LOCKED`, `LABELS_LOCKED`). |
| `PUBLIC_API_SECRET_KEY` | At least 32 characters. Encrypts production API secrets. Keep a backup: without it every production secret must be renewed. |

Local test server with demo data:

```bash
export PUBLIC_API_ENABLED=1 DATABASE_URL=postgres://user@127.0.0.1/kinan_dev
node scripts/seed-public-api.js      # prints a sandbox key and secret once
npm start
KINAN_API_KEY=... KINAN_API_SECRET=... KINAN_API_BASE=http://localhost:3000 node docs/public-api/examples/full-cycle.mjs
```

`examples/full-cycle.sh` does the same with cURL. `examples/kinan-client.mjs` is a small client that also checks webhook signatures.

## How it is built

`src/publicApi/index.js` runs every request through: kill switch → key and IP list → body → HMAC signature → rate limit and daily quota → scope → schema check → handler → log. Only paths in the route table are answered; the shop app's own `/api/v1` routes (`src/routes/mobileV1.js`) are not touched.

| Folder | Contents |
|---|---|
| `routes/` | One file per module. Each route is data: scope, signature, idempotency, input schema, answer. |
| `services/` | Business logic. Orders, webhooks and stock reservations run on the partner engine in `src/partner`. |
| `providers/warehouse`, `providers/shipping` | Adapters. A new warehouse or an existing carrier is configured in the panel; a carrier with its own API needs one new adapter file. |
| `migrations/` | `NNN_name.sql` with a `.down.sql`. Applied files must not be edited; add a new one. |

Tables: `api_partners`, `api_keys`, `api_request_logs`, `api_service_configs`, `api_jobs`, `api_partner_products`, `warehouse_locations`, `warehouse_parcels`, `warehouse_consolidations`, `warehouse_service_requests`, `shipping_providers`, `api_shipping_quotes`, `api_shipments`, `api_order_links`, `api_wallet_entries`, `api_reels`. `api_webhooks` and `api_webhook_deliveries` are views over the partner engine's webhook tables: drop them before altering those tables.

## Rules worth knowing

- API secrets are shown once and stored encrypted (AES-256-GCM); keys are stored as SHA-256.
- Wallet entries cannot be edited or deleted. A mistake is corrected with a new entry.
- A wallet order is created, paid and its parcels allocated in one transaction, or not at all.
- Cancelling before shipping refunds the wallet, returns the parcels and voids an unused label.
- The request log never contains bodies, names, addresses or secrets.
- Prices, duties and taxes in quotes are estimates in EUR cents. The sandbox uses invented prices.

## Tests

`KINAN_TEST_PG=1 node --test test/public-api.test.js` (database and role `kinan_test` on 127.0.0.1). Every answer is checked against the OpenAPI document.
