// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Where imported products come from. Sandbox keys never call a supplier: any link or code gives an invented product that
   is always the same for the same code. Production keys read from the supplier accounts KINAN has connected. */
'use strict';
const db = require('../../db');
const { config } = require('../../config');
const { sha256 } = require('../crypto');
const { fail } = require('../errors');
const { toEurMinor } = require('../../ship/ddp');

const SOURCES = ['cj', 'aliexpress', 'banggood', 'taobao', 'tmall', '1688', 'jd', 'kinan'];
const err = (code, title, detail) => fail(422, code, title, detail);

/** { url } | { sku } | { source, source_id } → { source, ref, url }. Refuses anything that is not a known marketplace. */
function identify(item) {
  try { return read(item); } catch (e) { if (e.code && e.title) throw e; throw err('INVALID_REFERENCE', 'The product link or code was not recognised'); }
}
function read(item) {
  if (item.url) {
    let u; try { u = new URL(item.url); } catch { throw err('INVALID_REFERENCE', 'The link is not valid'); }
    const host = u.hostname.toLowerCase(); const on = (d) => host === d || host.endsWith(`.${d}`);
    if (on('cjdropshipping.com')) return { source: 'cj', ref: Object.values(require('../../services/suppliers/cj').parseRef(item.url))[0], url: item.url };
    if (on('banggood.com')) return { source: 'banggood', ref: require('../../services/suppliers/banggood').parseRef(item.url), url: item.url };
    if (on('kinan.shop')) { const m = u.pathname.match(/lst_([A-Za-z0-9]+)/); if (m) return { source: 'kinan', ref: `kp_${m[1]}`, url: item.url }; }
    let p; try { p = require('../../services/orders/buyforme').parse(item.url); } catch { throw err('SOURCE_NOT_SUPPORTED', 'This website is not supported', `Supported: ${SOURCES.join(', ')}`); }
    // Short share links have no product number in them; the supplier adapter opens them later
    return { source: p.platform, ref: p.item_id || p.url, url: p.url };
  }
  if (item.source_id) {
    if (!item.source) throw err('INVALID_REFERENCE', 'Name the source of this id', 'Send "source" together with "source_id".');
    return { source: item.source, ref: item.source_id.trim(), url: null };
  }
  if (item.sku) {
    const sku = item.sku.trim();
    if (!item.source && !/^CJ[A-Z0-9]{4,40}$/i.test(sku)) throw err('INVALID_REFERENCE', 'Name the source of this SKU', 'Only CJ SKUs are recognised without "source".');
    return { source: item.source || 'cj', ref: sku.toUpperCase(), url: null };
  }
  throw err('INVALID_REFERENCE', 'Send url, sku, or source and source_id');
}

const NAMES = [['Wireless Desk Lamp', 'lighting', 620], ['Canvas Storage Basket', 'home', 480], ['Ceramic Tea Set', 'kitchen', 1350], ['Travel Backpack', 'bags', 910], ['Bamboo Cutting Board', 'kitchen', 740], ['Kids Wooden Puzzle', 'toys', 390]];
const COLOURS = ['Black', 'White', 'Green', 'Blue', 'Grey'];
function sandboxProduct(source, ref, tweak = {}) {
  if (/not-?found/i.test(ref)) throw err('PRODUCT_NOT_FOUND', 'The supplier does not have this product');
  const h = parseInt(sha256(`${source}:${ref}`).slice(0, 8), 16);
  const [name, category, grams] = NAMES[h % NAMES.length]; const cost = 350 + (h % 2600); const factor = tweak.cost_factor || 1;
  return {
    title: `HOT SALE!!! 2026 New Style ${name} Free Shipping Dropshipping`, description: `${name} for everyday use.\n\n★★★ BEST PRICE ★★★ Wholesale factory direct.\nEasy to clean. Packed in a gift box.`,
    images: [`${config.publicBaseUrl}/api/docs/sample/${h % 5}.svg`, `${config.publicBaseUrl}/api/docs/sample/${(h + 2) % 5}.svg`], category, weight_grams: grams,
    variants: [0, 1].map((i) => ({ ref: `${ref}-${i + 1}`, sku: `SBX-${String(h).slice(0, 6)}-${i + 1}`, options: { colour: COLOURS[(h + i) % 5] }, image: null, stock: tweak.stock ?? 20 + (h % 80), weight_grams: grams, cost_minor: Math.max(1, Math.round((cost + i * 120) * factor)) }))
  };
}
function kinanProduct(env, ref) {
  require('../../partner/catalog').sync(env);
  const st = db.partner_state.get(`${env}:${ref}`);
  if (!st || !st.base.active) throw err('PRODUCT_NOT_FOUND', 'KINAN does not offer this product to partners');
  const b = st.base; const first = (m) => (m && (m.en ?? Object.values(m)[0])) || '';
  return {
    title: first(b.title), description: first(b.description), images: b.media.map((m) => m.url), category: b.category_id, weight_grams: b.variants[0]?.weight_grams || null,
    variants: b.variants.map((v) => ({ ref: v.variant_id, sku: v.sku, options: Object.fromEntries(Object.entries(v.options || {}).map(([k, x]) => [k, typeof x === 'object' ? first(x) : String(x)])), image: null, stock: v.stock, weight_grams: v.weight_grams, cost_minor: v.cost_minor }))
  };
}
/** Supplier module answers (cj, aliexpress, banggood) share one shape: title, description, images, skus[]. */
function fromSupplier(p) {
  return {
    title: p.title, description: String(p.description || '').slice(0, 5000), images: (p.images || []).slice(0, 10), category: p.category || null, weight_grams: p.weight_kg ? Math.round(p.weight_kg * 1000) : null,
    variants: (p.skus || []).filter((s) => s.cost_sale > 0).slice(0, 200).map((s) => ({ ref: String(s.mp_sku_id), sku: s.cj_sku || String(s.mp_sku_id), options: s.opts ? Object.fromEntries(s.opts.map((o) => [o.name, o.value])) : { option: s.props || 'Standard' }, image: s.image || null, stock: Math.max(0, Math.floor(Number(s.stock) || 0)), weight_grams: s.weight_g || (p.weight_kg ? Math.round(p.weight_kg * 1000) : null), cost_minor: toEurMinor(s.cost_sale, config.currency) }))
  };
}
async function fetchProduct(env, source, ref, tweak) {
  if (source === 'kinan') return kinanProduct(env, ref);
  if (env === 'sandbox') return sandboxProduct(source, ref, tweak);
  const background = require('../../cj/client').background;
  try {
    if (source === 'cj') return fromSupplier(await background(() => require('../../services/suppliers/cj').fetchProduct(ref)));
    if (source === 'banggood') return fromSupplier(await require('../../services/suppliers/banggood').fetchProduct(ref));
    if (source === 'aliexpress') {
      const ae = require('../../services/suppliers/aliexpress'); if (!ae.apiReady()) throw err('SOURCE_NOT_CONNECTED', 'AliExpress is not connected');
      const id = await ae.resolveProductId(ref); if (!id) throw err('PRODUCT_NOT_FOUND', 'AliExpress product not found');
      return fromSupplier(await ae.fetchProduct(id));
    }
  } catch (e) {
    if (e.code && e.title) throw e;
    if (e.status === 404 || /not found/i.test(e.message)) throw err('PRODUCT_NOT_FOUND', 'The supplier does not have this product');
    console.error('[public-api] supplier', source, e.message);
    throw err('SOURCE_UNAVAILABLE', 'The supplier did not answer', 'Try again later.');
  }
  throw err('SOURCE_NOT_SUPPORTED', 'Automatic import is not available for this source', 'KINAN has no product feed for it yet.');
}
module.exports = { SOURCES, identify, fetchProduct };
