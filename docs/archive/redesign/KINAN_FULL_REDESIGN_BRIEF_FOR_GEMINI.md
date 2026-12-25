# KINAN — Full redesign brief for Gemini: every page, every app (4 apps + whole website)

> **للمالك (بالعربية):** انسخ هذا الملف كاملاً إلى Gemini، وأرفق معه الشعارات الأربعة:
> `logo-main.png` و `logo-seller.png` و `logo-ship.png` و `logo-admin.png`.
> اكتب له: «نفّذ هذا الملف، وابدأ بالدفعة 1». بعد كل دفعة اكتب **«تابع»** حتى تنتهي الدفعات الـ 12.
> بعدها أعد إليّ **كل ردوده** (الصور + النصوص + ملف JSON)، وأنا أنفّذ التصميم في `aliknan9898/kinan-platform`.

---

## 0. Your role and task

You are a **senior product designer** for mobile and web e-commerce, and an expert in **Arabic right-to-left** interfaces.

Produce a **complete, consistent, high-fidelity redesign of the entire KINAN product**: 4 native apps and the whole website, every page and every screen listed in §5.

For each screen, deliver:
1. **One high-fidelity mockup image.**
2. **A precise written spec** that an engineer (Claude Code) can build pixel-accurately.

This is a **redesign of a live product**, not a new brand:
- **Keep:** the logos, the name, the colour identity, the business facts, and **every existing feature and page**.
- **Improve:** layout, hierarchy, polish, consistency, speed of use and accessibility.
- **Do not:** invent features, remove features, or change business rules.

Explain your decisions to the owner in **Arabic**. Write specs, tokens and annotations in **English**.

---

## 1. The business (use these facts as-is)

- **KINAN** — https://kinan.shop. Owner company: **KINAN COMMERCE LTD**, England & Wales, company no. 17613327.
- A multi-seller, cross-border marketplace. Customers in the **UK, the EU and Libya** buy products sourced from AliExpress, CJ Dropshipping, Taobao, Banggood, 1688, BuckyDrop, HIOBuy, and partner sellers.
- **DDP prices (Delivered Duty Paid):** duties and taxes are included, so customers pay no fees on delivery. This is the key trust message. Show it on product, cart and checkout.
- **Payment:** Stripe (cards, Apple Pay, Google Pay). Card data never touches KINAN.
- **Tracking:** 6 stages: Paid → Purchasing → At warehouse → Shipped → Out for delivery → Delivered.
- **Warehouses:** a China warehouse (receive, inspect, shelve, ship) and a Libya warehouse with local stock and coverage.
- **Returns (RMA):** within the return window, with photos.
- **Sellers:** apply → admin approval → identity check → accept the Seller Terms → import or add products → set prices → products are reviewed → fulfil orders → withdraw earnings (bank/IBAN, Wise, PayPal, Payoneer).
- **Kinan Ship:** parcel shipping that compares carriers by price and speed, then lets the user book and track. It is in staff preview; the public sees an "opening soon" page.
- **Admin staff:** the owner gives each employee access to Admin sections **one by one**, at one of three levels: **No access / View / Manage** (see §5-D and §5-E3).
- **Languages:** English and Arabic. Arabic is fully right-to-left. The language follows the phone and is changed only in Settings; there is no language switch in headers.
- **Theme:** light and dark mode on every page.

---

## 2. Brand — KEEP (non-negotiable)

### Logos (attached)
- Use them exactly. Do **not** redraw, recolour or restyle them.
- They are one family: a rounded shopping bag with a white italic **K**, a marigold handle and a marigold swoosh.

| File | App | Bag colour |
|---|---|---|
| `logo-main.png` | KINAN Shop, company and public website | jade `#016744` |
| `logo-seller.png` | KINAN Seller / Seller Center | purple `#48278C` |
| `logo-ship.png` | KINAN Ship | navy `#10264D` |
| `logo-admin.png` | KINAN Admin (app and web dashboard), Warehouse | graphite `#172923` |

### Design tokens
Evolve them carefully: add tints and shades, and fix contrast where needed. Keep the identity.

```
jade #036747 (hover #025238, active #02422e, soft #e8f3ec)    primary
marigold #ffbd00 (soft #fff4cc, ink #7a5400)                 accent
bg #f8f9f7 · surface #ffffff · surface-2 #f0f3f1 · editorial #f5f2ea · sunken #eaefeb
ink #172923 · ink-secondary #32443e · muted #52605b · line #dce3df · line-strong #b8c4bd
price #172923 · price-sale #9e1c13 · ok #1f7a4d · warn #8f5b00 · error #e0352b
app accents: Shop jade · Seller purple #48278C · Ship navy #10264D · Admin graphite #172923
```

### Fonts (keep)
- **IBM Plex Sans Arabic** for Arabic and body text.
- **Bricolage Grotesque** for Latin display headings.
- **Instrument Sans** for Latin UI text.

### Accessibility
- WCAG 2.2 AA contrast in light **and** dark mode.
- Touch targets of at least 48dp.
- Dynamic type up to 200%.
- Status is never shown by colour alone: always icon + text.

---

## 3. Hard constraints

1. **Store compliance for the mobile Shop app.** It shows **no** wallet, store credit, points, top-ups, gift cards or subscriptions.
   - Pay with Stripe only.
   - Wallet, points and gift cards exist on the **web shop only**.
   - The account-deletion screen may mention a leftover "refund balance" as information.
2. **Guest browsing:** catalogue, search and product pages work signed out. Ask for sign-in only at checkout, orders, returns and account.
3. **Sign-in:**
   - Shop: email + password, Google, and **Sign in with Apple on iOS**, with the same prominence as Google.
   - Seller: email + password and Google.
   - Staff: email + password; the owner can use Google.
4. **In-app account deletion:** explain → confirm → done.
5. **What each audience must never see:**
   - Customers never see supplier cost, supplier or Taobao IDs, or the seller's purchase cost.
   - Sellers never see the buyer's address; they see only the warehouse address.
   - Sellers and admin may see cost and margin.
6. **Untrusted text** (product descriptions, seller text, messages) is shown as plain text, never as embedded HTML.
7. **Sizes:**
   - Phone: design at **390×844** (supports 360–430 wide).
   - Tablet: optional bonus.
   - Web: **1440** desktop **and** **390** mobile for every web page.
   - Warehouse: also **1280×800** for a tablet or scanner station.
8. **States:** every data screen needs:
   - loading (skeleton), empty, error with retry, offline;
   - guest vs signed-in where relevant;
   - for staff: a **"no access"** state, when a section is not granted.
9. **Admin is dense:** design for productivity, with tables, filters, bulk actions and keyboard use. It must still work on a 390px phone.

---

## 4. Design system — deliver FIRST (Batch 1)

1. **Tokens** as one JSON block, light and dark:

```json
{
  "color": { "light": { "primary": "#036747", "...": "..." }, "dark": { "...": "..." },
             "app": { "shop": "#036747", "seller": "#48278C", "ship": "#10264D", "admin": "#172923" } },
  "font": { "arabic": "IBM Plex Sans Arabic", "display": "Bricolage Grotesque", "ui": "Instrument Sans" },
  "type": { "display": {"size": 32, "weight": 700, "line": 40}, "...": {} },
  "space": [4, 8, 12, 16, 20, 24, 32, 40, 48, 64],
  "radius": { "sm": 8, "md": 12, "lg": 16, "xl": 24, "pill": 999 },
  "shadow": { "card": "…", "sheet": "…" },
  "motion": { "fast": 150, "base": 220, "slow": 320, "easing": "cubic-bezier(…)" },
  "breakpoints": { "phone": 390, "tablet": 768, "desktop": 1280, "wide": 1440 }
}
```

2. **Component sheet** (images + spec). Show each component in every state (default / hover / pressed / disabled / loading / error), in RTL and LTR, and in light and dark.
   - **Basics:** buttons (primary, secondary, ghost, danger), inputs, select, search bar, chips / filter pills, tabs, segmented control.
   - **Commerce:**
     - product card (grid + list);
     - price block with a **DDP "duties included" badge** and sale price;
     - seller card, cart line, quantity stepper;
     - **6-stage tracking timeline**;
     - status pills (order, SLA, product review, payout, RMA).
   - **Data:**
     - KPI card with % change, chart styles, data table (sort, filter, bulk select, pagination);
     - empty / error / skeleton states, toast, dialog, bottom sheet.
   - **Navigation:**
     - app bar and bottom navigation (apps);
     - web header and footer;
     - **admin sidebar with grouped sections and search**;
     - breadcrumbs.
   - **Permission control:** the row "section name + Money badge + [No access | View | Manage]" (used in §5-E3, Staff & activity).
   - **Scanner UI:** a large scan field, a result card, camera-unavailable fallback.
3. **Icons:** one line-icon family, 24dp, 1.75px stroke, rounded.
4. **Imagery:** product photo ratio, background, radius, and a treatment for low-quality supplier photos.

---

## 5. Inventory — design every item

### A. KINAN Shop app — customers (`shop.kinan.app`)

| # | Screen |
|---|---|
| A1 | Splash + onboarding (max 3 slides: DDP prices / one cart across sellers / 6-stage tracking) |
| A2 | Home: search, delivery-country chip, banners/deals, categories, collections, shops, recommended |
| A3 | Search results + filter/sort sheet |
| A4 | Category, Collection |
| A5 | Deals |
| A6 | Shops list + Shop page (logo, description, return policy, products) |
| A7 | Product: gallery, variants, price + DDP, delivery estimate, ships-from, seller, return policy, add to cart / buy now |
| A8 | Photo viewer |
| A9 | Saved (wishlist) |
| A10 | Cart (one cart, grouped by seller / delivery) |
| A11 | Checkout: address, delivery, summary with duties included, Stripe sheet, success |
| A12 | Orders list + Order detail with the tracking timeline |
| A13 | Guest tracking |
| A14 | Returns list + Return request (reason, items, photo picker) |
| A15 | Item request (ask KINAN to source a product) |
| A16 | Assistant (AI shopping chat) |
| A17 | Account: profile, addresses, language, theme, notifications, legal, sign out |
| A18 | Delete account flow |
| A19 | Sign-in required + sign in / sign up / forgot password |
| A20 | Bottom navigation: Home · Categories · Cart · Orders · Account |

### B. KINAN Seller app (`shop.kinan.seller`)

| # | Screen |
|---|---|
| B1 | Sign in; gates: application under review, rejected, blocked, choose your own password, accept Seller Terms, identity verification |
| B2 | Dashboard: last 30 days, needs attention, recent orders, earnings |
| B3 | Products list (Pending review / Live / Hidden / Rejected) |
| B4 | Add product: from a link (Taobao / AliExpress) · from the KINAN catalogue · manual form · photos |
| B5 | Prices per variant: price, cost, margin, commission preview |
| B6 | Orders + order detail (what to buy and pay; warehouse address only), plus eBay orders |
| B7 | Earnings: account statement, withdraw, payout accounts (bank/IBAN, Wise, PayPal, Payoneer), history |
| B8 | Shop settings: logo, description, return policy, language, theme |

### C. KINAN Ship app (`shop.kinan.ship`)

| # | Screen |
|---|---|
| C1 | Opening soon (public) |
| C2 | Sign in |
| C3 | Quote: from/to, parcel size and weight → carrier comparison (price, speed, DDP, drop-off/pick-up) |
| C4 | Booking form: sender, receiver, contents, customs declaration, pay |
| C5 | Booking status: label, tracking timeline |
| C6 | My bookings |
| C7 | Settings |

### D. KINAN Admin app — NEW (owner + staff on the phone, `logo-admin.png`)

| # | Screen |
|---|---|
| D1 | Staff sign in |
| D2 | Overview: GMV hero, KPI cards with % change, revenue chart, live orders with SLA filter (on track / at risk / breached) |
| D3 | Orders: search, filter, detail with timeline and actions (sync, QC resolved, messages, buy from supplier, cancel/refund) |
| D4 | Approvals: product review (cost, price, margin per variant) + new sellers and identity checks |
| D5 | Tasks: open / in progress / urgent, priority, Start → Done |
| D6 | Notifications and alerts + exceptions |
| D7 | Returns (RMA decide) + item requests (reply / quote) |
| D8 | Money: withdrawals to pay, customer wallets, reports (each shown only if granted) |
| D9 | **Staff & access** (owner only): employees list, online status, activity log, and a per-section access editor (No access / View / Manage, Money badge) |
| D10 | Settings + the "no access to this section" state |

**Rule:** the app shows an employee **only** the sections the owner granted. Show one example of a limited employee's home screen next to the owner's.

### E. Website (`kinan.shop`) — every page, at 1440 and 390

**E1. Shop web (customers)** — `shop.html`
- All screens of A2–A19, adapted for desktop.
- Plus the web-only **wallet**, **points**, **gift cards** and **reviews** (write a review with photos).

**E2. Public and legal pages:**

| Page | File |
|---|---|
| About KINAN (Arabic + English) | `about.html`, `about-en.html` |
| About selling on KINAN (Arabic + English) | `about-seller.html`, `about-seller-en.html` |
| Partners (B2B API) + partner guide | `partners.html`, `partner-guide.html` |
| Carriers | `carriers.html` |
| Public catalogue | `catalogue.html` |
| Download the apps (all 4 apps) | `download.html` |
| Reset password | `reset.html` |
| Delete account (web) | `delete-account.html` |
| Kinan Ship (web) + opening soon | `ship.html`, `ship-soon.html` |
| Legal: contact, legal notice, privacy, refunds, seller terms, shipping, terms | `legal/*.html` (one shared legal layout) |

**E3. Admin dashboard web** — `admin.html`, desktop workspace.
- A grouped sidebar with section search.
- Design the **layout of every section** below. Similar sections may share one template, but show each one's specific content.

| Group | Sections |
|---|---|
| Overview | Overview · Notifications · Tasks · Exceptions · Order status (employee view) |
| Orders & Fulfillment | Orders · Returns · Item Requests · Shipping · Kinan Ship · Delivery countries · Delivery audit · Libya |
| Products & Catalog | Product Catalog · Product Review · Live Imports · AI & Product Research · CJdropshipping · Smart Import Center (+ tabs: Supplier platform, AliExpress, CJdropshipping, 1688, BuckyDrop, HIOBuy, Banggood) |
| Sales & Finance | Pricing studio · Withdrawals · Reports & Analytics · Deals & sales · Discount Codes · KINAN Business · eBay · Advertising · Partner API (B2B) |
| Customers & Sellers | Users · Sellers · Reviews · KINAN Email (shared business mailboxes) |
| Settings & System | Settings · Control centre · App management · System health · Integrations · Backup & Data · Admin Tools · **Staff & activity** · Activity log |

- Also design `admin-ebay.html` (eBay listing manager) and `admin/erp-dashboard.html` (ERP dashboard: ledger, stock, consolidation).
- **Staff & activity:**
  - add employee (name, email, password, allowed business mailboxes, access editor);
  - employee table (presence, account, access summary, actions: save access, suspend, delete, activity log);
  - access editor listing these **20 sections**, each with [No access | View | Manage] and a **Money** badge where marked:
    - Overview, Notifications, Tasks, Exceptions, Orders;
    - Buying orders from suppliers (Money), Cancel and refund orders (Money), Returns (Money);
    - Item requests, Reviews, Product review, Sellers and identity checks, Users list;
    - Customer wallets (Money), Seller withdrawals (Money), Reports and ledger (Money), Discount codes (Money);
    - Deals and campaigns, Delivery audit, Customer and seller activity log.

**E4. Seller Center web** — `seller.html`
- Everything in B1–B8, desktop layout with a sidebar.
- Plus Taobao / AliExpress account connection and eBay orders.

**E5. Warehouse web** — `warehouse.html` and `warehouse-libya.html`
- Sign in, then the warehouse queues: Expected parcels, In stock, Orders ready to ship, Unmatched, Shipments.
- **Receive parcel:** scan barcode (camera unavailable → manual entry), inspection photos, inspect the carton and enter received quantities, shelve.
- **Ship order:** real weight, carrier, label, "Shipped ✓".
- Libya warehouse: local stock, coverage, orders and finance, as granted.
- Design it for gloves and scanners: very large controls, high contrast.

---

## 6. Output format — reply in 12 batches

Stop after each batch and wait for me to write **«تابع»**.

| Batch | Content |
|---|---|
| 1 | Arabic summary of the direction (≤ 15 lines) + design-system JSON + component sheet images |
| 2 | Shop app A1–A10 |
| 3 | Shop app A11–A20 |
| 4 | Seller app B1–B8 |
| 5 | Ship app C1–C7 |
| 6 | Admin app D1–D10 |
| 7 | Web: Shop (E1) desktop + mobile |
| 8 | Web: public and legal pages (E2) |
| 9 | Web Admin (E3): sidebar, Overview group, Orders & Fulfillment group |
| 10 | Web Admin (E3): Products, Sales & Finance, Customers & Sellers groups |
| 11 | Web Admin (E3): Settings & System (incl. **Staff & activity**), admin-ebay, ERP dashboard |
| 12 | Seller Center web (E4) + Warehouse web (E5), then a final checklist covering every item in §5 |

**For every screen:**

```
### <ID> <Screen name>
Image: mockup — light mode, Arabic RTL. For key screens add a second image (dark mode or English LTR):
       A2, A7, A10, A11, A12, B2, C3, D2, D9, E1 home, E3 Overview, E3 Staff & activity, E5 Receive parcel.
Layout: sections top-to-bottom, with sizes and the tokens used (e.g. "padding space.16, card radius.lg, title type.title")
Components: which components from §4 and their variants
Content: the exact Arabic and English strings
Data: the fields shown (e.g. order.number, order.status, order.total.minor + currency)
States: loading / empty / error / offline / guest / no-access — what changes
Interactions: taps, gestures, navigation targets, animations
Responsive (web): what changes between 1440 and 390
```

**Image rules:**
- Realistic Arabic content.
- Realistic products (fashion, electronics, home, beauty).
- Prices in GBP £ / EUR €, and LYD for Libya.
- Use the real attached logos.
- No lorem ipsum. Seller names must be neutral (e.g. "متجر النخبة", "Urban Home").

---

## 7. Quality bar

- Premium 2026 commerce: calm, trustworthy, fast. Strong product imagery, clear prices, generous spacing.
  - Polish benchmarks (do not copy): Zalando, Noon, Amazon, Etsy, Shopify Admin, Linear.
- **One visual language** across 4 apps and the whole website. Each app is told apart only by its logo and accent colour.
- **Arabic first-class:**
  - correct RTL icon direction;
  - one consistent numeral system (say which);
  - proper Arabic line height;
  - currency placement correct in both languages.
- **Trust everywhere it matters:** DDP badge, secure Stripe payment, return policy, delivery estimate, tracking.
- **Admin:** fast to scan, sensible bulk actions, Money sections visually marked, permission-aware ("no access" is clear and polite).
