// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { monitorEventLoopDelay } = require('node:perf_hooks');
const jobMemory = require('./jobMemory');
const { config, configProblems } = require('./config');
const db = require('./db');
const auth = require('./auth');
const appControl = require('./services/appControl');
const sellerAuth = require('./taobao/sellerAuth');
const catalog = require('./services/catalog');
const shipping = require('./services/shipping');
const google = require('./googleAuth');
const facebook = require('./facebookAuth');
const appleWeb = require('./appleAuth');
const aliexpress = require('./services/aliexpress');
const cjs = require('./services/cj');
const stripe = require('./payments/stripe');
const mailer = require('./mailer');
const fx = require('./services/fx');
const growth = require('./services/growth');
const ops = require('./services/ops');
const seo = require('./seo');
const webhooks = require('./webhooks');
const legal = require('./legal');
const { httpError } = auth;
const libya = require('./services/libya');
const staffAccess = require('./services/staffAccess');
const { PUBLIC, page, attr, shareHead, sharePage, libyaPage, downloadPage, aboutPages, asset, sizedImage } = require('./http/pages');
const { send, readRaw, setSession } = require('./http/respond');
const { safeReturnTo, clientIp, throttle, recordFailure, APP_LANGS, reqLang } = require('./http/request');
const { routes, STREAMING, ADMIN, LYR } = require('./http/router');
require('./routes'); // fills the route table, in the order set there
const { shipFor } = require('./routes/ship');
const { retrySupplierInbox, runReclassify, startGroups, startJobs, cleanup } = require('./jobs');

/** Server errors reach the owner on Telegram, at most one every 10 minutes. */
let lastErrAlert = 0;
function errorAlert(text) {
  // The bell keeps one line per error message (counted), whatever the Telegram limit
  try { require('./services/adminNotifications').notify({ type: 'system', priority: 'critical', title: 'Server error', message: String(text).slice(0, 400), action_url: '/admin#section/system-health', key: `error:${String(text).slice(0, 120)}` }); } catch { /* the feed must never break error handling */ }
  if (Date.now() - lastErrAlert < 10 * 60e3) return; lastErrAlert = Date.now(); require('./push').telegram(`🔴 Kinan server error\n${String(text).slice(0, 400)}`);
}
process.on('unhandledRejection', (e) => { console.error('[unhandled]', e?.message || e); errorAlert(`Unhandled: ${e?.message || e}`); require('./sentry').captureException(e, { tags: { kind: 'unhandledRejection' } }); });
// best effort: the process may exit before the report leaves (behaviour on a crash is unchanged)
process.on('uncaughtExceptionMonitor', (e) => { require('./sentry').captureException(e, { tags: { kind: 'uncaughtException' } }); });

/** Kinan store staff (role kinan_store) run the shop, never its money: payouts, bank details, Stripe, terms, supplier payments. */
const STORE_STAFF_BLOCKED = /^\/api\/seller\/(payouts|payout-methods|stripe\/|terms$|verification(\/scan)?$|ebay\/(connect|disconnect)$|orders\/[^/]+\/pay$|ebay\/orders\/[^/]+\/pay$)/;
/** Routes used by Kinan Shop customers (site and apps); errors there are shown to customers. */
const CUSTOMER_PATH = /^\/(api\/(buyer|catalog|shops|categories|shipping|search|assistant|buyforme|auth|me|push|config|presence|ship|ly)(\/|$)|invoice\/)/;
const server = http.createServer(async (req, res) => {
  // HEAD = GET without the body (link checkers — banks, uptime monitors — use it). Node already leaves the body out
  // of HEAD responses (decided when the response was created), so the page is routed as a GET.
  if (req.method === 'HEAD') { req.isHead = true; req.method = 'GET'; }
  // An unparseable request target (e.g. "GET http://[ HTTP/1.1") must get a 400, not an unhandled rejection and a hung socket.
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return send(res, 400, { error: 'Bad request' }); }
  const p = url.pathname;
  let auditCtx = null; // set for routes that need a role: the admin audit trail records who did it
  let actCtx = null; // customer / seller actions: Admin → Activity log (src/activity.js)
  try {
    if (p === '/healthz') return send(res, 200, 'ok');
    // HTTPS only from now on for browsers that visited the live site (not set on plain-HTTP local runs)
    if (String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    // Send visitors of the old *.onrender.com address to the main domain (pages only; API calls and webhooks keep working)
    const host = String(req.headers.host || '').toLowerCase();
    const mainHost = new URL(config.publicBaseUrl).host;
    if ((req.method === 'GET' || req.method === 'HEAD') && host.endsWith('.onrender.com') && !mainHost.endsWith('.onrender.com') && host !== mainHost && !p.startsWith('/api/') && !p.startsWith('/webhooks/')) {
      res.writeHead(301, { Location: config.publicBaseUrl + req.url });
      return res.end();
    }
    // App link verification files (Apple / Google fetch them; served even during maintenance). See services/appLinks.js
    if (req.method === 'GET' && (p.startsWith('/.well-known/') || p === '/apple-app-site-association')) {
      const file = require('./services/appLinks').wellKnown(p);
      if (file !== undefined) {
        if (!file) return send(res, 404, 'Not configured');
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
        return res.end(JSON.stringify(file));
      }
    }
    // Control centre: maintenance and pauses set by the owner (webhooks, staff apps and sign-in always pass)
    const held = appControl.gate(req.method, p, () => { try { return auth.authenticate(req); } catch { return null; } });
    if (held) {
      const ra = { 'Retry-After': '600', 'Cache-Control': 'no-store' };
      if (held.api || req.method !== 'GET') return send(res, held.status, appControl.refusal(held), ra);
      res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'", 'X-Content-Type-Options': 'nosniff', ...ra });
      return res.end(appControl.page(held.app));
    }
    if (req.method === 'GET') {
      // The old English introduction lives at /about/en/; /about is the main site itself now
      if (p === '/en' || p === '/en/') { res.writeHead(301, { Location: '/about/en/' + url.search, 'Cache-Control': 'public, max-age=3600' }); return res.end(); }
      if (p === '/about' || p === '/about/') { res.writeHead(301, { Location: '/' + url.search, 'Cache-Control': 'public, max-age=3600' }); return res.end(); }
      // The "Copy the code" button of the welcome email: a plain path, which mail apps pass on better than a # link
      const codeLink = p.match(/^\/code\/([\w-]{3,24})\/?$/);
      if (codeLink) { res.writeHead(302, { Location: `/shop#/code/${codeLink[1]}`, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }); return res.end(); }
      // Payment returns, sign-in errors, referral and install links, and searches still open the shop
      if (p === '/' && ['order', 'login_error', 'ref', 'install', 'q'].some((key) => url.searchParams.has(key))) {
        res.writeHead(302, { Location: '/shop' + url.search, 'Cache-Control': 'no-store' });
        return res.end();
      }
      // The team page is no longer public: old links open the admin sign-in
      if (/^\/about\/(en\/)?admin\/?$/.test(p)) { res.writeHead(301, { Location: '/admin', 'Cache-Control': 'public, max-age=3600' }); return res.end(); }
      const aboutPage = aboutPages.get(p.replace(/\/$/, ''));
      if (aboutPage) return page(res, aboutPage, { head: seo.siteJsonLd() });
      // KINAN Reels: its own installable page on kinan.shop, so the shop's sign-in and cart carry over
      if (p === '/reels' || p === '/reels/') return page(res, 'reels.html', { head: `<link rel="canonical" href="${attr(config.publicBaseUrl)}/reels">` });
      // Kinan Libya: its own shop, products, prices in dinars and orders
      if (p === '/ly' || p === '/ly/' || /^\/ly\/p\/[\w-]{1,80}$/.test(p)) return libyaPage(req, res, p);
      // The shop lives at /shop (also the installed app's start page)
      if (p === '/shop' || p === '/shop/') return page(res, 'shop.html', { stripe: true, head: seo.siteJsonLd() + `<link rel="canonical" href="${attr(config.publicBaseUrl)}/shop">`, body: seo.ssrList({ title: 'Kinan Shop — delivered to your door', intro: 'Shop home and kitchen, fashion, electronics, beauty, toys and gifts on Kinan. Delivered to Europe, the UK and worldwide with tracking.', limit: 60 }) });
      const catPage = p.match(/^\/c\/([a-z_]{2,20})$/);
      if (catPage) {
        const cat = shipping.CATEGORIES.find(([id]) => id === catPage[1]);
        if (cat) return page(res, 'shop.html', { stripe: true, title: `${cat[1]} — Kinan Shop`, body: seo.ssrList({ title: cat[1], intro: `${cat[1]} delivered to your door with tracking — ${cat[2]}.`, category: cat[0] }), head: seo.listJsonLd(cat[1], seo.liveProducts().filter(({ l }) => (l.category || 'other') === cat[0]), `/c/${cat[0]}`) + shareHead({ title: `${cat[1]} — Kinan Shop`, description: `Shop ${cat[1].toLowerCase()} on Kinan, delivered with tracking.`, url: `/c/${cat[0]}`, hash: `#/c/${cat[0]}` }) });
      }
      const il = p.match(/^\/i18n\/(fr|de|it|es)(?:-(seller|ship|staff|admin|pages))?\.json$/);
      if (il) { const d = require('./services/uilang').serve(il[1], il[2]); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' }); return res.end(JSON.stringify(d)); }
      // Site-ownership files (Banggood, Google, Pinterest …) uploaded in the admin, served from the site root
      const vf = /^\/[\w.-]{3,100}\.(html|txt|xml)$/.test(p) ? (db.settings.get('verify_files')?.files || {})[p.slice(1)] : null;
      if (vf != null) { res.writeHead(200, { 'Content-Type': `${p.endsWith('.html') ? 'text/html' : p.endsWith('.xml') ? 'application/xml' : 'text/plain'}; charset=utf-8`, 'Cache-Control': 'no-cache' }); return res.end(vf); }
      if (p === '/llms.txt') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }); return res.end(seo.llmsTxt()); }
      if (p === '/feeds/openai.jsonl') { res.writeHead(200, { 'Content-Type': 'application/jsonl; charset=utf-8', 'Cache-Control': 'public, max-age=1800' }); return res.end(seo.openaiFeed()); }
      if (p === `/${seo.indexNowKey()}.txt`) { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end(seo.indexNowKey()); }
      const inv = p.match(/^\/invoice\/(ord_[a-f0-9]{8,40})(\.pdf)?$/);
      if (inv) {
        let user = null; try { user = auth.authenticate(req); } catch { user = null; }
        const o = db.orders.get(inv[1]);
        if (!user) { res.writeHead(302, { Location: `/#/orders/${inv[1]}` }); return res.end(); }
        // Operators (restricted employees) see only an order's reference, status and date — never its invoice
        const staffInvoice = user.role !== 'operator' && ((auth.STAFF_ROLES || {})[user.role] || user.role === 'admin');
        if (!o || !(o.buyer_id === user.id || staffInvoice) || o.status === 'pending_payment') return send(res, 404, 'Invoice not found');
        if (inv[2]) { const f = ops.invoicePdf(o); res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${f.name}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); return res.end(f.body); }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" });
        return res.end(ops.invoiceHtml(o));
      }
      // App Links / Universal Links to an order (the app opens it directly; the site shows it in the shop)
      const od = p.match(/^\/orders\/([\w-]{1,80})$/);
      if (od) { res.writeHead(302, { Location: `/#/orders/${od[1]}`, 'Cache-Control': 'no-store' }); return res.end(); }
      const sh = p.match(/^\/(p|s)\/([\w-]{1,80})$/);
      if (sh) return sharePage(res, sh[1], sh[2], req);
      const dep = p.match(/^\/shop\/([a-z-]{2,30})$/);
      if (dep && require('./services/sourcing').DEPARTMENTS[dep[1]]) {
        const D = require('./services/sourcing').DEPARTMENTS[dep[1]];
        const intro = `${D.en} on Kinan: ${Object.values(D.groups).map((g) => g.en.toLowerCase()).join(', ')} — shipped fast from European and UK warehouses.`;
        return page(res, 'shop.html', { stripe: true, title: `${D.en} — fast delivery from Europe | Kinan`, body: seo.ssrList({ title: `Kinan ${D.en}`, intro, collection: dep[1] }), head: seo.listJsonLd(`Kinan ${D.en}`, seo.liveProducts().filter(({ l }) => (l.collections || []).includes(dep[1])), `/shop/${dep[1]}`) + shareHead({ title: `Kinan ${D.en} ${D.emoji}`, description: intro, url: `/shop/${dep[1]}`, hash: `#/x/${dep[1]}` }) });
      }
      if (p === '/christmas' || p === '/xmas') return page(res, 'shop.html', { stripe: true, title: 'Christmas Shop — decorations, lights & gifts | Kinan', body: seo.ssrList({ title: 'Kinan Christmas Shop', intro: 'Christmas decorations, fairy lights, Christmas jumpers, gifts and baking tools — shipped from European warehouses so they arrive before Christmas. Code XMAS10 gives 10% off.', collection: 'christmas' }), head: seo.listJsonLd('Kinan Christmas Shop', seo.liveProducts().filter(({ l }) => (l.collections || []).includes('christmas')), '/christmas') + shareHead({ title: 'Kinan Christmas Shop 🎄 — decorations, lights & gifts', description: 'Christmas decorations, lights, jumpers and gifts — shipped from European warehouses so they arrive before Christmas. Use code XMAS10 for 10% off.', image: '/assets/xmas-og.png', url: '/christmas', hash: '#/x/christmas' }) });
      if (p === '/seller') return page(res, 'seller.html');
      if (p === '/admin/ebay') {
        auth.requireRole(auth.authenticate(req), ...ADMIN);
        return page(res, 'admin-ebay.html');
      }
      if (p === '/admin/erp-dashboard' || p === '/admin/erp') {
        auth.requireRole(auth.authenticate(req), ...ADMIN);
        return page(res, 'admin/erp-dashboard.html');
      }
      if (p === '/admin') return page(res, 'admin.html');
      // Team guide: signed-in staff only; everyone else gets the admin sign-in
      if (/^\/admin\/guide(\/en)?\/?$/.test(p)) {
        const user = auth.authenticate(req);
        if (!user?.owner && !auth.isStaff(user)) { res.writeHead(302, { Location: '/admin', 'Cache-Control': 'no-store' }); return res.end(); }
        return page(res, p.includes('/en') ? 'admin/guide-en.html' : 'admin/guide.html');
      }
      if (p === '/docs/partner-api' || p === '/docs/partner-api/') return page(res, 'partner-guide.html');
      if (['/carriers', '/carriers/', '/shipping-carriers'].includes(p)) return page(res, 'carriers.html', { title: 'شركات الشحن | KINAN Shipping Carriers', head: `<link rel="canonical" href="${attr(config.publicBaseUrl)}/carriers">` });
      // KINAN eSIM: closed (404) until the owner switches the global core on
      if ((p === '/esim' || p === '/esim/') && require('./global/pg').enabled()) return page(res, 'esim.html', { head: `<link rel="canonical" href="${attr(config.publicBaseUrl)}/esim">` });
      if (p === '/partners' || p === '/partners/') return page(res, 'partners.html', { title: 'KINAN Partners — sell KINAN products in your shop' });
      if (p === '/warehouse/libya') { res.writeHead(302, { Location: '/warehouse' }); return res.end(); }
      if (p === '/admin/libya/receiving') {
        const user = auth.authenticate(req);
        auth.requireRole(user, ...LYR);
        libya.need(user, 'stock');
        return page(res, 'warehouse-libya.html');
      }
      if (p === '/warehouse') return page(res, 'warehouse.html');
      // Staff in the preview get the app; everyone else a short "opening soon" page without any price (neither is for search engines yet)
      if (p === '/ship' || p === '/ship/') return shipFor(req) ? page(res, 'ship.html', { head: '<meta name="robots" content="noindex">' }) : page(res, 'ship-soon.html');
      // One download page per app: the homepage offers Kinan Shop, the seller page Kinan Seller, Kinan Ship its own app
      if (p === '/download' || p === '/apps') return downloadPage(res, 'shop');
      if (p === '/download/seller') return downloadPage(res, 'seller');
      if (p === '/download/warehouse') return downloadPage(res, 'warehouse');
      if (p === '/download/admin') return downloadPage(res, 'admin');
      if (p === '/download/reels') return downloadPage(res, 'reels');
      if (p === '/download/ship') {
        if (shipFor(req)) return downloadPage(res, 'ship');
        res.writeHead(302, { Location: '/ship', 'Cache-Control': 'no-store' }); // not open yet: the "opening soon" page
        return res.end();
      }
      if (p === '/catalogue' || p === '/catalog') return page(res, 'catalogue.html');
      if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }); return res.end(seo.robots()); }
      if (p === '/sitemap.xml') { res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' }); return res.end(seo.sitemap(libya.open() ? ['/ly', ...libya.browse({ limit: 100 }).items.map((x) => `/ly/p/${x.id}`)] : [])); }
      if (p === '/feeds/google.xml') { res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' }); return res.end(seo.merchantFeed()); }
      if (p === '/delete-account') return page(res, 'delete-account.html');
      if (p === '/reset') return page(res, 'reset.html');
      if (legal.has(p)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=300', 'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'none'; base-uri 'none'; form-action 'none'" });
        return res.end(legal.render(p));
      }
      const im = p.match(/^\/img\/(l|s|r|c)\/([\w-]{1,80})(?:\/(\d{1,2}))?$/);
      if (im) {
        const img = im[1] === 'r' ? growth.reviewPhoto(im[2], im[3]) : catalog.imageData(im[1], im[2], im[3]);
        if (!img) return send(res, 404, { error: 'Not found' });
        res.writeHead(200, { 'Content-Type': img.type, 'Content-Length': img.body.length, 'Cache-Control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
        return res.end(img.body);
      }
      if (p === '/sw.js') { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' }); return fs.createReadStream(path.join(PUBLIC, 'sw.js')).pipe(res); }
      if (p === '/favicon.ico' || p === '/apple-touch-icon.png') return asset(res, p === '/favicon.ico' ? 'icon-192.png' : 'apple-touch-icon.png');
      if (p.startsWith('/assets/')) return asset(res, p.slice(8), url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache');
    }

    if (p === '/webhooks/taobao') {
      if (req.method !== 'POST') return send(res, 200, 'ok');
      const raw = await readRaw(req);
      if (!raw || !req.headers.authorization) return send(res, 200, 'ok'); // console "Verify" ping
      const out = webhooks.taobao(raw, req.headers);
      send(res, out.status, out.body);
      if (out.status === 200) setImmediate(() => webhooks.processInbox().catch(() => {}));
      return;
    }
    if (p === '/webhooks/cj') {
      if (req.method !== 'POST') return send(res, 200, { ok: true });
      const raw = await readRaw(req);
      // CJ checks the address with an unsigned test call when webhooks are registered: answer 200 but only act on signed messages
      if (!cjs.verify(raw, req.headers.sign)) { if (req.headers.sign) console.warn('[cj] webhook with a bad signature — ignored'); return send(res, 200, { ok: true }); }
      const out = await webhooks.queueSupplier('cj', raw);
      send(res, out.status, out.body);
      if (out.status === 200) setImmediate(retrySupplierInbox);
      return;
    }
    if (p === '/webhooks/ebay/deletion') {
      return await require('./routes/ebayDeletionWebhook').handle(req, res, { url, send, readRaw, publicBaseUrl: config.publicBaseUrl });
    }
    if (p === '/webhooks/nss') {
      if (req.method !== 'POST') return send(res, 200, { ok: true });
      const raw = await readRaw(req); const n = require('./services/nss');
      if (!n.verify(raw, req.headers['x-nss-signature'])) { if (req.headers['x-nss-signature']) console.warn('[nss] webhook with a bad signature — ignored'); return send(res, 200, { ok: true }); }
      const out = await webhooks.queueSupplier('nss', raw);
      send(res, out.status, out.body);
      if (out.status === 200) setImmediate(retrySupplierInbox);
      return;
    }
    if (p === '/webhooks/chinadivision') {
      // Signed and encrypted. Only the opened event is stored; a repeat has the same content and is kept once. They count error_code 0 as received.
      if (req.method !== 'POST') return send(res, 405, { error_code: 1 });
      const event = require('./chinadivision/client').openWebhook(await readRaw(req));
      if (!event) return send(res, 401, { error_code: 1, message: 'invalid signature' });
      const out = await webhooks.queueSupplier('chinadivision', JSON.stringify(event));
      send(res, out.status, out.status === 200 ? { error_code: 0, message: 'ok', data: { event_id: event.event_id } } : { error_code: 1 });
      if (out.status === 200) setImmediate(retrySupplierInbox);
      return;
    }
    if (p === '/webhooks/17track') {
      // Tracking updates for Kinan Ship. Only messages signed with our 17TRACK key are stored; the work happens after the answer.
      if (req.method !== 'POST') return send(res, 405, { ok: false });
      const raw = await readRaw(req);
      if (!require('./ship/tracking').verify(raw, req.headers.sign)) return send(res, 401, { ok: false });
      const out = await webhooks.queueSupplier('track17', raw);
      send(res, out.status, out.body);
      if (out.status === 200) setImmediate(retrySupplierInbox);
      return;
    }
    if (p === '/webhooks/warehouse') {
      // SFC / 4PX warehouse events (ERP). Inert unless ERP_ENABLED=1 and WAREHOUSE_WEBHOOK_SECRET are set (503 otherwise).
      if (req.method !== 'POST') return send(res, 405, { ok: false });
      const out = await require('./services/carriers/warehouseWebhook').handleWarehouseWebhook(await readRaw(req), req.headers);
      return send(res, out.status, out.body);
    }
    if (p === '/webhooks/roamify' && require('./global/pg').enabled()) {
      // Affiliate orders for KINAN eSIM. Only signed calls are read; a repeated one changes nothing (src/global/affiliate/tracking.js).
      if (req.method !== 'POST') return send(res, 405, { ok: false });
      const out = await require('./global/affiliate/tracking').receive('roamify', await readRaw(req), req.headers);
      return send(res, out.status, out.body);
    }
    if (p === '/webhooks/stripe' && req.method === 'POST') {
      const out = await webhooks.stripeHook(await readRaw(req), req.headers);
      return send(res, out.status, out.body);
    }
    if (p === '/auth/facebook' && req.method === 'GET') {
      const app = facebook.knownApp(url.searchParams.get('app')) ? url.searchParams.get('app') : 'shop';
      try { res.writeHead(302, { Location: facebook.authorizeUrl(app, url.searchParams.get('next'), url.searchParams.get('lang') || reqLang(req), url.searchParams.get('challenge')), 'Cache-Control': 'no-store' }); }
      catch (e) { res.writeHead(302, { Location: `${facebook.homeFor(app)}?login_error=${encodeURIComponent(e.message)}` }); }
      return res.end();
    }
    if (p === '/auth/facebook/callback' && req.method === 'GET') {
      throttle(clientIp(req));
      try {
        const out = await facebook.callback({ code: url.searchParams.get('code'), state: url.searchParams.get('state'), error: url.searchParams.get('error') });
        if (out.token) setSession(res, out.token, out.role);
        res.writeHead(302, { Location: out.redirect, 'Cache-Control': 'no-store' });
      } catch (e) {
        recordFailure(clientIp(req));
        if ((e.status || 500) >= 500) console.error('[facebook]', e.message);
        res.writeHead(302, { Location: `${e.home || '/'}?login_error=${encodeURIComponent(e.message)}` });
      }
      return res.end();
    }
    if (p === '/auth/facebook/delete' && req.method === 'POST') {
      try {
        const body = new URLSearchParams((await readRaw(req)).toString('utf8'));
        return send(res, 200, facebook.deletionRequest(body.get('signed_request')));
      } catch (e) { return send(res, e.status || 400, { error: e.message }); }
    }
    if (p === '/auth/apple' && req.method === 'GET') {
      const app = appleWeb.knownApp(url.searchParams.get('app')) ? url.searchParams.get('app') : 'shop';
      try { res.writeHead(302, { Location: appleWeb.authorizeUrl(app, url.searchParams.get('next'), url.searchParams.get('lang') || reqLang(req), url.searchParams.get('challenge')), 'Cache-Control': 'no-store' }); }
      catch (e) { res.writeHead(302, { Location: `${appleWeb.homeFor(app)}?login_error=${encodeURIComponent(e.message)}` }); }
      return res.end();
    }
    if (p === '/auth/apple/callback' && req.method === 'POST') { // Apple answers with a form POST; 303 → the next page is a GET
      throttle(clientIp(req));
      try {
        const f = new URLSearchParams((await readRaw(req)).toString('utf8'));
        const out = await appleWeb.callback({ code: f.get('code'), state: f.get('state'), error: f.get('error'), user: f.get('user') });
        if (out.token) setSession(res, out.token, out.role);
        res.writeHead(303, { Location: out.redirect, 'Cache-Control': 'no-store' });
      } catch (e) {
        recordFailure(clientIp(req));
        if ((e.status || 500) >= 500) console.error('[apple]', e.message);
        res.writeHead(303, { Location: `${e.home || '/'}?login_error=${encodeURIComponent(e.message)}` });
      }
      return res.end();
    }
    if (p === '/auth/google' && req.method === 'GET') {
      const app = google.knownApp(url.searchParams.get('app')) ? url.searchParams.get('app') : 'shop';
      try { res.writeHead(302, { Location: google.authorizeUrl(app, url.searchParams.get('next'), url.searchParams.get('lang') || reqLang(req), url.searchParams.get('challenge')), 'Cache-Control': 'no-store' }); }
      catch (e) { res.writeHead(302, { Location: `${google.homeFor(app)}?login_error=${encodeURIComponent(e.message)}` }); }
      return res.end();
    }
    if (p === '/auth/google/callback' && req.method === 'GET') {
      throttle(clientIp(req));
      try {
        const out = await google.callback({ code: url.searchParams.get('code'), state: url.searchParams.get('state'), error: url.searchParams.get('error') });
        if (out.token) setSession(res, out.token, out.role);
        res.writeHead(302, { Location: out.redirect, 'Cache-Control': 'no-store' });
      } catch (e) {
        recordFailure(clientIp(req));
        if ((e.status || 500) >= 500) console.error('[google]', e.message);
        res.writeHead(302, { Location: `${e.home || '/'}?login_error=${encodeURIComponent(e.message)}` });
      }
      return res.end();
    }
    if (p === '/oauth/google-ads/callback' && req.method === 'GET') {
      try { await require('./services/keywords').handleCallback(url.searchParams.get('code'), url.searchParams.get('state')); res.writeHead(302, { Location: '/admin?gads=connected#keywords' }); }
      catch (e) { console.warn('[keywords] connect failed:', e.message); res.writeHead(302, { Location: `/admin?login_error=${encodeURIComponent(url.searchParams.get('error') || e.message)}` }); }
      return res.end();
    }
    if (p === '/brand/ebay-icon' && req.method === 'GET') {
      const d = db.settings.get('ebay_icon');
      if (!d) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': d.type, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', ...(d.type === 'image/svg+xml' ? { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}) });
      return res.end(Buffer.from(d.data, 'base64'));
    }
    if (p === '/oauth/ebay/callback' && req.method === 'GET') {
      const q = url.searchParams;
      console.log(`[ebay] sign-in returned (${req.method}, keys: ${[...q.keys()].join(',') || 'none'}, ref: ${String(req.headers.referer || '').split('?')[0]}): code ${q.get('code') ? 'yes' : 'no'}, state ${q.get('state') ? 'yes' : 'no'}${q.get('error') ? `, error ${q.get('error')}: ${q.get('error_description') || ''}` : ''}`);
      try { const acct = await require('./ebay/client').handleCallback(q.get('code'), q.get('state')); console.log(`[ebay] connected (${acct})`); res.writeHead(302, { Location: acct === 'kinan' ? '/admin?ebay=connected#ebay' : '/seller?ebay=connected#/ebay' }); }
      catch (e) { console.warn('[ebay] connect failed:', e.message); require('./services/ebay').noteError?.(e.message); res.writeHead(302, { Location: `/admin?login_error=${encodeURIComponent(q.get('error_description') || e.message)}#ebay` }); }
      return res.end();
    }
    if (p === '/oauth/aliexpress/callback' && req.method === 'GET') {
      try { await aliexpress.handleCallback(url.searchParams.get('code'), url.searchParams.get('state')); res.writeHead(302, { Location: '/admin?aliexpress=connected' }); }
      catch (e) { res.writeHead(302, { Location: `/admin?login_error=${encodeURIComponent(e.message)}` }); }
      return res.end();
    }
    if (p === '/oauth/callback') {
      try {
        const { return_to, platform } = await sellerAuth.handleCallback(url.searchParams.get('code'), url.searchParams.get('state'));
        if (platform) { res.writeHead(302, { Location: safeReturnTo(return_to) || '/admin?taobao=connected' }); return res.end(); }
        // Native seller app: deep link back (e.g. myapp://taobao-connected)
        const back = safeReturnTo(return_to);
        if (back) { res.writeHead(302, { Location: back }); return res.end(); }
        return send(res, 200, 'Distribution Platform account connected. You can return to the app.');
      } catch (e) { return send(res, e.status || 400, `Connection failed: ${e.message}`); }
    }

    // Partner API v1 (B2B, server-to-server keys): handled separately with problem+json errors
    if (p.startsWith('/api/partner/connect/') && await require('./partner/connectors/http').handle(req, res, p, url)) return;
    if (p.startsWith('/api/partner/') && await require('./partner/http').handle(req, res, p, url)) return;
    // Public API v1 and its documentation (off unless PUBLIC_API_ENABLED=1). It answers only its own paths: the app's /api/v1 routes stay below
    if ((p.startsWith('/api/v1/') || p.startsWith('/api/docs')) && await require('./publicApi').handle(req, res, p, url, { ip: clientIp(req) })) return;

    for (const rt of routes) {
      if (rt.method !== req.method) continue;
      const m = p.match(rt.re);
      if (!m) continue;
      const ctx = { req, res, url, params: m.groups || {} };
      if (require('./activity').wants(req.method, rt.pattern)) actCtx = { pattern: rt.pattern, params: ctx.params, user: auth.authenticate(req) }; // before the handler: sign-out still knows who
      // Remember each person's app language so emails and notifications reach them in it
      const hl = req.headers['x-kinan-lang'];
      if (APP_LANGS.includes(hl)) { const lu = auth.authenticate(req); const rec = lu && db.users.get(lu.id); if (rec && rec.lang !== hl) db.users.update(rec.id, { lang: hl }); }
      if (rt.roles) {
        const user = auth.authenticate(req);
        auditCtx = { user, params: ctx.params };
        // An employee (operator) reaches a route outside their own role only through a section the owner granted them
        // (src/services/staffAccess.js: exact method + pattern). They then act with the least role the route accepts.
        const granted = user && user.role === 'operator' && !rt.roles.includes('operator') ? staffAccess.grantFor(db.users.get(user.id), req.method, rt.pattern) : null;
        if (granted) ctx.user = { ...user, role: rt.roles.find((x) => !['admin', 'seller', 'buyer'].includes(x)) || 'admin', employee: 'operator', granted };
        else Object.assign(ctx, auth.requireRole(user, ...rt.roles));
        auditCtx.user = ctx.user || user;
        if (ctx.user?.store_staff && STORE_STAFF_BLOCKED.test(p)) throw httpError(403, 'Only the owner can do this for the Kinan store');
        // A temporary password (shops created by the company) must be replaced before anything else
        if (p.startsWith('/api/seller/') && p !== '/api/seller/password' && p !== '/api/seller/me' && db.users.get(ctx.user?.id)?.must_change_password) throw httpError(403, 'Please choose a new password first');
        const needsSellerTerms = p.startsWith('/api/seller/') && ctx.seller &&
          !['/api/seller/terms', '/api/seller/verification', '/api/seller/verification/scan'].includes(p) &&
          (req.method !== 'GET' || p === '/api/seller/taobao/connect');
        if (needsSellerTerms && ctx.seller.terms?.version !== auth.SELLER_TERMS_VERSION) {
          throw httpError(403, 'Please accept the current Seller Terms in Seller Center');
        }
      }
      const out = await rt.handler(ctx);
      if (out === STREAMING) return; // the handler keeps this response open (server-sent events)
      if (req.auditStaffUser) auditCtx = { user: req.auditStaffUser, params: {} };
      if (auditCtx) { try { require('./audit').record({ req, path: p, user: auditCtx.user, status: res.statusCode >= 300 && res.writableEnded ? res.statusCode : 200, params: auditCtx.params }); } catch (e) { console.error('[audit]', e.message); } }
      if (actCtx) { try { require('./activity').record({ req, method: req.method, pattern: actCtx.pattern, path: p, user: ctx.user || actCtx.user, status: res.statusCode >= 300 && res.writableEnded ? res.statusCode : 200, params: actCtx.params, out }); } catch (e) { console.error('[activity]', e.message); } }
      if (res.writableEnded) return; // handler wrote its own response (e.g. a CSV download)
      return send(res, req.method === 'POST' && /register|checkout$|products$|manual$|products\/aliexpress$|staff|requests$/.test(p) ? 201 : 200, out ?? { ok: true });
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    const status = e.status || (e.name === 'TaobaoApiError' ? 502 : 500);
    if (!auditCtx && req.auditStaffUser) auditCtx = { user: req.auditStaffUser, params: {} };
    if (auditCtx) { try { require('./audit').record({ req, path: p, user: auditCtx.user, status, params: auditCtx.params, error: e.message }); } catch { /* never block the answer */ } }
    if (actCtx) { try { require('./activity').record({ req, method: req.method, pattern: actCtx.pattern, path: p, user: actCtx.user, status, params: actCtx.params, error: e.message }); } catch { /* never block the answer */ } }
    const errorId = status >= 500 ? require('crypto').randomBytes(4).toString('hex') : undefined;
    if (status >= 500) { console.error('[error]', errorId, req.method, p, e.code || '', e.message); errorAlert(`${req.method} ${p}: ${e.message} (${errorId})`); require('./sentry').captureException(e, { method: req.method, path: p, tags: { error_id: errorId, status } }); }
    // Customers never see internal or supplier error text (it can name a supplier or a system): a plain message and an id
    // that matches the server log. Staff and seller pages keep the full message, which they need to act on it.
    if (CUSTOMER_PATH.test(p) && (status === 500 || status === 502 || e.name === 'TaobaoApiError')) {
      return send(res, status, { error: status === 502 ? 'A service we rely on did not answer. Please try again in a moment.' : 'Something went wrong on our side. Please try again.', error_id: errorId });
    }
    const TB_MSG = { SETTLE_NOT_FINISH: 'Your Taobao (TaoWorld) distributor account has not finished onboarding yet. Complete the registration at distributor.taobao.global, then try again.' };
    send(res, status, { error: TB_MSG[e.code] || e.message || 'Error', code: e.code, request_id: e.requestId, ...(e.details && status < 500 ? { details: e.details } : {}), ...(errorId ? { error_id: errorId } : {}) });
  }
});

/** KINAN_COPY_MODE=1: a region move is copying the database. Serve only /healthz and a "moving" page; never touch
    the database (no init, no jobs, no writes), so the copy is not overwritten. Remove the variable to start normally. */
function copyModeServer() {
  const http = require('http');
  return http.createServer((req, res) => {
    if (req.url === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok (copy mode)'); }
    res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8', 'Retry-After': '600', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KINAN</title><p style="font:16px system-ui;margin:40px;text-align:center">KINAN is moving to a faster server. Back in a few minutes.<br><span dir="rtl">Kinan تنتقل إلى خادم أسرع. نعود خلال دقائق.</span></p>');
  });
}

if (require.main === module && process.env.KINAN_COPY_MODE === '1') {
  copyModeServer().listen(config.port, '0.0.0.0', () => console.log(`[copy-mode] database untouched; serving /healthz on :${config.port}. Remove KINAN_COPY_MODE to start normally.`));
} else if (require.main === module) (async () => {
  try { await db.init(); } catch (e) { console.error('[db] could not connect to PostgreSQL:', e.message); process.exit(1); }
  auth.bootstrapAdmin();
  try { auth.secureOwnerAccounts(); } catch (e) { console.error('[auth] securing owner accounts:', e.message); }
  // The Kinan store (official shop, KINAN logo on product cards) is marked from the start, not only once Admin opens it
  try { const k = auth.kinanStore(); console.log(`[kinan-store] ${k.id} "${k.shop_name}"${k.logo ? ' (own logo)' : ' (KINAN logo)'}`); } catch (e) { console.error('[kinan-store]', e.message); }
  fx.apply();
  growth.ensureWelcome();
  const problems = configProblems();
  if (problems.length) console.warn('[config]', problems.join(' | '));
  const eventLoop = monitorEventLoopDelay({ resolution: 50 });
  eventLoop.enable();
  const heapLimit = jobMemory.heapLimitMib();
  console.info('[perf] memory limit', { heap_limit_mib: heapLimit });
  setInterval(() => {
    const lag = Math.round(eventLoop.max / 1e6);
    eventLoop.reset();
    const memory = jobMemory.snapshot();
    if (lag >= 250 || memory.rss_mib >= 350 || memory.heap_mib >= heapLimit * 0.8) {
      console.warn('[perf] runtime pressure', { event_loop_max_ms: lag, ...memory, active_jobs: jobMemory.activeJobs() });
    }
  }, 30000).unref();
  server.listen(config.port, '0.0.0.0', () => {
    console.log(`Kinan on :${config.port}  store: /  seller: /seller  admin: /admin  warehouse: /warehouse`);
    console.log(`OAuth callback: ${config.redirectUri}`);
    require('./ship/easypostCheck').onStart(); // Kinan Ship: EasyPost connection report in the log (read-only)
    require('./ship/dhlCheck').onStart(); // Kinan Ship and Shop: DHL rates and tracking report in the log (read-only)
  });
  // Each receiver retries its own inbox; pending events are also loaded when it restarts.
  retrySupplierInbox();
  setInterval(retrySupplierInbox, 30e3).unref();
  // one process runs the scheduled jobs: see src/jobOwner.js (RUN_JOBS, JOBS_SERVICE, PostgreSQL advisory lock)
  const jobOwner = require('./jobOwner');
  const { groups, unknown } = jobOwner.plan(); // same lock either way: two servers never run the same jobs at once
  const some = groups.length > 0 && groups[0] !== 'all';
  if (unknown.length) console.warn(`[jobs] JOB_GROUPS: unknown name(s) ignored: ${unknown.join(', ')} (known: ${jobOwner.GROUPS.join(', ')})`);
  if (some) console.log(`[jobs] only these job groups run here: ${groups.join(', ')}`);
  jobOwner.run(some ? () => startGroups(groups) : startJobs, { pool: db.pgPool(), ...(some ? { env: { ...process.env, RUN_JOBS: '1' } } : {}) }).catch((e) => console.error('[jobs]', e.message));
  try { require('./services/kyc').enforce(); } catch (e) { console.error('[kyc]', e.message); }
  // Brevo: add/check the site's domain now, then every 30 minutes until it is authenticated
  const mailDomain = () => mailer.setupDomain().catch((e) => console.error('[mail] domain setup:', e.message));
  // MAIL_SELFTEST=a@x,b@y sends one test email to each address at start-up (to check sending and forwarding), then remove it
  if (process.env.MAIL_SELFTEST) mailDomain().then(async () => {
    for (const to of process.env.MAIL_SELFTEST.split(',').map((x) => x.trim()).filter(Boolean)) {
      const rec = await mailer.send({ to, subject: `Kinan test email to ${to}`, title: 'Email is working', lines: [`Sent from ${mailer.sender().email} to ${to}.`, 'If this reached your inbox, sending and forwarding work.'], kind: 'test' });
      console.log(`[mail] self-test to ${to}: ${rec ? rec.status : 'skipped'}${rec?.error ? ` — ${rec.error}` : ''}`);
    }
  });
  else mailDomain(); setInterval(() => { const d = mailer.domainStatus(); if (!d || !d.authenticated || !d.sender_ready) mailDomain(); }, 30 * 60e3).unref();
  // Exchange rates: now, then every 6 hours (refreshes when older than 20 hours)
  fx.refresh().catch((e) => console.warn('[fx]', e.message));
  setInterval(() => fx.refresh().catch((e) => console.warn('[fx]', e.message)), 6 * 3600e3).unref();
  require('./services/uptime').setup().then((r) => { if (r.ok) console.log(`[uptime] monitoring on (${r.created ? 'new monitor' : 'monitor already there'})`); }).catch((e) => console.warn('[uptime]', e.message));
  try { sellerAuth.adoptOwnerToken(); } catch (e) { console.warn('[taobao] adopt:', e.message); }
  // Christmas Shop: the XMAS10 coupon, and the CJ import once after deploy (after the CJ webhooks/options work)
  // eBay: say which keys are set (names only, never values) and whether eBay accepts them
  { const near = Object.keys(process.env).filter((k) => /ebay/i.test(k));
    if (near.length) {
      console.log(`[ebay] keys found: ${near.map((k) => JSON.stringify(k)).join(', ')} · missing: ${['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET', 'EBAY_RUNAME'].filter((k) => !String(process.env[k] || '').trim()).join(', ') || 'none'}`);
      if (require('./ebay/client').configured()) require('./ebay/client').checkKeys().then((r) => { console.log(`[ebay] ${r}`); const c = require('./ebay/client'); if (c.connected()) { c.whoAmI().catch((e) => console.warn('[ebay] GetUser:', e.message)); setTimeout(() => require('./cj/client').background(() => require('./services/ebay').autopick()).catch((e) => console.warn('[ebay] autopick', e.message)), 60000);
        setTimeout(() => { try { console.log('[ai] claude credit:', JSON.stringify(require('./services/ai').claudeCredit())); } catch { /* optional */ } }, 20000);
        // once: a full check of the eBay seller account, to the log and Telegram (no listing)
        setTimeout(() => { if (!db.settings.get('ebay_review_v2')) { db.settings.insert({ id: 'ebay_review_v2', at: Date.now() }); const L = require('./services/ebayLaunch'); L.review().then(async (rv) => { console.log('[ebay] account check:', JSON.stringify(rv).slice(0, 3000)); await require('./push').telegram(L.reviewText(rv, !rv.ok).replace(/ — (⛔ NOT listing|✅ all good, listing now)/, ' (account check)')); }).catch((e) => console.warn('[ebay] account check', e.message)); } }, 75000);
        // once (17 Nov): account review for selling in the EU from EU warehouses — account facts + how many products sit in EU warehouses
        setTimeout(() => { if (db.settings.get('ebay_review_eu_v1')) return; db.settings.insert({ id: 'ebay_review_eu_v1', at: Date.now() }); const L = require('./services/ebayLaunch'); const SF = require('./services/shipsFrom'); const kin = require('./services/buyforme').systemSeller().id;
          const EU = SF.EU; const live = db.listings.all((x) => x.seller_id === kin && x.status === 'active' && x.fulfillment === 'direct');
          const by = {}; let ae = 0; for (const x of live) { if (x.source === 'cj' && EU.has(String(x.cj_from || '').toUpperCase())) by[x.cj_from] = (by[x.cj_from] || 0) + 1; if (x.source === 'aliexpress' && (x.skus || []).some((k) => EU.has(SF.originOfSku(k) || '') && k.stock > 0)) ae++; }
          console.log(`[ebay-eu] products in EU warehouses: CJ ${JSON.stringify(by)} · AliExpress with an EU warehouse ${ae} · all live supplier products ${live.length}`);
          L.review().then((rv) => console.log(`[ebay-eu] review ${JSON.stringify(rv).slice(0, 3800)}`)).catch((e) => console.warn('[ebay-eu] review', e.message)); }, 70e3).unref?.();
        // once: forget the cached eBay policies so the next listing picks up a return policy that accepts returns
        if (!db.settings.get('ebay_policies_reset_v1')) { db.settings.insert({ id: 'ebay_policies_reset_v1', at: Date.now() }); const st = db.settings.get('ebay_state'); if (st?.policies) db.settings.update('ebay_state', { policies: null }); }
        // once (17 Nov, owner): sell on eBay.de from European warehouses only (no UK/China stock), German listings; one test product first
        setTimeout(async () => { if (db.settings.get('ebay_de_switch_v1')) return; db.settings.insert({ id: 'ebay_de_switch_v1', at: Date.now() });
          try {
            const E = require('./services/ebay'); E.savePrefs({ marketplace: 'EBAY_DE', from: 'DE,ES,PL,FR,IT,CZ,NL,AT,BE', max_qty: 1 });
            const r = await require('./services/ebayLaunch').launch({ n: 1 });
            console.log(`[ebay-de] test launch ${JSON.stringify({ picked: r.picked, listed: r.listed, failed: r.failed, skipped: r.skipped?.slice(0, 5), blockers: r.review?.blockers, warnings: r.review?.warnings, ready: r.review?.facts?.ready_by_warehouse })}`.slice(0, 3800));
          } catch (e) { console.warn('[ebay-de] test launch failed:', e.message); }
        }, 100e3).unref?.();
        // once: the owner's first eBay launch (check everything, then 10 products priced against competitors)
        setTimeout(() => { if (!db.settings.get('ebay_launch_v3')) { db.settings.insert({ id: 'ebay_launch_v3', at: Date.now() }); if (!db.settings.get('ebay_launch_v1')) db.settings.insert({ id: 'ebay_launch_v1', at: Date.now() }); require('./cj/client').background(() => require('./services/ebayLaunch').launch({ n: 10 })).catch((e) => console.warn('[ebay] launch', e.message)); } }, 120000); } }).catch((e) => console.warn(`[ebay] key check: ${e.message}`));
    } }
  // once: a sample cart reminder (with the shop's real product photos) to the owner
  setTimeout(() => { try { if (!db.settings.get('test_cart_mail_v1') && !process.env.NODE_TEST_CONTEXT) { const to = config.adminGoogleEmails[0] || config.bootstrapAdminEmail; if (to) { db.settings.insert({ id: 'test_cart_mail_v1', at: Date.now() }); require('./services/growth').testCartMail(to).then((m) => console.log('[mail] test cart email:', m?.status)).catch((e) => console.warn('[mail] test cart:', e.message)); } } } catch (e) { console.warn('[mail] test cart:', e.message); } }, 60e3).unref();
  // once: sort the whole shop into departments (products imported before departments existed showed nowhere)
  setTimeout(() => { try { if (!db.settings.get('reclassify_v1') && !process.env.NODE_TEST_CONTEXT) { db.settings.insert({ id: 'reclassify_v1', at: Date.now() }); require('./cj/client').background(() => runReclassify(require('./services/sourcing'))).catch((e) => console.warn('[classify]', e.message)); } } catch (e) { console.warn('[classify]', e.message); } }, 45e3).unref();
  try { require('./services/seasonal').ensureCoupon(); } catch (e) { console.warn('[xmas] coupon:', e.message); }
  setTimeout(() => { try { if (require('./services/seasonal').autoStart()) console.log('[xmas] Christmas Shop import queued'); } catch (e) { console.warn('[xmas]', e.message); } }, 20e3).unref();
  // Banggood: sign in once at start so the logs show whether the keys and the server IP are accepted
  if (require('./banggood/client').enabled()) require('./banggood/client').token({ force: true }).then(() => console.log('[banggood] connected — keys and server IP accepted')).catch((e) => console.warn('[banggood] not connected:', e.message));
  if (require('./cj/client').enabled()) require('./cj/client').background(async () => { await cjs.registerWebhooks().catch((e) => console.warn('[cj] webhooks:', e.message)); await cjs.upgradeOptions().catch((e) => console.warn('[cj] options:', e.message)); });
  if (config.appKey) require('./taobao/check').check().then((r) => console.log(`[taobao] app ${config.appKey}: ${r.ok ? 'connected' : 'NOT accepted'} — ${r.message}`)).catch((e) => console.warn('[taobao] check failed:', e.message));
  if (require('./nss/client').enabled()) require('./nss/client').check().then((r) => { console.log(`[nss] NextSmartShip ${process.env.NSS_CUSTOMER_CODE || ''}: ${r.ok ? 'connected' : 'NOT connected'} — ${r.message}`); if (r.ok) require('./services/nss').registerWebhook().catch((e) => console.warn('[nss] webhook:', e.message)); });
  stripe.setup().then((r) => { if (r.ok) console.log(`[stripe] ready (${r.mode} mode)`); }).catch((e) => console.error('[stripe] setup failed:', e.message));
  // Render stops the instance with SIGTERM: write pending changes first
  let stopping = false;
  const stop = async () => {
    if (stopping) return;
    stopping = true;
    setTimeout(() => { console.error(`[stop] ${db.pendingWrites()} change(s) could not be saved in time`); process.exit(1); }, 25e3).unref(); // Render kills the process after 30 seconds
    // Let requests in progress finish (up to 8 seconds), so what they change is saved too
    await Promise.race([new Promise((done) => server.close(done)), new Promise((done) => setTimeout(done, 8e3))]);
    // Exit right after the last write. Not db.close(): it waits for every connection, and the scheduled jobs hold one
    try { await db.flush(); } catch { /* exiting */ }
    process.exit(0);
  };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
})();

module.exports = { sizedImage, copyModeServer, server, safeReturnTo, cleanup, clientIp };
