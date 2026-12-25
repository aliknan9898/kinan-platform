# GEMINI.md — instructions for Gemini (Code Assist, CLI and Jules)

You are joining the KINAN project as a coding agent. Read all of this before you touch anything.
Answer the owner (Ali Kinan) in **Arabic**, short and clear. Write code, comments, commit messages and
developer notes in **professional English**.

## 1. The project

KINAN (https://kinan.shop) is a multi-seller cross-border marketplace: customers in Europe, the UK and Libya buy
products sourced from AliExpress, CJ Dropshipping, Taobao, Banggood and partner sellers.

- Repository (private): `https://github.com/aliknan9898/kinan-platform`
- Runtime: Node.js 22, no framework; dependencies `pg`, `sharp`, `swagger-ui-dist`.
- Hosting: Render. The live service deploys **automatically from `main`**.
- Database: PostgreSQL (one table `kinan_docs` loaded into memory by `src/db.js`), plus partner tables
  created by `src/partner/migrations/`. JSON files are the local fallback when `DATABASE_URL` is unset.

### Map of the code
| Path | What it is |
|---|---|
| `src/server.js` | HTTP server: finds the route, checks the role, handles errors; starts the process |
| `src/routes/*.js` | Every API route, one file per area (`r('METHOD', '/path', ROLES, handler)`); loaded by `src/routes/index.js` |
| `src/http/` | `router.js` (route table, roles), `request.js` (IP, language, limits), `respond.js` (JSON, files), `pages.js` (HTML, assets) |
| `src/jobs.js` | Scheduled background jobs |
| `src/db.js` | Document store: collections in memory, writes flushed to PostgreSQL |
| `src/auth.js` | Sessions, roles (buyer, seller, admin, staff), owner checks |
| `src/services/` | Business logic, one folder per area: `catalog/`, `suppliers/`, `orders/`, `money/`, `shipping/`, `libya/`, `ebay/`, `accounts/`, `storefront/`, `admin/`, `ai/`, `system/` (see `docs/ARCHITECTURE.md`) |
| `src/aliexpress/`, `src/cj/`, `src/taobao/`, `src/banggood/` | Supplier API clients |
| `src/partner/` | B2B Partner API, Shopify and WooCommerce connectors |
| `src/activity.js`, `src/audit.js` | Admin activity log (customers/sellers) and staff audit trail |
| `public/shop.html` | Customer app (PWA, one large inline script) |
| `public/seller.html`, `public/admin.html`, `public/warehouse.html` | Seller Center, Admin, Warehouse apps |
| `public/assets/common.js`, `kinan.css`, `i18n.js`, `i18n-staff.js` | Shared UI code, styles and Arabic translations |
| `docs/API.md`, `docs/CLAUDE_HANDOFF.md`, `docs/operations/RELEASE.md`, `docs/partner-api/` | API reference, work queue, release steps |
| `test/*.test.js` | Tests (`node:test`) |

## 2. Getting started

```bash
# once: Node 22 and the GitHub CLI, signed in with an account that can read the repository
gh auth login
gh repo clone aliknan9898/kinan-platform
cd kinan-platform
git fetch origin
git checkout fix/chatgpt-security-db-ci-20261118   # the approved development branch
git merge --ff-only origin/main || echo "branch differs from main: ask the owner before merging"

npm install --no-audit --no-fund
npm test                      # must pass before and after every change
node --check src/server.js
node --check src/db.js
node --check src/auth.js

# optional, PostgreSQL suites (needs a local PostgreSQL with a kinan_test database):
KINAN_TEST_PG=1 node --test --test-concurrency=1 test/partner-*.test.js test/move-db.test.js

# optional, run locally with a safe, non-production environment (no production keys):
DATA_DIR=$(mktemp -d) PORT=3000 npm start
```

Before you start a task, always run `git fetch origin` and look at `git log origin/main -10`: other agents
(Claude) also work on this repository and merge to `main`. Build on the latest `main` and keep changes small,
so that two agents never change the same lines at the same time.

## 3. Rules you must follow (owner-approved, not negotiable)

1. Work only on `fix/chatgpt-security-db-ci-20261118`, or on another branch the owner approves. **Never commit or
   push to `main`.**
2. **Never** do any of these without the owner's explicit approval for that specific action: merge to `main`
   (it deploys the live site automatically), deploy or restart Render services, change production environment
   variables, migrate or write production databases, place live supplier orders, run Stripe payments, transfers
   or refunds, delete anything.
3. **Secrets:** never ask for, print, log, commit or paste API keys, passwords, tokens or database URLs. The
   owner adds secrets in Render himself. If a task needs a key, tell him its name and where to add it.
4. Tests use mocks, fakes and temporary databases only. Never real customer data or production credentials.
5. Before changing code, read the relevant code and its tests. Add a regression test for every fix. Run the full
   suite. A passing suite does not prove production readiness: say what you could not test.
6. Anything that touches money, stock, orders, identity, privacy or stored data: explain the risk first and get
   the owner's approval before any production action.
7. Privacy: never store request bodies, passwords, card data or message text in logs. Keep personal data out of
   error reports (see `src/sentry.js` for the scrubbing rules).
8. Arabic and RTL: every new label in the apps needs its Arabic text in `public/assets/i18n.js` (shop and seller)
   or `public/assets/i18n-staff.js` (admin). Check the page in right-to-left and dark mode.
9. Mobile first: the owner and most customers use phones. Check new screens at 390 px width.

## 4. How to deliver a change

1. Create focused commits on the development branch, with a clear English message (what and why).
2. Run `npm test` and the `node --check` commands. Fix every failure.
3. Push the branch and open a pull request into `main`. Do **not** merge it yourself.
4. Report to the owner in Arabic:
   - what changed and where;
   - commit SHAs and the PR link;
   - test results (pass / fail / skipped counts);
   - remaining risks;
   - production impact (must be "none" until he approves a merge);
   - the decisions that need his approval.
5. Wait for the owner to say "ادمج" (merge) before anything reaches `main`.


## 5. Where to look for the current state

Read `docs/CLAUDE_HANDOFF.md` for the work queue and acceptance criteria, and `git log origin/main -20` for what changed
recently. Do not rely on a status written in this file: it goes out of date.

## 6. Reviewing pull requests (Gemini Code Assist)

Follow `.gemini/styleguide.md`. Flag first: secrets in code or logs, missing role checks on routes, money or stock
changes without idempotency, writes that bypass `src/db.js`, untrusted HTML, missing Arabic strings, and tests that
use real data or network calls.
