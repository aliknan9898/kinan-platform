# Product import engine (AliExpress + CJ), category shops and live console

Where things are, so the next developer does not have to rediscover them.

| Part | File |
|---|---|
| AliExpress run (parallel workers, checks, AI review, publish) | `src/services/aeSourcing.js` |
| AliExpress categories → Kinan departments | `src/services/aeCategories.js` |
| Call pacing, people before imports | `src/aliexpress/client.js` |
| CJ keyword runs, list of departments | `src/services/sourcing.js` |
| CJ best sellers | `src/services/cj.js` |
| Memory guard | `src/services/importGuard.js` |
| Live events, timeline, SSE | `src/services/importEvents.js` |
| Category shops (24, one for each department) | `src/services/brandShops.js` |
| Shop logos and covers | `scripts/make-shop-art.js` → `public/assets/shop-<slug>-*` |
| Admin console | `public/admin.html` (`VIEWS.imports`) |
| Tests | `test/import-engine.test.js` |

## How an AliExpress run works
1. Best-seller feeds first, then the same feed per leaf category (emptiest department first), then keywords. Pages move on from run to run (`kw_pages`), and products already seen are remembered in the settings doc `ae_sourcing_tried` (last 20,000).
2. `AE_IMPORT_WORKERS` products are handled together. Title and price are filtered before any product call.
3. A product needs stock, tracked delivery in time to every sales country, and a passed AI review. These rules are unchanged.
4. The gap between AliExpress calls starts at 1.2 s and shrinks by 20% after every 10 good calls, down to the floor. A "too frequent" refusal doubles it (at most 10 s).

Delivery checks (one per country) are the main cost: about 12 calls per product. CJ is limited by its own API to 1 call a second and a daily allowance; parallel work does not help there.

## Settings
| Variable | Default | Meaning |
|---|---|---|
| `IMPORT_JOBS=1` with `RUN_JOBS=0` | off | Run only the catalogue jobs (imports, price/stock refresh, category shops). No order, payout, email or customer jobs. |
| `JOB_GROUPS` with `RUN_JOBS=0` | empty | Job groups to run without the rest: `imports`, `payments`, `backups`, `cleanup`. See [RELEASE](RELEASE.md#switching-the-scheduled-jobs-on-again). |
| `AE_IMPORT_WORKERS` | 5 | Products handled at the same time |
| `ALIEXPRESS_MIN_GAP_MS` / `ALIEXPRESS_FAST_GAP_MS` | 1200 / 400 | First and shortest gap between calls |
| `IMPORT_MEMORY_MAX_PCT` | 85 | Imports pause above this share of container memory or heap |

Every record lives in memory (`src/db.js`), and a product placed in a category shop is a second full listing. Raise the daily number only together with the server's memory.

## Admin API (staff only)
- `GET /api/admin/imports/live` — status, last 200 events, 60 one-minute counts
- `GET /api/admin/imports/stream` — the same as server-sent events (`snapshot`, `status` every 4 s, `import`)
- `POST /api/admin/brand-shops` — also takes `{ "auto": true|false }` and `{ "slug": "motoforge" }` (new password for one shop)

Events are in memory only: they start empty after a restart, and show only what the answering process did.

## Category shops
A shop opens by itself when its department has 12 live products, but only after the owner has created the first company shops. Its password is random and unknown until the owner resets it. A shop the owner paused stays paused.

## Not verified against the live AliExpress API
`aliexpress.ds.category.get` and the `category_id` filter of `aliexpress.ds.recommend.feed.get`. If AliExpress refuses them, the run continues with the general feeds and keywords. Shop names have not been checked for trademarks.
