// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** Public storefront: products, shops, categories, cart check, delivery quotes, tracking, photo search and configuration. */
const { config } = require('../config');
const db = require('../db');
const auth = require('../auth');
const mobileHome = require('../services/storefront/mobileHome');
const appControl = require('../services/admin/appControl');
const sellerAuth = require('../taobao/sellerAuth');
const catalog = require('../services/catalog/catalog');
const orders = require('../services/orders/orders');
const shopSvc = require('../services/storefront/shop');
const shipping = require('../services/shipping/shipping');
const google = require('../googleAuth');
const facebook = require('../facebookAuth');
const appleWeb = require('../appleAuth');
const phoneAuth = require('../phoneAuth');
const aliexpress = require('../services/suppliers/aliexpress');
const cjs = require('../services/suppliers/cj');
const { COUNTRIES } = require('../countries');
const stripe = require('../payments/stripe');
const fx = require('../services/money/fx');
const growth = require('../services/storefront/growth');
const ops = require('../services/admin/ops');
const seo = require('../seo');
const { httpError } = auth;
const eligibility = require('../services/catalog/eligibility');
const weeklyCatalogue = require('../services/catalog/weeklyCatalogue');
const { readJson, cached } = require('../http/respond');
const { throttleLight, countryOf, photoLimit, reportLimit, clientIp, reqLang, throttle, recordFailure } = require('../http/request');
const { r, BUYER } = require('../http/router');
const { shippingQuote } = require('../services/shipping/shippingQuote');

/** Errors from shoppers' browsers (assets/common.js), forwarded to Sentry when SENTRY_DSN is set. Small, throttled, no auth. */
r('POST', '/api/client-error', null, async ({ req }) => {
  throttleLight(req);
  const b = await readJson(req);
  require('../sentry').captureBrowser({ message: String(b.message || '').slice(0, 1000), stack: String(b.stack || '').slice(0, 8000), page: String(b.page || '').slice(0, 300), app: String(b.app || '').slice(0, 20) });
  return { ok: true };
});
r('GET', '/api/catalog', null, async ({ req, url }) => {
  const cc = countryOf(req, url);
  const params = { ...Object.fromEntries(url.searchParams) };
  delete params.country;
  if (cc) params.country = cc;
  // the delivery country and the eligibility data are part of the key: a change in either gives fresh results
  const out = await cached(`catalog?${new URLSearchParams(params)}|${db.version('listings')}|${db.version('sellers')}|${eligibility.version()}|${db.version('settings')}`, 30e3, () => catalog.browse(params));
  // what customers look for (free trends engine): only real searches, first page
  const q = url.searchParams.get('q'); if (q && !Number(url.searchParams.get('offset'))) { try { require('../services/catalog/trends').logSearch(q, out.total); } catch { /* never block the shop */ } }
  return out;
});
r('GET', '/api/catalog/lines', null, async ({ url }) => require('../services/orders/testOrder').lines(url.searchParams.get('items')));
r('GET', '/api/catalog/many', null, async ({ req, url }) => {
  const cc = countryOf(req, url);
  return catalog.many(url.searchParams.get('ids'), cc);
});
r('GET', '/api/catalog/:id/similar', null, async ({ req, url, params }) => { const cc = countryOf(req, url); return cached(`similar:${params.id}|${cc}|${db.version('listings')}|${db.version('sellers')}|${eligibility.version()}|${db.version('settings')}`, 60e3, () => catalog.similar(params.id, 12, cc)); });
r('GET', '/api/catalog/:id/questions', null, async ({ params }) => require('../services/ai/assistant').questionsFor(params.id));
r('POST', '/api/catalog/:id/questions', BUYER, async ({ req, params, user }) => { throttleLight(req); return require('../services/ai/assistant').ask(db.users.get(user.id), params.id, (await readJson(req)).question); });
r('POST', '/api/reports', null, async ({ req }) => { reportLimit(req); return require('../services/admin/contentReports').add(await readJson(req)); });
r('POST', '/api/assistant', null, async ({ req, url }) => { throttleLight(req); photoLimit(req); const b = await readJson(req); return require('../services/ai/assistant').chat({ messages: b.messages, currency: b.currency, lang: b.lang, country: countryOf(req, url) }); });
r('GET', '/api/catalog/:id', null, async ({ req, url, params }) => {
  const cc = countryOf(req, url);
  if (String(params.id).startsWith('lyo_')) throw httpError(404, 'Product not available');
  // prefetch=1: the shop fetched it ahead of a tap (Pdp in shop.html) — not a product view; the real open counts it
  const out = catalog.buyerListing(params.id, cc); if (url.searchParams.get('prefetch') !== '1') { try { ops.countView(db.listings.get(params.id), clientIp(req)); } catch { /* stats are best effort */ } } return out; });
r('GET', '/api/catalog/:id/reviews', null, async ({ params }) => growth.reviewsFor(params.id));
r('GET', '/api/shops', null, async ({ req, url }) => url.searchParams.has('q') ? shopSvc.searchShops(url.searchParams.get('q')) : shopSvc.listShops(reqLang(req)));
r('GET', '/api/shops/:id', null, async ({ req, params }) => shopSvc.getShop(params.id, reqLang(req)));
r('GET', '/api/shops/:id/reviews', null, async ({ params, url }) => shopSvc.shopReviews(params.id, url.searchParams.get('offset')));
r('GET', '/api/categories', null, async ({ req, url }) => { const cc = countryOf(req, url); return cached(`categories|${cc}|${db.version('listings')}|${db.version('sellers')}|${eligibility.version()}`, 60e3, () => {
  const counts = catalog.categoryCounts(cc);
  return shipping.CATEGORIES.map(([id, en, ar]) => ({ id, en, ar, count: counts[id] || 0 }));
}); });
/**
 * Cart check for a delivery country: each line is deliverable there, or the reason it is not. The shop keeps the lines
 * and blocks checkout until they are removed or become eligible.
 */
r('POST', '/api/cart/check', null, async ({ req, url }) => {
  throttleLight(req);
  const b = await readJson(req);
  const cc = require('../countries').isPublicMarket(String(b.country || '').toUpperCase()) ? String(b.country).toUpperCase() : countryOf(req, url);
  if (!cc) throw httpError(400, 'Choose a delivery country');
  const items = require('../services/catalog/publicIds').itemsIn(Array.isArray(b.items) ? b.items.slice(0, 100) : []);
  const lines = items.map((it, i) => {
    if (String(it.listing_id || '').startsWith('lyo_')) return { listing_id: it.listing_id, mp_sku_id: (b.items[i] || {}).mp_sku_id, ok: false, reason: 'not_available' };
    const l = db.listings.get(it.listing_id);
    const seller = l && db.sellers.get(l.seller_id);
    const pub = (Array.isArray(b.items) && b.items[i]) || {};
    if (!l || !['active', 'private'].includes(l.status) || !seller || seller.status !== 'active' || require('../services/catalog/kinanCatalog').hideOriginal(l)) return { listing_id: pub.listing_id, mp_sku_id: pub.mp_sku_id, ok: false, reason: 'not_available' };
    return { listing_id: pub.listing_id, mp_sku_id: pub.mp_sku_id, ...eligibility.lineStatus(l, it.mp_sku_id, cc) };
  });
  return { country: cc, enforced: eligibility.enforced(cc), ok: lines.every((x) => x.ok), lines };
});
/** A shopper confirmed a delivery country: that market moves up the verification queue (counted, nothing else kept). */
r('POST', '/api/country/confirm', null, async ({ req }) => {
  throttleLight(req);
  const cc = String((await readJson(req)).country || '').toUpperCase();
  if (!require('../countries').isPublicMarket(cc)) throw httpError(400, 'Unknown delivery country');
  eligibility.noteDemand(cc);
  return { ok: true, country: cc, enforced: eligibility.enforced(cc) };
});
/**
 * "Use my location": the browser's coordinates (rounded to about 10 km before they leave Kinan) → country, using
 * OpenStreetMap's reverse geocoder at country level. Nothing is stored. Falls back to the visitor's network country
 * (Cloudflare CF-IPCountry) when the lookup fails. Answers only Kinan markets; otherwise { country: null }.
 */
const geoCache = new Map();
r('GET', '/api/geo/country', null, async ({ req, url }) => {
  throttleLight(req);
  const C = require('../countries');
  const lat = Number(url.searchParams.get('lat')); const lon = Number(url.searchParams.get('lon'));
  let found = null; let detected = null;
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
    if (geoCache.has(key)) detected = geoCache.get(key);
    else {
      try {
        const r2 = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}`, { headers: { 'User-Agent': `KinanShop/1.0 (${config.operator.email || 'support@kinan.shop'})`, 'Accept-Language': 'en' }, signal: AbortSignal.timeout(4000) });
        if (r2.ok) { const j = await r2.json(); detected = String(j?.address?.country_code || '').toUpperCase() || null; }
      } catch { /* fall back below */ }
      if (detected) { geoCache.set(key, detected); if (geoCache.size > 2000) geoCache.delete(geoCache.keys().next().value); }
    }
  }
  if (!detected) detected = String(req.headers['cf-ipcountry'] || '').toUpperCase() || null;
  found = detected === 'UK' ? 'GB' : detected;
  return { country: C.isPublicMarket(found) ? found : null, detected: found === 'LY' ? null : found || null, in_scope: C.isPublicMarket(found) };
});
r('POST', '/api/shipping/prepare', null, async ({ req }) => { throttleLight(req); const b = await readJson(req); return cjs.prepareCountry(String(b.country_code || '').toUpperCase()); });
r('POST', '/api/shipping/quote', null, async ({ req }) => {
  if (process.env.SFC_RATES_ENABLED === 'true') throttleLight(req);
  return shippingQuote(await readJson(req));
});
r('GET', '/api/config/public', null, async () => ({ mobile_home: mobileHome.get(), app_giftcards_purchase: process.env.APP_GIFTCARDS_PURCHASE !== '0', payments_paused: process.env.PAYMENTS_PAUSED === '1' || appControl.get().checkout === false, signups_paused: appControl.get().signups === false, currency: config.currency, shipping_flat: config.shippingFlat, payments: stripe.demoMode() ? 'demo' : 'stripe', stripe_publishable_key: config.stripePublishableKey || null, cny_rate: config.cnyRate, google_signin: google.enabled(), google_native: require('../nativeAuth').googleEnabled(), apple_signin: require('../nativeAuth').appleEnabled(), apple_apps: require('../nativeAuth').appleApps(), facebook_signin: facebook.enabled(), apple_web: appleWeb.enabled(), phone_signin: phoneAuth.enabled(), whatsapp_signin: phoneAuth.whatsappEnabled(), app_signin: { google: google.enabled() ? google.CUSTOMER_APPS : [], facebook: facebook.enabled() ? google.CUSTOMER_APPS : [], apple: appleWeb.enabled() ? google.CUSTOMER_APPS : [] }, signup_email_code: require('../emailCode').enabled(), aliexpress: { import: aliexpress.apiReady(), delivery_days: config.aliexpress.deliveryDays }, cj: require('../cj/client').enabled(), banggood: require('../banggood/client').enabled(), taobao_kinan: sellerAuth.platformConnected(), ai: require('../services/ai/ai').enabled(), deals: require('../services/catalog/deals').publicDeals(), campaign: require('../services/storefront/campaigns').publicInfo(), ebay_icon: (() => { const d = db.settings.get('ebay_icon'); return d ? `/brand/ebay-icon?v=${d.at}` : null; })(), free_shipping_over: require('../cj/client').enabled() ? Number(cjs.prefs().free_ship_over) || 0 : 0, points: { per_unit: require('../services/money/points').PER_UNIT(), value: require('../services/money/points').VALUE() }, collections: [...require('../services/catalog/seasonal').publicInfo(), ...require('../services/suppliers/sourcing').publicDepartments()], countries: require('../countries').publicMarkets().sort((a, b) => a[1].localeCompare(b[1], 'en')), categories: shipping.CATEGORIES.map(([id, en, ar]) => ({ id, en, ar })), packaging: orders.PACKAGING, storage_days: orders.STORAGE_DAYS, fx: fx.publicRates(), currency_by_country: Object.fromEntries(COUNTRIES.map(([c]) => [c, fx.currencyFor(c)]).filter(([, v]) => v !== 'USD')), analytics: seo.analytics(), whatsapp: String(process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '') || null, app_links: Object.fromEntries(Object.entries({ shop_android: process.env.SHOP_ANDROID_URL, shop_ios: process.env.SHOP_IOS_URL, seller_android: process.env.SELLER_ANDROID_URL, seller_ios: process.env.SELLER_IOS_URL, ship_android: process.env.SHIP_ANDROID_URL, ship_ios: process.env.SHIP_IOS_URL }).filter(([, v]) => /^https:\/\//.test(v || ''))), brand: 'Kinan', operator: { name: config.operator.name, email: config.operator.email || null, company_number: config.operator.companyNumber || null, registered_in: config.operator.registeredIn || null, address: config.operator.address || null } }));
function cataloguePreferences(req, url) {
  const identity = auth.authenticate(req);
  const buyer = identity?.role === 'buyer' ? db.users.get(identity.id) : undefined;
  return weeklyCatalogue.readerPreferences(buyer, url.searchParams.get('lang'));
}
r('GET', '/api/catalogue/weekly', null, async ({ req, url }) =>
  weeklyCatalogue.personalize(weeklyCatalogue.current(), cataloguePreferences(req, url)));
r('GET', '/api/catalogue/weekly/pdf', null, async ({ req, res, url }) => {
  const preferences = cataloguePreferences(req, url);
  const edition = weeklyCatalogue.personalize(weeklyCatalogue.current(), preferences);
  const file = await weeklyCatalogue.download(edition, preferences);
  res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + file.name + '"',
    'Content-Length': file.body.length, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(file.body);
});
// Public tracking: order reference + the email on the order. Failed lookups count towards the sign-in limit per IP.
r('POST', '/api/track', null, async ({ req }) => {
  const ip = clientIp(req); throttle(ip); throttleLight(req);
  const b = await readJson(req);
  try { return await require('../services/orders/publicTrack').lookup({ ref: b.ref, email: b.email }); } catch (e) { if (e.status === 404) recordFailure(ip); throw e; }
});
// Global carrier directory (public): the carriers page lists them and helps customers find where to track a parcel.
r('GET', '/api/carriers', null, async ({ req, url }) => {
  throttleLight(req);
  const q = Object.fromEntries(url.searchParams);
  return require('../services/shipping/carriers/catalog').list({ region: q.region, type: q.type, q: q.q });
});
r('GET', '/api/carriers/detect', null, async ({ req, url }) => {
  throttleLight(req);
  const out = require('../services/shipping/carriers/catalog').detect(url.searchParams.get('number'));
  if (!out.number) throw httpError(400, 'Enter a tracking number (4–40 letters and digits)');
  return out;
});
r('GET', '/api/code-status', null, async ({ req, url }) => { throttleLight(req); return growth.codeStatus(url.searchParams.get('code')); });
r('POST', '/api/search/image', null, async ({ req, url }) => {
  throttleLight(req); photoLimit(req);
  const body = await readJson(req);
  const result = await require('../services/catalog/visual').search(body.image, { recognitionOnly: true });
  if (body.include_catalog === true) result.items = require('../services/catalog/visualCatalog').localMatches(result, countryOf(req, url));
  return result;
});
r('POST', '/api/search/image/suppliers', null, async ({ req, url }) => {
  throttleLight(req);
  const { query, criteria } = await readJson(req);
  return { providers: await require('../services/catalog/visualSuppliers').search(query, countryOf(req, url), criteria) };
});
// Camera search inside KINAN (services/catalog/visualCatalog.js): ranked KINAN cards, their prices, the product page, add to cart
r('POST', '/api/search/image/products', null, async ({ req, url }) => {
  throttleLight(req); photoLimit(req);
  const b = await readJson(req);
  // the supplier's image search takes at most 100 KB: the shop sends a small copy for it (visualCatalog checks the size)
  const pick = typeof b.search_image === 'string' ? b.search_image : b.image;
  const image = typeof pick === 'string' && pick.length <= 200 * 1024 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(pick) ? pick : null;
  return require('../services/catalog/visualCatalog').find({ image, recognized: { query: b.query, alternatives: b.alternatives, criteria: b.criteria }, country: countryOf(req, url), aliOnly: true, buyer: auth.authenticate(req) });
});
r('POST', '/api/search/image/quotes', null, async ({ req, url }) => { throttleLight(req); const b = await readJson(req); return require('../services/catalog/visualCatalog').quotes(b.refs, countryOf(req, url), b.status_only === true); });
r('GET', '/api/search/image/item/:ref', null, async ({ req, url, params }) => { throttleLight(req); return require('../services/catalog/visualCatalog').preview(params.ref, countryOf(req, url)); });
r('POST', '/api/search/image/item/:ref/cart', BUYER, async ({ req, url, params, user }) => { throttleLight(req); return require('../services/catalog/visualCatalog').adopt(params.ref, (await readJson(req)).option || null, countryOf(req, url), user); });
r('GET', '/api/catalog/:id/delivery', null, async ({ params, url }) => catalog.delivery(params.id, url.searchParams.get('country')));
r('GET', '/api/catalog/:id/together', null, async ({ req, url, params }) => require('../services/orders/together').view(params.id, countryOf(req, url)));
r('GET', '/api/app-status', null, async () => appControl.status());
