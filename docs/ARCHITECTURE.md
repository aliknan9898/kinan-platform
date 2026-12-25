# Where things are

One repository: the Node.js server and its web apps, six Flutter apps, and the documents. `src/server.js` starts everything
on the server; there is no build step.

## Top level
| Path | What it is |
|---|---|
| `src/` | The server (below) |
| `public/` | Web apps and pages: `shop.html`, `seller.html`, `admin.html`, `warehouse.html`, `ship.html`, `reels.html`; shared code and pictures in `public/assets/` |
| `mobile/` `seller/` `ship/` `warehouse/` `admin/` `reels/` | The six Flutter apps (Kinan Shop is `mobile/`) |
| `packages/` | Dart code the apps share |
| `assets/` | Fonts, logos and stamps for the server's PDFs |
| `design/` | Design tokens and 3D scenes: sources for `scripts/build-tokens.js` and `scripts/launch-scenes/` |
| `scripts/` | Generators, checks and maintenance commands, run by hand |
| `test/` | Server and web tests (`npm test`); helpers in `test/support/` |
| `docs/` | Documents, listed in [README](README.md); finished work is in `archive/` |

## `src/`
| Path | What it is |
|---|---|
| `server.js`, `http/`, `routes/` | Request handling; one route file per area |
| `jobs.js` | Scheduled jobs |
| `db.js`, `auth.js`, `config.js` | Data store, sessions and roles, settings |
| `services/` | Business logic, by area (below) |
| `aliexpress/` `cj/` `taobao/` `banggood/` `ebay/` `nss/` `maltapost/` `payments/` | Clients that talk to one outside API and hold no business rules |
| `ship/` | Kinan Ship: quotes and bookings |
| `erp/`, `workers/` | Accounting and consolidation on PostgreSQL; off unless `ERP_ENABLED=1` |
| `partner/`, `publicApi/` | Partner API and public API, each with its own migrations |
| `kinan-ai/` | AI product processor. Not connected to the server |

## `src/services/`
| Folder | What belongs there |
|---|---|
| `catalog/` | Products as customers see them: listings, photos, search, eligibility per country, deals |
| `suppliers/` | Finding and importing products: AliExpress, CJ, Banggood, HioBuy, smart import |
| `orders/` | Orders, returns, buy-for-me, exceptions queue |
| `money/` | Prices, tax, currency, wallet, gift cards, payouts, ledger, Stripe events |
| `shipping/` | Delivery prices, couriers, tracking, warehouse, SFC and NextSmartShip; `carriers/` holds the carrier gateway |
| `libya/` | The Libya market. Its data is read nowhere else (`test/libya-separation.test.js`) |
| `ebay/` | Kinan's eBay shop |
| `accounts/` | Customers and sellers: identity, KYC, messages; employees' access |
| `storefront/` | Shop profiles, reels, app home, campaigns, growth |
| `admin/` | What the Admin panel shows and does |
| `ai/` | AI calls, assistant, translation |
| `system/` | Backups, app links, push delivery, Telegram, uptime |

A new service goes into one of these folders, never directly into `src/services/` (`test/structure.test.js`).
