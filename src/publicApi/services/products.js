// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* The partner's own products: import, sync, AI clean-up and reads. Prices are worked out when read, from the stored
   supplier cost and today's markup, so a pricing change in the admin panel applies at once. Costs never leave KINAN. */
'use strict';
const pg = require('../pg');
const kc = require('../crypto');
const pricing = require('../../partner/pricing');
const catalog = require('../../partner/catalog');
const sources = require('./sources');
const events = require('./events');
const page = require('./page');
const { fail, notFound, invalid } = require('../errors');

const J = JSON.stringify;
const price = (ctx, cost) => pricing.wholesaleUnit(cost, { markup_pct: ctx.markup_pct });
const iso = (d) => (d ? new Date(d).toISOString() : null);

function view(ctx, p) {
  return {
    product_id: p.id, source: p.source, source_id: p.source_ref, source_url: p.source_url, external_id: p.external_id, status: p.status, version: p.version,
    title: p.title, description: p.description, translations: p.translations, keywords: p.keywords, images: p.images, category: p.category, weight_grams: p.weight_grams, ai_state: p.ai_state, currency: 'EUR',
    variants: p.variants.map((v) => ({ variant_id: v.variant_id, sku: v.sku, options: v.options, image: v.image || null, stock: v.stock, weight_grams: v.weight_grams, price_minor: price(ctx, v.cost_minor) })),
    synced_at: iso(p.synced_at), created_at: iso(p.created_at), updated_at: iso(p.updated_at)
  };
}
/** A KINAN catalogue product in the same shape. */
const catalogueView = (p) => ({
  product_id: p.product_id, source: 'kinan', source_id: p.product_id, source_url: null, external_id: null, status: 'active', version: p.version, title: p.title, description: p.description || '', translations: {}, keywords: [], images: p.media.map((m) => m.url),
  category: p.category_id, weight_grams: p.variants[0]?.weight_grams ?? null, ai_state: 'none', currency: 'EUR',
  variants: p.variants.map((v) => ({ variant_id: v.variant_id, sku: v.sku, options: v.options, image: null, stock: v.availability.sellable_quantity ?? (v.availability.state === 'in_stock' ? 1 : 0), weight_grams: v.weight_grams, price_minor: v.wholesale_unit_price_ex_tax.amount_minor })),
  synced_at: p.variants[0]?.availability.checked_at || null, created_at: null, updated_at: null
});

// ---------- reads ----------
function market(ctx, country = 'DE') {
  if (!(ctx.store.entitlements.markets || []).includes(country)) throw invalid('country', `The KINAN catalogue is offered in: ${ctx.store.entitlements.markets.join(', ')}`);
  return country;
}
async function list(ctx, { source, status, q, limit = 50, cursor, country }) {
  if (source === 'kinan') { const r = catalog.snapshot(ctx, { market: market(ctx, country), locale: 'en', limit, cursor }); return { data: r.data.map(catalogueView), next_cursor: r.next_cursor }; }
  const where = []; const values = [];
  if (source) { values.push(source); where.push(`source = $${values.length + 2}`); }
  if (status) { values.push(status); where.push(`status = $${values.length + 2}`); }
  if (q) { values.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`); where.push(`title ILIKE $${values.length + 2}`); }
  const r = await page(ctx, 'api_partner_products', { type: `products:${source || ''}:${status || ''}:${kc.sha256(q || '').slice(0, 8)}`, where, values, limit, cursor });
  return { data: r.rows.map((p) => view(ctx, p)), next_cursor: r.next_cursor };
}
const row = (ctx, id) => pg.one('SELECT * FROM api_partner_products WHERE id = $1 AND partner_id = $2 AND env = $3', [id, ctx.partner.id, ctx.env]);
async function get(ctx, id, { country } = {}) {
  if (id.startsWith('kp_')) return catalogueView(catalog.product(ctx, id, { market: market(ctx, country), locale: 'en' }));
  const p = await row(ctx, id); if (!p) throw notFound('Product'); return view(ctx, p);
}

// ---------- jobs ----------
const variantsOf = (productId, list2) => list2.map(({ ref, ...v }) => ({ variant_id: `pv_${kc.sha256(`${productId}:${ref}`).slice(0, 20)}`, ref, ...v }));

async function importItem(ctx, item) {
  const { source, ref, url } = sources.identify(item);
  const seen = await pg.one('SELECT id FROM api_partner_products WHERE partner_id = $1 AND env = $2 AND source = $3 AND source_ref = $4', [ctx.partner.id, ctx.env, source, ref]);
  if (seen) {
    if (item.external_id) await pg.q('UPDATE api_partner_products SET external_id = $2 WHERE id = $1', [seen.id, item.external_id]);
    return { ...(await syncItem(ctx, { product_id: seen.id })), created: false };
  }
  const p = await sources.fetchProduct(ctx.env, source, ref);
  if (!p.variants.length) throw fail(422, 'NO_PRICED_OPTIONS', 'The product has no option with a price');
  const id = kc.id('prd');
  const out = await pg.tx(async (c) => {
    const r = await c.query(`INSERT INTO api_partner_products (id, partner_id, env, source, source_ref, source_url, external_id, title, description, original, images, variants, category, weight_grams)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) ON CONFLICT (partner_id, env, source, source_ref) DO NOTHING RETURNING *`,
    [id, ctx.partner.id, ctx.env, source, ref, url, item.external_id || null, p.title, p.description, J({ title: p.title, description: p.description }), J(p.images), J(variantsOf(id, p.variants)), p.category, p.weight_grams]);
    if (!r.rowCount) return null; // imported by a parallel job a moment ago
    await events.send(c, ctx.env, ctx.store.id, 'product.synced', id, 1, { product_id: id, status: 'active', version: 1 });
    return id;
  });
  return out ? { product_id: id, created: true } : importItem(ctx, item);
}

/** Refresh stock, cost and photos from the source. Text that was cleaned up by AI is kept. */
async function syncItem(ctx, { product_id: id }) {
  const p = await row(ctx, id); if (!p) throw notFound('Product');
  let fresh = null;
  try { fresh = await sources.fetchProduct(ctx.env, p.source, p.source_ref, p.original.sandbox); } catch (e) { if (e.code !== 'PRODUCT_NOT_FOUND') throw e; }
  return pg.tx(async (c) => {
    const cur = (await c.query('SELECT * FROM api_partner_products WHERE id = $1 FOR UPDATE', [id])).rows[0];
    const status = fresh ? 'active' : 'unavailable';
    const variants = fresh ? variantsOf(id, fresh.variants) : cur.variants.map((v) => ({ ...v, stock: 0 }));
    const old = new Map(cur.variants.map((v) => [v.variant_id, v]));
    const changes = variants.filter((v) => old.has(v.variant_id) && price(ctx, old.get(v.variant_id).cost_minor) !== price(ctx, v.cost_minor))
      .map((v) => ({ variant_id: v.variant_id, old_price_minor: price(ctx, old.get(v.variant_id).cost_minor), new_price_minor: price(ctx, v.cost_minor) }));
    const text = fresh && cur.ai_state !== 'done' ? { title: fresh.title, description: fresh.description } : { title: cur.title, description: cur.description };
    const original = fresh ? { ...cur.original, title: fresh.title, description: fresh.description } : cur.original;
    const images = fresh ? fresh.images : cur.images;
    // jsonb does not keep key order, so compare in one canonical form
    const canon = require('../../partner/orders').internal.canon;
    const changed = canon([status, variants, text, images]) !== canon([cur.status, cur.variants, { title: cur.title, description: cur.description }, cur.images]);
    const u = (await c.query(`UPDATE api_partner_products SET status = $2, variants = $3, title = $4, description = $5, original = $6, images = $7, version = version + $8, synced_at = now(), updated_at = CASE WHEN $8 = 1 THEN now() ELSE updated_at END WHERE id = $1 RETURNING version`,
      [id, status, J(variants), text.title, text.description, J(original), J(images), changed ? 1 : 0])).rows[0];
    await events.send(c, ctx.env, ctx.store.id, 'product.synced', id, u.version, { product_id: id, status, version: u.version });
    if (changes.length) await events.send(c, ctx.env, ctx.store.id, 'product.price_changed', id, u.version, { product_id: id, version: u.version, currency: 'EUR', variants: changes });
    return { product_id: id, changed, price_changed: changes.length > 0 };
  });
}

const PROMO = /\b(hot sale|free shipping|dropshipping|drop shipping|wholesale|best price|factory direct|new style|new arrival|high quality|20\d\d new|20\d\d)\b|[!★☆✨🔥]+/giu;
const tidy = (s) => s.replace(PROMO, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/ ([.,])/g, '$1').trim();
/** Title and description clean-up. Sandbox: fixed rules, no AI cost. Production: KINAN's AI copywriter (English and Arabic). */
async function clean(ctx, original) {
  if (ctx.env === 'sandbox') { const title = tidy(original.title) || original.title; return { title, description: tidy(original.description).replace(/^[\s.]+$/gm, '').trim(), keywords: title.toLowerCase().split(/\s+/).filter((x) => x.length > 2).slice(0, 8), translations: {} }; }
  const ai = require('../../services/ai/ai');
  if (!ai.enabled()) throw fail(503, 'AI_UNAVAILABLE', 'The AI service is not connected');
  let r; try { [r] = await ai.copywrite([original]); } catch (e) { console.error('[public-api] ai', e.message); throw fail(503, 'AI_UNAVAILABLE', 'The AI service did not answer'); }
  if (!r?.title) throw fail(502, 'AI_UNAVAILABLE', 'The AI service gave no usable text');
  return { title: r.title, description: r.description, keywords: r.keywords || [], translations: r.title_ar ? { ar: { title: r.title_ar, description: r.description_ar } } : {} };
}
async function processItem(ctx, { product_id: id }) {
  const p = await row(ctx, id); if (!p) throw notFound('Product');
  let t;
  try { t = await clean(ctx, p.original); } catch (e) { await pg.q(`UPDATE api_partner_products SET ai_state = 'failed' WHERE id = $1`, [id]); throw e; }
  await pg.q(`UPDATE api_partner_products SET title = $2, description = $3, keywords = $4, translations = $5, ai_state = 'done', version = version + 1, updated_at = now() WHERE id = $1`, [id, t.title, t.description, J(t.keywords), J(t.translations)]);
  return { product_id: id };
}
async function startProcess(ctx, id) {
  const r = await pg.q(`UPDATE api_partner_products SET ai_state = 'queued' WHERE id = $1 AND partner_id = $2 AND env = $3 RETURNING id`, [id, ctx.partner.id, ctx.env]);
  if (!r.rowCount) throw notFound('Product');
  return require('./jobs').enqueue(ctx, 'products.process', [{ product_id: id }]);
}
async function startSync(ctx, ids) {
  const list2 = (await pg.q(`SELECT id FROM api_partner_products WHERE partner_id = $1 AND env = $2 ${ids ? 'AND id = ANY($3)' : ''} ORDER BY synced_at LIMIT 200`, ids ? [ctx.partner.id, ctx.env, ids] : [ctx.partner.id, ctx.env])).rows.map((x) => x.id);
  if (ids) { const missing = ids.filter((x) => !list2.includes(x)); if (missing.length) throw invalid('product_ids', `Not your products: ${missing.slice(0, 5).join(', ')}`); }
  if (!list2.length) throw fail(409, 'NOTHING_TO_SYNC', 'You have no imported products');
  return require('./jobs').enqueue(ctx, 'products.sync', list2.map((x) => ({ product_id: x })));
}

/** Variants for an order: imported (pv_…) and KINAN catalogue (kv_…), with price, cost and stock. */
async function resolveVariants(ctx, items) {
  const merged = new Map(); for (const i of items) merged.set(i.variant_id, (merged.get(i.variant_id) || 0) + i.quantity);
  const pv = [...merged.keys()].filter((v) => v.startsWith('pv_')); const found = new Map();
  if (pv.length) for (const p of (await pg.q(`SELECT * FROM api_partner_products p WHERE partner_id = $1 AND env = $2 AND status = 'active' AND EXISTS (SELECT 1 FROM jsonb_array_elements(p.variants) v WHERE v->>'variant_id' = ANY($3))`, [ctx.partner.id, ctx.env, pv])).rows) for (const v of p.variants) found.set(v.variant_id, { ...v, product_id: p.id, title: p.title });
  const errors = []; const lines = [];
  for (const [id, quantity] of merged) {
    let v = found.get(id); let controlled = false;
    if (!v && id.startsWith('kv_')) { const f = catalog.findVariant(ctx.env, id); if (f && f.base.active) { v = { ...f.variant, product_id: f.base.product_id, title: f.base.title.en || '' }; controlled = !!f.variant.quantity_backed; } }
    if (!v) { errors.push({ field: id, code: 'not_available', detail: 'Unknown or unavailable variant' }); continue; }
    if (v.stock < quantity) { errors.push({ field: id, code: 'insufficient_stock', detail: `At most ${v.stock}` }); continue; }
    if (quantity < (v.min_order_quantity || 1)) { errors.push({ field: id, code: 'below_minimum', detail: `Minimum ${v.min_order_quantity}` }); continue; }
    const unit = price(ctx, v.cost_minor);
    lines.push({ variant_id: id, product_id: v.product_id, title: v.title, quantity, unit_ex_tax_minor: unit, line_ex_tax_minor: unit * quantity, cost_minor: v.cost_minor * quantity, weight_grams: (v.weight_grams || 500) * quantity, controlled, stock_on_hand: v.stock });
  }
  if (errors.length) throw fail(422, 'ITEMS_NOT_AVAILABLE', 'Some items cannot be supplied', undefined, { errors });
  return lines;
}
/** Sandbox only: change what the "supplier" says, so partners can test sync and price events. */
async function sandboxChange(ctx, id, { cost_change_pct: pct = 0, stock }) {
  const p = await row(ctx, id); if (!p) throw notFound('Product');
  if (p.source === 'kinan') throw fail(422, 'NOT_SUPPORTED', 'KINAN catalogue products are changed by KINAN');
  await pg.q('UPDATE api_partner_products SET original = original || $2::jsonb WHERE id = $1', [id, J({ sandbox: { cost_factor: (p.original.sandbox?.cost_factor || 1) * (1 + pct / 100), ...(stock === undefined ? {} : { stock }) } })]);
  return require('./jobs').enqueue(ctx, 'products.sync', [{ product_id: id }]);
}
module.exports = { list, get, importItem, syncItem, processItem, startProcess, startSync, resolveVariants, sandboxChange, _tidy: tidy };
