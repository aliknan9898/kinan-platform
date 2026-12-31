# Architecture

## Boundaries

- One switch: `KINAN_GLOBAL_ENABLED=1`. Without it every address below answers 404 and no table is created.
- It uses the app's PostgreSQL pool and nothing from the shop's data: no orders, wallets, customers or payments.
- It never charges a customer, places a supplier order or moves money.

## Modules (`src/global/`)

| Path | Job |
|---|---|
| `pg.js`, `migrations/` | Switch, migrations (checksum, advisory lock), transactions |
| `countries.js` | All 249 ISO codes; the restricted list is the shop's own (`src/countries.js`) |
| `money.js` | Amounts as whole millionths of a currency unit |
| `apps/registry.js` | The 12 KINAN apps and what exists of each |
| `availability/` | `engine.js` decides (pure function); `decisions.js` loads the facts and records the result |
| `providers/` | `contract.js` is what an adapter must offer; `roamify/` is the only adapter |
| `catalog/offers.js` | Copies the provider's list; whole list or nothing |
| `affiliate/tracking.js` | Clicks, signed order events, expected commission |
| `admin.js` | Provider agreements and rules, set by the owner |

## Tables

`kg_provider`, `kg_rule`, `kg_provider_country`, `kg_offer`, `kg_decision`, `kg_click`, `kg_provider_event`, `kg_conversion`,
`kg_commission_entry` (append-only, enforced by a trigger), `kg_schema_migrations`.
A click stores no IP address, account or device. Decisions are kept 90 days, or as long as a click points to them.

## API

| Method and path | Who | Answer |
|---|---|---|
| GET `/esim` | public | The page (Arabic and English; other languages see English) |
| GET `/api/global/v1/apps` | public | The app registry |
| GET `/api/global/v1/esim/destinations` | public | Countries with offers, and all home countries |
| GET `/api/global/v1/esim/offers?from=MT&to=TR` | public | Decision and offers |
| GET `/api/global/v1/esim/go/:id?from=MT` | public | Decides again, counts the click, redirects to Roamify |
| POST `/webhooks/roamify` | signed | Affiliate orders |
| GET `/api/admin/global/overview`, `/decisions?status=` | admin | Providers, rules, decisions |
| GET `/api/admin/global/commission?days=30` | admin, finance | Clicks, orders, expected commission, events to check |
| POST `/api/admin/global/providers/:id` | owner | `{status, contract_note}` |
| POST `/api/admin/global/providers/:id/refresh` | owner | `{force?}` |
| POST `/api/admin/global/rules` | owner | `{kind, product_type, country, effect, reason, source?}` |

## Not built

- Admin screen: the settings above are API only.
- Shared Kinan ID for these apps, customer accounts in KINAN eSIM, order history.
- Selling as reseller: payments, tax, orders, refunds and a double-entry ledger. The engine already refuses it without payment and tax rules.
- Regional and global eSIM plans, French, German, Italian and Spanish texts, phone apps, sitemap entry.
- Every app other than eSIM.
