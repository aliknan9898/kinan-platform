# KINAN Admin — redesign brief for Gemini

> **ملاحظة للمالك (علي):** أرسل هذا الملف كما هو إلى Gemini. سيُعيد Gemini مواصفات تصميم بالشكل المطلوب في القسم 8، ثم تُعيدها إلى Claude ليكتب الكود على فرع تطوير، ويشغّل الاختبارات، ويفتح PR. **النشر على kinan.shop لا يحدث إلا بعد موافقتك الصريحة على الدمج في `main`** لأن Render ينشر تلقائيًا من `main`.

**Prepared:** 2026-12-17 · **Repo:** `aliknan9898/kinan-platform` · **File under study:** `public/admin.html` (3,606 lines, ~425 KB, one inline script) · **Live URL:** `https://kinan.shop/admin`

---

## 0. Your role, Gemini (read first)

You are the **designer and product analyst** for this round, not the implementer.

- **Do:** study the current admin, propose an improved information architecture, layouts, components, states and copy (English + Arabic), and return a precise spec in the format of section 8.
- **Do not:** push commits, open PRs, merge, deploy, change Render settings, or touch production data. Claude implements and the owner approves releases.
- If you produce an HTML mockup, make it a **single self-contained file with fake data** (no real customer, seller or order data, no API keys). It is layout material only.
- Every proposal must be buildable with the constraints in section 3. If an idea needs a new backend endpoint, say so explicitly in the "Backend needs" list.

---

## 1. What KINAN is

Multi-seller cross-border marketplace (`kinan.shop`). Customers in Europe, the UK and Libya buy products sourced from AliExpress, CJ Dropshipping, Taobao/1688, Banggood and partner sellers. Kinan also runs its own carrier app ("Kinan Ship") and a warehouse app.

The **admin** is the back office used by the owner and staff to run catalog, orders, suppliers, shipping, money, sellers, customers, and system settings.

---

## 2. Current admin — full map

### 2.1 Shell
- Dark-green top bar (`--nav:#172e26`): brand, control-status chip, **Apps** menu (Shop, Seller Center, Warehouse, Catalogue), **notification bell** (admin only, unread count + top 5), user email, Sign out.
- Left sidebar (242 px, collapsible groups, sticky) with a **search box** that filters sections by English + Arabic keywords.
- "Quick sections" row: Notifications, Tasks, Orders, Exceptions, Product Catalog, Order status, KINAN Email, Libya.
- Each section has a heading, a group label, and "related sections" shortcuts.
- Languages: English / Arabic (RTL) via `KinanLang` (`public/assets/i18n-staff.js`). Theme light (default) / dark, chosen in **Settings → Appearance**.
- Mobile (<760 px): header wraps; sidebar becomes a toggle menu.

### 2.2 Sidebar groups and sections (as they exist today)

| Group | Sections (id → label) |
|---|---|
| **Overview** | `overview` Overview · `notifications` Notifications · `tasks` Tasks · `exceptions` Exceptions · `team-orders` Order status (operator) |
| **Orders & Fulfillment** | `orders` Orders · `returns` Returns · `requests` Item Requests · `shipping` Shipping · `kinan-ship` Kinan Ship · `countries` Delivery countries · `delivery-audit` Delivery audit · `libya` Libya |
| **Products & Catalog** | `platforms` Product Catalog · `listings` Product Review · `imports` Live Imports · `ai-tools` AI & Product Research · `cj` CJdropshipping · `smart-import` Smart Import Center + sub-tabs (Supplier platform/Taobao, AliExpress, CJ, 1688, BuckyDrop, HIOBuy, Banggood) |
| **Sales & Finance** | `pricing` Pricing studio (owner) · `payouts` Withdrawals · `reports` Reports & Analytics · `deals` Deals & sales · `coupons` Discount Codes · `kinan` KINAN Business · `ebay` eBay · `advertising` Advertising · `partners` Partner API (B2B) |
| **Customers & Sellers** | `users` Users · `sellers` Sellers · `reviews` Reviews · `mail` KINAN Email |
| **Settings & System** | `settings` Settings · `control` Control centre · `mobileHome` App management · `system-health` System health (owner) · `connections` Integrations · `backup` Backup & Data · `tools` Admin Tools · `team` Staff & activity (owner) · `activity` Activity log |

That is **~45 sections**. All must remain reachable (nothing may be deleted without owner approval).

### 2.3 Roles (who sees what)
`admin` (full) · `owner` flag (extra: pricing, system health, staff) · `procurement` (buying, CJ, requests) · `finance` (payouts, reports, returns) · `support` (users, reviews, returns, requests) · `operator` (order status, email) · `ly_staff` (Libya only). Warehouse staff are redirected to `/warehouse`.
Visibility is defined in `ALL_TABS` as `[id, label, roles]`. **The server enforces the real permission check**; the UI only hides. Any redesign must keep per-role visibility.

### 2.4 Key data surfaces
- **Overview:** today status, "Needs action", recent activity, KPI numbers.
- **Notifications:** tabs All / Unread / Critical / Orders / System, mark read, mark all read (from `src/services/adminNotifications.js`).
- **Tasks:** pending / in progress / blocked / done; priority high/medium/low; due date; link to order/product/supplier; system-generated tasks auto-close (`src/services/adminTasks.js`).
- **Exceptions:** one queue across orders, suppliers, shipping, sync, money with area/provider/result/assignee filters, notes, retry where allowed (`src/services/exceptions.js`).
- **Orders:** list + detail with supplier sub-orders, tracking edit, timeline.
- **Product Catalog / Review:** product tables with images, status pills, approve/reject/hide, AI review results with undo.
- **Smart Import / CJ / Live Imports:** supplier search, import jobs, margins, cost vs price.
- **Finance:** withdrawals with payout schedule, reports, coupons, deals/campaigns, ledger.
- **System:** control centre (pause shop/seller/ship apps), integrations status, backup, Telegram daily report, system health.

### 2.5 Admin API (already exists — reuse it)
309 admin routes under `/api/admin/*`, e.g. `overview, notifications, tasks, exceptions, orders, returns, requests, ship, carriers, listings, platforms, catalogue, smart-import, cj, aliexpress, taobao, banggood, ai, ai-review, trends, keywords, pricing, payouts, payout-settings, ledger, wallet, reports, deals, campaigns, coupons, sellers, users, reviews, mail, mailbox, staff, staff-roles, team, team-orders, activity, audit, settings, control, system, backup, telegram, mobile-home, partners, ebay, advertising, ly, delivery-audit`. Reference: `docs/API.md`.

---

## 3. Hard constraints (non-negotiable)

1. **No framework.** Vanilla JS, template strings, one HTML file + shared assets. No React/Vue/Tailwind/npm UI libraries, no CDN scripts (CSP and offline PWA).
2. **Escape all data** with the existing `esc()` helper. Never insert untrusted HTML.
3. **Bilingual EN / AR with full RTL.** Every new string needs an Arabic translation. Use logical CSS (`margin-inline`, `inset-inline-start`), never left/right.
4. **Design tokens** (keep or extend; do not invent unrelated colors):
   - Admin primary `#036747`, soft `#E7F2EC`, top bar `#172E26`, gold `#FFBD00`, ok `#1f7a4d`, warn `#9a6400`, bad `#b42318`, chip `#eceff5`.
   - Dark theme exists (`:root[data-theme="dark"]`) — every proposal must define dark values.
   - Fonts: Bricolage Grotesque (headings), Instrument Sans (body), IBM Plex Sans Arabic (Arabic). Self-hosted only.
5. **Accessibility:** keyboard navigation, visible focus, contrast ≥ 4.5:1 for text, `aria-*` on bell, menus and tabs, touch targets ≥ 40 px on mobile.
6. **Performance:** the file is already 425 KB. Prefer splitting into `public/assets/admin-*.js` modules loaded on demand per section over adding more inline code.
7. **Money and stock actions** (refunds, payouts, supplier purchases, price changes) must always have a confirmation step that shows the exact amount/target, and must never be one-click.
8. Role visibility and server permission checks stay as they are.

---

## 4. Known pain points (from code review and previous reports)

1. **Too many sections** (~45) — hard to find things; several overlap (Live Imports vs Smart Import vs CJ; Kinan Ship vs Shipping vs Delivery countries; Activity log vs Staff & activity).
2. **Arabic is incomplete** in deeper sections: catalog tools, integrations, reports, Telegram connect card, many table headers and inline strings are English-only.
3. **Inconsistent UI patterns:** mixture of `<details>` accordions, raw tables, inline styles, emoji headings (🚀🔥🏆), different button styles per section.
4. **Tables are not mobile-friendly** — wide tables scroll horizontally; no card view on phones.
5. **No global search** for an order number, customer email, product id or seller across the admin.
6. **Overview** lacks charts/trends (revenue over time, orders by status, conversion) and date-range selection.
7. **Empty / loading / error / stale states** are not uniform.
8. Notifications and tasks are **admin-only**; finance/support/procurement do not see their own queues.
9. Monolithic file (425 KB) slows first load on mobile.

---

## 5. Goals for this redesign

1. A clear, task-first information architecture (target: **≤ 7 top groups, ≤ 30 visible destinations**, merged where they overlap, nothing lost).
2. A **unified component system**: page header, KPI card, data table (with mobile card mode), filter bar, status pill, drawer/side panel for detail, confirm dialog, toast, empty/loading/error states.
3. A **command palette / global search** (Ctrl+K / ⌘K) for sections, orders, customers, products, sellers.
4. A better **Overview dashboard**: date range, KPIs with deltas, revenue & orders chart, "needs action" queue, supplier/sync health, latest orders.
5. **Role-specific home** (finance sees payouts/refunds first, procurement sees purchases to make, support sees returns/requests).
6. **100% Arabic** coverage and correct RTL in every screen.
7. Mobile-first usability for the owner on a phone.

---

## 6. Screens you must cover

Priority A (must): App shell (top bar, sidebar, mobile menu, bell, command palette) · Overview · Orders list + order detail drawer · Exceptions · Tasks · Notifications · Product Catalog + Product Review · Withdrawals/payouts · Settings.
Priority B (should): Smart Import / CJ / Live Imports (merged proposal) · Shipping + Kinan Ship + Delivery countries (merged proposal) · Sellers · Users · Reports & Analytics.
Priority C (nice): Deals/Coupons, eBay, Advertising, Partner API, Backup, System health, Libya.

---

## 7. Out of scope

Backend business rules, payment/Stripe logic, database schema, supplier API clients, warehouse app, seller app, shop storefront (separate brief: `docs/gemini/WEBSITE_REDESIGN_BRIEF.md`).

---

## 8. REQUIRED return format (so Claude can implement directly)

Return **one Markdown document** with exactly these headings:

```
# Admin redesign spec v1
## A. Summary (5–10 bullets)
## B. New information architecture
   Table: new group | new destination | replaces old ids (from section 2.2) | roles
## C. Design tokens
   CSS variables (light + dark), spacing scale, radius, shadows, type scale
## D. Components
   For each: name, anatomy, states (default/hover/focus/disabled/loading/empty/error), RTL notes, HTML skeleton
## E. Screens
   For each screen: purpose, layout (desktop + mobile), data shown (which /api/admin/* field), actions, empty/error states, confirmation rules
## F. Copy
   Table: key | English | Arabic   (every new or changed string)
## G. Backend needs
   Any new endpoint/field, with method, path, request, response, roles — or "none"
## H. Implementation tasks for Claude
   Numbered, small, independent tasks (one PR each), each with: files to touch, acceptance criteria, test to add
## I. Open questions for the owner
```

Optional: attach a self-contained HTML mockup (fake data only) per Priority-A screen.

---

## 9. What Claude will do when your spec comes back (commands)

```bash
git fetch origin && git checkout -b feat/admin-redesign-<date> origin/main
npm install --no-audit --no-fund
npm test                                  # baseline, record counts
# implement tasks from section H, one commit per task
node --check src/server.js && npm test    # after every task
DATA_DIR=$(mktemp -d) PORT=3000 npm start # local run with seed data, never production keys
# Playwright screenshots: EN + AR, light + dark, desktop 1440 + mobile 390
git push -u origin feat/admin-redesign-<date>   # then open a PR for owner review
```

Release (owner only): owner reviews the PR and screenshots → owner approves merge to `main` → Render auto-deploys → Claude verifies `/admin` live and reports. Rollback = revert the merge commit.
