// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** HTML pages and static assets: templates, security headers, share-link tags, versioned files. */
const fs = require('fs');
const path = require('path');
const { config } = require('../config');
const db = require('../db');
const catalog = require('../services/catalog/catalog');
const shopSvc = require('../services/storefront/shop');
const seo = require('../seo');
const libya = require('../services/libya/libya');
const { endCompressed, send } = require('./respond');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
// Keep templates in memory; refresh when the underlying file changes during development.
const pageTemplates = new Map();
function pageTemplate(name) {
  const file = path.join(PUBLIC, name);
  const mtime = fs.statSync(file).mtimeMs;
  const hit = pageTemplates.get(name);
  if (hit && hit.mtime === mtime) return hit.html;
  const html = versionAssets(fs.readFileSync(file, 'utf8'));
  pageTemplates.set(name, { mtime, html });
  return html;
}
function page(res, file, { stripe: withStripe = false, head = '', title = '', body = '', edit = null } = {}) {
  // Customer pages may load analytics tools (only after the visitor accepts cookies)
  const an = ['shop.html', 'download.html'].includes(file) ? seo.analyticsCsp() : { script: '', connect: '' };
  // Stripe.js loads from js.stripe.com and its *.js.stripe.com subdomains (see Stripe's CSP guide)
  const stripeSrc = withStripe ? ' https://js.stripe.com https://*.js.stripe.com' : '';
  const headers = ({
    'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': `default-src 'self'; img-src 'self' https: data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; ` +
      `script-src 'self' 'unsafe-inline'${stripeSrc}${an.script}; connect-src 'self'${withStripe ? ' https://api.stripe.com' : ''}${an.connect}; ` +
      `frame-src ${withStripe ? 'https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com' : "'none'"}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'`
  });
  // Reuse unchanged HTML templates instead of blocking the event loop with disk I/O on every page request.
  let html = pageTemplate(file);
  if (edit) html = edit(html);
  const meta = ['shop.html', 'download.html', 'about.html', 'about-en.html'].includes(file) ? seo.verificationMeta() : '';
  if (title) html = html.replace(/<title>[^<]*<\/title>/, `<title>${attr(title)}</title>`);
  if (/name="description"/.test(head)) html = html.replace(/<meta name="description"[^>]*>\n?/, '');
  if (head || meta) html = html.replace('</head>', `${meta}${head}\n</head>`);
  // Readable content for search engines and AI crawlers; the app replaces it as soon as it starts
  if (body) html = html.replace('<main id="view" class="wrap"></main>', `<main id="view" class="wrap">${body}</main>`);
  endCompressed(res, 200, headers, html);
}

/**
 * Share links: /p/<product> and /s/<shop> carry Open Graph tags so WhatsApp, Instagram, Facebook and X
 * show the photo, name and price. People who open them land on the same page in Kinan Shop.
 */
const attr = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Same rule as sized() in public/assets/common.js (keep both in step; test/seo-jsonld.test.js checks them).
function sizedImage(u, w) {
  u = String(u || '');
  if (!/^https:\/\//.test(u)) return u;
  try {
    const h = new URL(u).hostname;
    if (/(^|\.)(alicdn\.com|aliexpress-media\.com)$/.test(h) && /\.(jpe?g|png|webp)$/i.test(u)) return `${u}_${w}x${w}q75.jpg_.webp`;
    if (/(^|\.)cjdropshipping\.com$/.test(h) && !u.includes('?')) return `${u}?x-oss-process=image/resize,w_${w},m_lfit/format,webp/quality,q_80`;
  } catch { /* not a URL */ }
  return u;
}
function shareHead({ title, description, image, url, type = 'website', price, currency, hash }) {
  const abs = (u) => (u && u.startsWith('/') ? config.publicBaseUrl + u : u);
  return [
    `<meta property="og:site_name" content="Kinan Shop">`, `<meta property="og:type" content="${attr(type)}">`,
    `<meta property="og:title" content="${attr(title)}">`, `<meta property="og:description" content="${attr(description)}">`,
    `<meta property="og:url" content="${attr(abs(url))}">`, '<meta property="og:locale" content="en_GB"><meta property="og:locale:alternate" content="ar_AR">', image ? `<meta property="og:image" content="${attr(abs(image))}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`, `<meta name="description" content="${attr(description)}">`,
    price ? `<meta property="product:price:amount" content="${attr(price)}"><meta property="product:price:currency" content="${attr(String(currency).toUpperCase())}">` : '',
    `<link rel="canonical" href="${attr(abs(url))}">`,
    `<script>if(!location.hash)history.replaceState(null,'','/${hash}')</script>`,
    // Product pages: fetch the product route module with the HTML instead of after the app starts (LCP)
    type === 'product' ? versionAssets('<link rel="modulepreload" href="/assets/route-pdp.js">') : '',
    // Product pages: start the main photo now, at the same resized URL the page will use (LCP)
    type === 'product' && image ? `<link rel="preload" as="image" href="${attr(sizedImage(image, 640))}" fetchpriority="high" referrerpolicy="no-referrer">` : ''
  ].filter(Boolean).join('\n');
}
/** Product data for the delivery country the shop remembered in the kn_cc cookie, embedded in the page so the
 *  product route paints without waiting for /api/catalog/:id. Same function and country as that API, so the
 *  prices match; the page then revalidates as usual. Nothing is embedded when the country is unknown. */
function embeddedProduct(req, id) {
  const m = (req && req.headers.cookie || '').match(/(?:^|;\s*)kn_cc=([A-Z]{2})(?:;|$)/);
  const cc = m && require('../countries').isPublicMarket(m[1]) ? m[1] : null;
  if (!cc) return '';
  try {
    const d = catalog.buyerListing(id, cc);
    return `<script type="application/json" id="kn-pdp" data-cc="${cc}">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`;
  } catch { return ''; }
}
function sharePage(res, kind, id, req) {
  try {
    if (kind === 'p') {
      const p = catalog.buyerListing(id);
      const raw = db.listings.get(id);
      const price = `${p.min_price.toFixed(2)} ${String(p.currency).toUpperCase()}`;
      const embedded = raw && raw.status === 'active' ? embeddedProduct(req, id) : '';
      return page(res, 'shop.html', { stripe: true, title: `${p.title} — ${price} | Kinan Shop`, body: raw && raw.status === 'active' ? seo.ssrProduct(raw, db.sellers.get(raw.seller_id)) : '', head: shareHead({ title: `${p.title} — ${price}`, description: `${p.shop ? `Sold by ${p.shop.name} on Kinan Shop. ` : ''}${(p.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) || 'Delivered to your door with tracking.'}`, image: p.images[0], url: `/p/${p.id}`, type: 'product', price: p.min_price.toFixed(2), currency: p.currency, hash: `#/p/${p.id}` }) + (raw && raw.status === 'active' ? seo.productJsonLd(raw, db.sellers.get(raw.seller_id)) : '<meta name="robots" content="noindex">') + embedded });
    }
    const s = shopSvc.getShop(id);
    return page(res, 'shop.html', { stripe: true, title: `${s.name} — Kinan Shop`, body: seo.ssrList({ title: s.name, intro: s.description, seller_id: s.id }), head: shareHead({ title: `${s.name} on Kinan Shop`, description: s.description || `${s.products} products, delivered to your door with tracking.`, image: s.cover || s.logo, url: `/s/${s.id}`, hash: `#/s/${s.id}` }) });
  } catch { return page(res, 'shop.html', { stripe: true, head: '<meta name="robots" content="noindex">' }); } // unavailable product or shop: not a copy of the homepage for search engines
}

/** kinan.shop/ly, and /ly/p/<product> with its photo, name and price for WhatsApp and Facebook. */
function libyaPage(req, res, p) {
  const abs = (u) => attr(config.publicBaseUrl + u);
  const noindex = '<meta name="robots" content="noindex">';
  const head = (title, description, url, image) => `<meta name="description" content="${attr(description)}"><meta property="og:site_name" content="KINAN ليبيا"><meta property="og:locale" content="ar_LY"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${abs(url)}"><meta property="og:image" content="${image ? attr(image) : abs('/assets/icon-512.png')}"><link rel="canonical" href="${abs(url)}">`;
  const id = p.startsWith('/ly/p/') ? p.slice(6) : '';
  if (id) {
    let o = null; try { o = libya.offerView(id, ''); } catch { /* closed, or no longer sold */ }
    if (!o || !o.availability.available) return page(res, 'ly.html', { head: noindex });
    const title = `${o.title_ar} — ${o.min_price} د.ل`;
    return page(res, 'ly.html', { title: `${title} | KINAN ليبيا`, head: head(title, (o.description_ar || 'تسوّق بالدينار الليبي مع توصيل داخل ليبيا.').slice(0, 200), `/ly/p/${id}`, o.images[0]) });
  }
  return page(res, 'ly.html', { head: libya.open() ? head('KINAN ليبيا', 'متجر ليبيا المستقل: الأسعار بالدينار الليبي، والتوصيل إلى مدينتك.', '/ly') : noindex });
}

const DOWNLOAD_APPS = {
  shop: { name: 'Kinan Shop', favicon: '/assets/favicon-48.png', touch: '/assets/apple-touch-icon.png' },
  seller: { name: 'Kinan Seller', favicon: '/assets/favicon-seller-48.png', touch: '/assets/apple-touch-icon-seller.png' },
  ship: { name: 'Kinan Ship', favicon: '/assets/favicon-ship-48.png', touch: '/assets/apple-touch-icon-ship.png' },
  reels: { name: 'KINAN Reels', favicon: '/assets/favicon-reels-48.png', touch: '/assets/apple-touch-icon-reels.png' },
  // The team's app: the page only links to the admin sign-in; who gets in is still the server's decision.
  warehouse: { name: 'Kinan Warehouse', favicon: '/assets/favicon-warehouse-48.png', touch: '/assets/apple-touch-icon-warehouse.png' },
  admin: { name: 'Kinan Admin', favicon: '/assets/favicon-admin-48.png', touch: '/assets/apple-touch-icon-admin.png' }
};
/** download.html holds a block for every app; only the requested app's blocks are sent. */
function downloadPage(res, key) {
  const app = DOWNLOAD_APPS[key];
  return page(res, 'download.html', { edit: (html) => html
    .replace(/<!--app:(\w+)-->([\s\S]*?)<!--\/app:\1-->/g, (m, k, block) => (k === key ? block : ''))
    .replaceAll('{{app}}', app.name).replaceAll('{{key}}', key).replaceAll('{{favicon}}', app.favicon).replaceAll('{{touch}}', app.touch) });
}

// Cache busting: every /assets/*.css|js link in a page gets ?v=<content hash>, so phones pick up
// a new deploy immediately instead of keeping yesterday's styles from their cache.
const assetVersions = new Map();
function assetVersion(name) {
  if (!assetVersions.has(name)) {
    let v = '0';
    try { v = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(PUBLIC, 'assets', name))).digest('hex').slice(0, 10); } catch { /* missing file */ }
    assetVersions.set(name, v);
  }
  return assetVersions.get(name);
}
const versionAssets = (html) => html.replace(/(["'])\/assets\/([\w.-]+\.(?:css|js))\1/g, (m, q, name) => `${q}/assets/${name}?v=${assetVersion(name)}${q}`);

// Static assets (CSS, JS, icons, manifests) — flat folder, no traversal
// One introduction page per app, each in its app's colours with its download at the top. kinan.shop opens the Shop app's
// introduction (the main site); the shop itself is at /shop.
const aboutPages = new Map([
  ['', 'about.html'],
  ['/about/en', 'about-en.html'],
  ['/about/seller', 'about-seller.html'],
  ['/about/en/seller', 'about-seller-en.html'],
  ['/about/ship', 'about-ship.html'],
  ['/about/en/ship', 'about-ship-en.html'],
  ['/about/reels', 'about-reels.html'],
  ['/about/en/reels', 'about-reels-en.html']
]);

const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf' };
function asset(res, rel, cache = 'public, max-age=3600') {
  const name = path.basename(rel);
  const type = MIME[path.extname(name)];
  const file = path.join(PUBLIC, 'assets', name);
  if (name !== rel || !type || !fs.existsSync(file)) return send(res, 404, { error: 'Not found' });
  // versioned files (…?v=hash) never change: browsers keep them a year
  if (/[?&]v=/.test(res.req?.url || '')) cache = 'public, max-age=31536000, immutable';
  if (/^(text\/|image\/svg|application\/manifest)/.test(type)) return endCompressed(res, 200, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' }, cachedFile(file));
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}
const fileCache = new Map();
function cachedFile(file) { const st = fs.statSync(file); const c = fileCache.get(file); if (c && c.mtime === st.mtimeMs) return c.buf; const buf = fs.readFileSync(file); fileCache.set(file, { mtime: st.mtimeMs, buf }); return buf; }

module.exports = { PUBLIC, page, attr, sizedImage, shareHead, sharePage, libyaPage, downloadPage, aboutPages, asset };
