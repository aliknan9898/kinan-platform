# KINAN Shop (website) — update brief for Gemini

> **ملاحظة للمالك (علي):** أرسل هذا الملف إلى Gemini. سيُعيد مواصفات تحديث المتجر بالشكل المطلوب في القسم 9، ثم تُعيدها إلى Claude لينفّذها على فرع تطوير، مع اختبارات ولقطات شاشة بالعربية والإنجليزية. **لن يتغيّر موقع kinan.shop الحي إلا بعد موافقتك الصريحة على الدمج في `main`**. ولأن أي تغيير في السلة أو الدفع يمسّ المال، سيُعرض عليك منفصلًا قبل النشر.

**Prepared:** 2026-12-17 · **Repo:** `aliknan9898/kinan-platform` · **Main file:** `public/shop.html` (3,310 lines, ~287 KB, one inline client app) · **Live URL:** `https://kinan.shop`

---

## 0. Your role, Gemini (read first)

You are the **UX/UI designer and conversion analyst** for this round, not the implementer.

- **Do:** audit the customer storefront, propose improvements (layout, visual design, flows, copy, performance ideas) and return a precise spec in the format of section 9.
- **Do not:** commit, push, open PRs, merge, deploy, or change payment, tax, shipping-price or stock logic. Claude implements; the owner approves releases.
- Mockups must be **self-contained HTML with fake products/prices** — no real customer data, no API keys, no third-party scripts.
- Do not copy another brand's look (Amazon, Temu, SHEIN, AliExpress…). Kinan keeps its own identity (section 4).

---

## 1. Business context

KINAN is a multi-seller cross-border marketplace. Customers in **Europe, the UK and Libya** buy products sourced from AliExpress, CJ Dropshipping, Taobao/1688, Banggood and partner sellers, plus seller "shops" inside Kinan. Delivery is tracked end to end (warehouse consolidation + Kinan Ship carrier for some routes).
Audience: mobile-first, many Arabic speakers (full RTL required), price-sensitive, needs trust (delivery time, returns, real photos, total price before paying).

The storefront is also wrapped as an installable **PWA** and in native mobile shells (`mobile/`), so the web UI is the app UI.

---

## 2. Current website — full map

### 2.1 Shell
- Header: brand (`KINAN.shop`), search bar with suggestions + recent searches + **search by photo**, **Deliver to** (country), **Currency**, language (EN/AR), Saved.
- **Bottom tab bar** (phone): Shop · Cart (badge) · Orders · Account.
- Floating **assistant chat** button ("Ask Kinan") and WhatsApp button above the Account tab.
- Light (default) / dark theme (`public/assets/theme.js`).
- Service worker `public/sw.js` for offline/PWA.

### 2.2 Routes (hash router in `shop.html`)

| Route | Page | Notes |
|---|---|---|
| `#/` | Home | seasonal band (Christmas), "Today's deals" with countdown, "Shop by department", horizontal strips (`xstrip`), gift-card band, infinite product grid |
| `#/search/:q` | Search results | filters, sort |
| `#/photo` | Search by photo | |
| `#/c/:cat` | Category | |
| `#/x/:collection(/:group)` | Collection / department page | department hero |
| `#/deals` | Deals | |
| `#/shops`, `#/s/:shop` | Seller shops list and shop page | cover + logo per shop |
| `#/p/:id` | Product detail | gallery, variants, price, delivery estimate, seller, reviews, Q&A |
| `#/cart` | Bag | |
| `#/checkout` | Checkout | address, delivery, cost breakdown (subtotal, shipping, EU import duty, taxes note, delivery range), Stripe Elements |
| `#/pay/:id` | Payment / confirmation | |
| `#/orders`, `#/orders/:id` | Orders + detail | journey bar, returns from order detail |
| `#/track(/:ref)` | Public order tracking | reference + email |
| `#/account`, `#/signin` | Account, sign-in | email, Google, Facebook, phone |
| `#/wallet`, `#/points`, `#/giftcards`, `#/saved` | Wallet, loyalty points, gift cards, wishlist | |
| `#/request` | "Buy for me" item request | customer pastes a link |
| `#/add/:link` | Add by link | |

Other public pages: `/about`, `/about-en`, `/catalogue`, `/partners`, `/download`, `/carriers`, `/ship`, legal pages in `public/legal/` (terms, privacy, refunds, shipping, contact, notice, seller-terms).

### 2.3 Public API used by the shop (already exists — reuse)
Catalog `/api/catalog`, product, shops `/api/shops`, search suggestions, cart pricing, checkout, payments (Stripe), orders, tracking `POST /api/track`, wallet, points, gift cards, reviews, assistant. Reference: `docs/API.md`.

---

## 3. Hard constraints (non-negotiable)

1. **No framework, no build step.** Vanilla JS + template strings. No React/Tailwind/jQuery/CDN scripts.
2. **Escape all data** with `esc()`. No untrusted HTML.
3. **English + Arabic with full RTL.** Every new string needs Arabic. Use logical CSS (`margin-inline`, `inset-inline-*`). Numbers and prices must render correctly in RTL.
4. **Checkout and money:** never hide fees; the full total (subtotal + shipping + duty/taxes + delivery range) must be visible **before** payment. No dark patterns (fake countdowns, fake stock, pre-ticked extras, fake reviews).
5. **Accessibility:** WCAG 2.2 AA — contrast, focus, alt text, 44 px touch targets, reduced-motion support.
6. **Performance budget (mobile 4G):** LCP ≤ 2.5 s, CLS ≤ 0.1, INP ≤ 200 ms. Images lazy-loaded with fixed aspect ratios. No new web fonts unless self-hosted.
7. **Legal (EU/UK):** product safety info (GPSR manufacturer fields), withdrawal/returns info, cookie and privacy notices must stay reachable.
8. Keep all existing routes working (old links and the mobile apps depend on them).

---

## 4. Brand / design tokens (current — `public/assets/kinan.css`)

| Token | Value | Use |
|---|---|---|
| `--jade` | `#036747` | primary actions |
| `--jade-soft` | `#E8F3EC` | light accent |
| `--marigold` | `#FFBD00` | prices, highlights |
| `--ink` | `#172923` | text |
| `--muted` | `#6b7290` | secondary text |
| `--line` | `#e1e5ee` | borders |
| `--ok / --warn / --bad` | `#1f7a4d / #9a6400 / #b42318` | states |
| radius | 6 / 10 / 16 px | |
| Fonts | Bricolage Grotesque (display), Instrument Sans (body), IBM Plex Sans Arabic | self-hosted |

Dark theme exists; every proposal must include dark values. You may propose refinements, but keep jade + marigold as the identity.

---

## 5. Known issues and opportunities

1. **Performance:** `shop.html` is one ~287 KB inline app; the whole app parses before the first product shows. Opportunity: split into route modules, critical CSS, skeletons, image sizes/`srcset`, preconnect, caching headers.
2. **Home page** is functional but not editorial: no hero, weak visual hierarchy, seasonal band hard-coded. A planned "editorial home" (hero, featured grid, serif English headline) is still open (`docs/UIUX_ROLLOUT.md`).
3. **Product page:** trust signals (delivery date range, returns, seller rating, real photos, secure payment) are not grouped near the Add-to-bag button; sticky add-to-bag on mobile can be improved.
4. **Search & filters:** filter UI on mobile, empty-result recovery ("did you mean", request the item via Buy-for-me).
5. **Cart → checkout:** number of steps, address form length, guest checkout clarity, express payments (Apple Pay / Google Pay through Stripe — needs owner approval).
6. **Consistency:** mixed spacing, card styles and button sizes between pages; some strings untranslated.
7. **SEO:** hash routes (`#/p/:id`) are weak for search engines; server-rendered `/p/:id` pages exist in `src/seo.js` — check that canonical/OG tags and structured data (Product, Offer, BreadcrumbList) are complete.
8. **Trust & content:** About, returns, shipping times and contact are not prominent in the footer/home.

---

## 6. Goals

1. Faster first product render on mobile (measurable, see section 3.6).
2. A modern, distinctive, trustworthy home page with clear paths: deals, departments, shops, "buy for me".
3. Higher add-to-bag and checkout completion through clearer product pages and a shorter checkout.
4. Perfect Arabic RTL on every page.
5. One consistent component set shared with seller/admin where it makes sense.

---

## 7. Screens you must cover

Priority A: Header + search + bottom tab bar · Home · Product detail · Search/category results + filters · Cart · Checkout (layout and copy only; no change to price calculation).
Priority B: Order list/detail + tracking · Account (wallet, points, gift cards, saved) · Seller shop page · Empty/error/offline states.
Priority C: About, download, partners, footer, legal page template.

---

## 8. Out of scope

Payment provider logic, prices/margins, shipping-cost and duty formulas, supplier APIs, database, admin/seller/warehouse apps (admin has its own brief: `docs/gemini/ADMIN_REDESIGN_BRIEF.md`).

---

## 9. REQUIRED return format (so Claude can implement directly)

Return **one Markdown document** with exactly these headings:

```
# Shop update spec v1
## A. Summary and expected impact (conversion, speed, trust)
## B. Design tokens   (CSS variables light + dark, type scale, spacing, radius, shadows)
## C. Components      (name, anatomy, states, RTL notes, HTML skeleton)
## D. Screens         (per screen: purpose, mobile layout first, desktop layout, data from which API field, actions, empty/error/loading states)
## E. Flows           (browse → product → bag → checkout → confirmation; tracking; buy-for-me) with step counts before/after
## F. Performance plan (what to split, lazy-load, cache; target numbers)
## G. SEO plan        (titles, meta, structured data per page type)
## H. Copy            (table: key | English | Arabic — every new or changed string)
## I. Backend needs   (new endpoint/field: method, path, request, response — or "none")
## J. Implementation tasks for Claude (numbered, one PR each: files, acceptance criteria, test to add)
## K. Open questions for the owner
```

Optional: self-contained HTML mockups (fake data) for Home, Product, Cart and Checkout, mobile (390 px) and desktop (1440 px).

---

## 10. What Claude will do when your spec comes back (commands)

```bash
git fetch origin && git checkout -b feat/shop-update-<date> origin/main
npm install --no-audit --no-fund
npm test                                   # baseline, record counts
# local benchmark before changes: page weight, LCP (Playwright + Lighthouse on a local seed DB)
# implement tasks from section J, one commit per task
node --check src/server.js && npm test     # after every task
DATA_DIR=$(mktemp -d) PORT=3000 npm start  # local run, never production keys
# screenshots: EN + AR, light + dark, 390 px + 1440 px; re-run benchmark and compare
git push -u origin feat/shop-update-<date> # open a PR with before/after numbers
```

Release (owner only): review PR + screenshots + numbers → owner approves merge to `main` → Render auto-deploys → Claude checks kinan.shop (home, product, cart, checkout in test mode only) and reports. Rollback = revert the merge commit. Checkout changes ship in their own PR, separately approved.
