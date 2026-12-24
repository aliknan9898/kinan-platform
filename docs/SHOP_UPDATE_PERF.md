# Shop update — before/after performance (local probe)

Measured with `scripts/shop-perf-check.js`: local server with temporary data, 24 seeded products,
390x844 viewport, Lighthouse-like slow 4G (150 ms RTT, 1.6 Mbps down, 750 kbps up), 4x CPU slowdown,
external hosts blocked, median of 3 runs. These are branch-to-branch comparisons on the same machine,
not production field data (no CDN, no real supplier images).

| Page | Metric | `main` (before) | PR 11 branch (after) | Budget |
|---|---|---|---|---|
| Home `/shop#/` | LCP | 3008 ms | 1556 ms | ≤ 2500 ms |
| Home | CLS | 0.042 | 0.017 | ≤ 0.1 |
| Home | INP proxy (tap → next paint) | 4 ms | 3 ms | ≤ 200 ms |
| Home | Transfer | 629 KB | 589 KB | — |
| Product `/p/:id` | LCP | 3048 ms | 3100 ms | ≤ 2500 ms ❌ |
| Product | CLS | 0.092 | 0.014 | ≤ 0.1 |
| Product | INP proxy | 1 ms | 4 ms | ≤ 200 ms |
| Product | Transfer | 734 KB | 712 KB | — |

## Findings
- **Home**: the shell/route split (PR 4) halves LCP on a phone over slow 4G.
- **Product CLS**: the footer rendered near the top before the route and was then pushed down
  (0.29 + 0.10 shift). `#view` now reserves the viewport height; CLS is 0.014.
- **Product LCP** is still over budget in this probe. The main image is requested only after the
  route module and `/api/catalog/:id` have loaded (request starts at ~2.2 s). Added in PR 11:
  `modulepreload` of `route-pdp.js` on `/p/:id` and `fetchpriority="high"` on the main image.
  Recommended next step (needs a decision): preload the sized main image from the server head,
  which requires the server to compute the same resized URL as `K.sized()` in `common.js`.
- The fixture image is a 128 KB local PNG; real supplier images are resized by URL, so field LCP may differ.

The INP proxy is not a field INP measurement; use real-user data (e.g. CrUX) after release.

## Follow-up (PR 12): server preload of the main photo
The `/p/:id` head now preloads the main photo at the same resized URL the page renders
(`sizedImage()` in `src/http/pages.js` mirrors `sized()` in `common.js`; a test keeps them equal).
The photo request moved from ~2.2 s to ~1.0 s and is downloaded once.

| Page | Metric | PR 11 | PR 12 | Budget |
|---|---|---|---|---|
| Product `/p/:id` | LCP | 3100 ms | 2920 ms | ≤ 2500 ms ❌ |
| Product | CLS | 0.014 | 0.014 | ≤ 0.1 |

What remains: the photo is painted only after `/api/catalog/:id` returns and the product route renders.
Embedding the product data in the HTML would remove that round trip, but the price depends on the
buyer's delivery country, so it needs a design decision (country-aware server render) to avoid showing a
wrong price. The test photo is a 128 KB PNG; resized supplier photos (WebP, 640 px) are usually smaller,
so field LCP may already be within budget. Confirm with real-user data after release.

## Follow-up (PR 13): product data in the page for a known delivery country
The shop keeps the confirmed delivery country in a `kn_cc` cookie (two-letter code, set by
`countryCookie()` in `core.js`). When `/p/:id` is requested with it, the server embeds
`catalog.buyerListing(id, country)` — the same call and country as `/api/catalog/:id` — in
`<script type="application/json" id="kn-pdp">`. The product route uses it only when the country
matches `window.KinanCountry`, once, and then revalidates against the API as before.
No country cookie (first visit, or Libya, which the shop does not confirm this way): nothing is embedded.

| Case | Product render (photo element in place) | LCP |
|---|---|---|
| Country unknown | 2520 ms | 2900 ms |
| Country known (returning visitor) | 1579 ms | 2884 ms |

The API wait is gone for returning visitors. In this probe, LCP is now limited by the bytes of the
128 KB test PNG sharing a 1.6 Mbps link with ~600 KB of first-load scripts and styles; a resized
supplier photo (WebP, 640 px) is typically far smaller. Next levers if field data stays over budget:
smaller first-load JavaScript (core.js) and font subsetting.
