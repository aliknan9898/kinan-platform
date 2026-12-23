// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* "My products": the KINAN products a partner store picked, by product id or by pasting a KINAN product link, and a
 * ready-made file to import them into the store's own platform (Shopify, WooCommerce, or any other with CSV import).
 *
 *   POST   /selections              { product: "kp_…" | "https://kinan.shop/p/lst_…" | "lst_…" }
 *   GET    /selections?market=DE    the picked products, as the catalogue shows them to this store
 *   DELETE /selections/{product_id}
 *   GET    /selections/export?market=DE&format=shopify|woocommerce|generic&markup=40   CSV file
 *
 * Only products the store may see (its markets and categories) can be picked; the catalogue rules stay in catalog.js. */
'use strict';
const db = require('../db');
const catalog = require('./catalog');
const { PartnerError } = catalog;

const MAX = 1000;

/** A product id from what the partner pasted: a KINAN link, a listing id or a partner product id. */
function productIdFrom(input, env) {
  const s = String(input || '').trim().slice(0, 500);
  const kp = s.match(/\bkp_[A-Za-z0-9_]{1,80}\b/); if (kp) return kp[0];
  const lst = s.match(/\blst_([A-Za-z0-9]{4,60})\b/); if (lst) return env === 'sandbox' ? null : `kp_${lst[1]}`;
  return null;
}

function stateFor(env, pid) { return db.partner_state.get(`${env}:${pid}`); }
function marketOf(ctx, market) {
  const m = String(market || ctx.store.entitlements.markets[0] || '').toUpperCase();
  if (!ctx.store.entitlements.markets.includes(m)) throw new PartnerError(422, 'UNSUPPORTED_DESTINATION', 'Market not enabled', `Market ${m || '(none)'} is not enabled for your store.`);
  return m;
}
const mine = (ctx) => db.partner_selections.all((x) => x.store_id === ctx.store.id && x.env === ctx.env);

function view(ctx, sel, market, locale) {
  let product = null; let state = 'available';
  try { product = catalog.product(ctx, sel.product_id, { market, locale }); } catch { state = 'unavailable'; }
  return { product_id: sel.product_id, added_at: new Date(sel.created_at).toISOString(), state, product };
}

function add(ctx, body) {
  catalog.sync(ctx.env);
  const pid = productIdFrom(body?.product, ctx.env);
  if (!pid) {
    const hint = ctx.env === 'sandbox' && /lst_/.test(String(body?.product || '')) ? ' Sandbox keys only see the test products (kp_sbx_…); real KINAN products need a live key.' : '';
    throw new PartnerError(400, 'INVALID_INPUT', 'Unknown product', `Send a KINAN product link or a product id (kp_…).${hint}`, { errors: [{ field: 'product', code: 'invalid' }] });
  }
  const st = stateFor(ctx.env, pid);
  if (!st || !st.base.active) throw new PartnerError(404, 'RESOURCE_NOT_FOUND', 'Product not available to partners', 'This product is not (yet) offered to partner stores.');
  const market = ctx.store.entitlements.markets.find((m) => catalog.entitled(ctx.store, st.base, m));
  if (!market) throw new PartnerError(422, 'UNSUPPORTED_DESTINATION', 'Not available in your markets', 'This product is not offered in the markets enabled for your store.');
  let sel = db.partner_selections.find((x) => x.store_id === ctx.store.id && x.env === ctx.env && x.product_id === pid);
  const existed = Boolean(sel);
  if (!sel) {
    if (mine(ctx).length >= MAX) throw new PartnerError(422, 'LIMIT_REACHED', 'Too many products', `A store can pick up to ${MAX} products.`);
    sel = db.partner_selections.insert({ store_id: ctx.store.id, env: ctx.env, product_id: pid });
  }
  return { $status: existed ? 200 : 201, body: view(ctx, sel, market, String(body?.locale || 'en')) };
}

function list(ctx, { market, locale }) {
  catalog.sync(ctx.env);
  const m = marketOf(ctx, market); const l = /^[a-z]{2}(-[A-Z]{2})?$/.test(String(locale || '')) ? locale : 'en';
  const data = mine(ctx).sort((a, b) => b.created_at - a.created_at).map((s) => view(ctx, s, m, l));
  return { market: m, data, total: data.length };
}

function remove(ctx, pid) {
  const sel = db.partner_selections.find((x) => x.store_id === ctx.store.id && x.env === ctx.env && x.product_id === pid);
  if (!sel) throw new PartnerError(404, 'RESOURCE_NOT_FOUND', 'Not in your products');
  db.partner_selections.remove(sel.id);
  return { product_id: pid, removed: true };
}

// ---------- CSV for the partner's own platform ----------
const cell = (v) => { let s = v === null || v === undefined ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
const csvOf = (rows) => rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
const money = (minor) => (minor / 100).toFixed(2);
function retail(minor, markup) { const v = (minor / 100) * (1 + markup / 100); return (Math.ceil(v) - 0.01 < v ? Math.ceil(v) + 0.99 : Math.ceil(v) - 0.01).toFixed(2); }
const handle = (t, id) => `${String(t || 'kinan-product').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'kinan-product'}-${id.slice(-6).toLowerCase()}`;
const optionText = (v) => Object.values(v.options || {}).filter(Boolean).join(' / ') || 'Standard';
const optionName = (v) => Object.keys(v.options || {})[0] || 'Option';

function exportCsv(ctx, url) {
  const q = url.searchParams;
  const format = ['shopify', 'woocommerce', 'generic'].includes(q.get('format')) ? q.get('format') : 'generic';
  const markup = Math.min(300, Math.max(0, Number(q.get('markup') ?? 40) || 0));
  const { market, data } = list(ctx, { market: q.get('market'), locale: q.get('locale') || 'en' });
  const items = data.filter((x) => x.product);
  const site = String(require('../config').config.publicBaseUrl || 'https://kinan.shop').replace(/\/$/, '');
  let rows;
  if (format === 'shopify') {
    rows = [['Handle', 'Title', 'Body (HTML)', 'Vendor', 'Type', 'Tags', 'Published', 'Option1 Name', 'Option1 Value', 'Variant SKU', 'Variant Inventory Qty', 'Variant Inventory Policy', 'Variant Price', 'Cost per item', 'Variant Requires Shipping', 'Image Src', 'Image Position', 'Status']];
    for (const { product: p } of items) {
      const h = handle(p.title, p.product_id);
      p.variants.forEach((v, i) => rows.push([h, i ? '' : p.title, i ? '' : (p.description || ''), i ? '' : 'KINAN', i ? '' : p.category_id, i ? '' : 'kinan', i ? '' : 'FALSE', optionName(v), optionText(v), v.sku, v.availability.sellable_quantity ?? (v.availability.state === 'in_stock' ? 10 : 0), 'deny', retail(v.wholesale_unit_price_ex_tax.amount_minor, markup), money(v.wholesale_unit_price_ex_tax.amount_minor), 'TRUE', i ? '' : (p.media[0]?.url || ''), i ? '' : 1, 'draft']));
      p.media.slice(1).forEach((m, j) => rows.push([h, '', '', '', '', '', '', '', '', '', '', '', '', '', '', m.url, j + 2, '']));
    }
  } else if (format === 'woocommerce') {
    rows = [['Type', 'SKU', 'Name', 'Published', 'Short description', 'Description', 'In stock?', 'Stock', 'Regular price', 'Images', 'Categories', 'Tags']];
    for (const { product: p } of items) for (const v of p.variants) {
      rows.push(['simple', v.sku, p.variants.length > 1 ? `${p.title} — ${optionText(v)}` : p.title, 0, optionText(v), p.description || '', v.availability.state === 'in_stock' ? 1 : 0, v.availability.sellable_quantity ?? '', retail(v.wholesale_unit_price_ex_tax.amount_minor, markup), p.media.map((m) => m.url).join(', '), p.category_id, 'kinan']);
    }
  } else {
    rows = [['product_id', 'variant_id', 'sku', 'title', 'option', 'wholesale_price_ex_tax', 'suggested_retail_price', 'currency', 'availability', 'image_url', 'more_images', 'market', 'kinan_api']];
    for (const { product: p } of items) for (const v of p.variants) {
      rows.push([p.product_id, v.variant_id, v.sku, p.title, optionText(v), money(v.wholesale_unit_price_ex_tax.amount_minor), retail(v.wholesale_unit_price_ex_tax.amount_minor, markup), v.wholesale_unit_price_ex_tax.currency, v.availability.state, p.media[0]?.url || '', p.media.slice(1).map((m) => m.url).join(' '), market, `${site}/api/partner/v1/catalog/products/${p.product_id}?market=${market}`]);
    }
  }
  return { csv: { name: `kinan-products-${format}-${market}.csv`, body: csvOf(rows) } };
}

module.exports = { add, list, remove, exportCsv, productIdFrom };
