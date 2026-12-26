// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Shop extras: public store profiles, the buyer wallet, and custom item requests.
 * Linked to the Seller Center (profile fields) and the Admin dashboard (wallet adjustments, requests).
 */
const crypto = require('node:crypto');
const db = require('../db');
const { CATEGORIES } = require('./shipping');
const { config } = require('../config');
const { httpError } = require('../auth');

const money = (n) => Math.round(Number(n) * 100) / 100;
const str = (v, max) => String(v ?? '').trim().slice(0, max);

// ---------------- Store profiles ----------------

const LOGO_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_LOGO = 300 * 1024; // characters of the data URL

const MAX_COVER = 640 * 1024;
const CATEGORY_IDS = new Set(CATEGORIES.map(([id]) => id));

function profileImage(value, limit, invalid, oversized) {
  if (value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > limit) throw httpError(400, oversized);
  if (!LOGO_RE.test(value)) throw httpError(400, invalid);
  return value;
}

/** Validate the profile fields a seller may edit. Returns a patch. */
function profilePatch(b) {
  const patch = {};
  if (b.description !== undefined) patch.description = str(b.description, 600);
  if (b.return_policy !== undefined) patch.return_policy = str(b.return_policy, 1500);
  if (b.logo !== undefined) patch.logo = profileImage(b.logo, MAX_LOGO, 'Logo must be a PNG, JPEG or WebP image', 'Logo is too large — use an image under 200 KB');
  if (b.cover !== undefined) patch.cover = profileImage(b.cover, MAX_COVER, 'Cover must be a PNG, JPEG or WebP image', 'Cover image is too large');
  if (b.sections !== undefined) {
    if (!Array.isArray(b.sections) || b.sections.length > CATEGORY_IDS.size) throw httpError(400, 'Invalid shop sections');
    const seen = new Set();
    patch.sections = b.sections.map((section) => {
      const category = section?.category;
      if (!CATEGORY_IDS.has(category) || seen.has(category)) throw httpError(400, 'Invalid shop sections');
      seen.add(category);
      return { category, title: str(section.title, 60) };
    });
  }
  return patch;
}

function coverUrl(s) {
  if (!s.cover) return null;
  if (/^\/assets\//.test(s.cover)) return s.cover; // a cover shipped with the site (company shops)
  const version = crypto.createHash('sha256').update(s.cover).digest('hex').slice(0, 12);
  return '/img/c/' + s.id + '?v=' + version;
}

function storefrontSections(s) {
  if (Array.isArray(s.sections)) return s.sections;
  // Each category the shop sells in is a section; the biggest first
  const count = new Map();
  for (const l of db.listings.peek((x) => x.seller_id === s.id && x.status === 'active' && !require('./kinanCatalog').hideOriginal(x))) count.set(l.category || 'other', (count.get(l.category || 'other') || 0) + 1);
  return CATEGORIES.filter(([id]) => count.has(id)).sort((a, b) => (count.get(b[0]) - count.get(a[0])) || ((a[0] === 'other') - (b[0] === 'other')))
    .map(([category]) => ({ category, title: '' }));
}

function shopReviewId(shopId, userId) {
  return 'rev_shop_' + crypto.createHash('sha256').update(JSON.stringify([shopId, userId])).digest('hex').slice(0, 32);
}

function deliveredPurchase(shopId, buyerId) {
  const fromShop = (o) => o.buyer_id === buyerId && o.lines?.some((l) => l.seller_id === shopId);
  return db.orders.find((o) => o.status === 'delivered' && fromShop(o));
}

function reviewAccess(shopId, buyerId) {
  activeShop(shopId);
  const reviewed = Boolean(db.reviews.get(shopReviewId(shopId, buyerId)));
  return { reviewed, can_review: !reviewed && Boolean(deliveredPurchase(shopId, buyerId)) };
}

async function addShopReview(shopId, user, b) {
  activeShop(shopId);
  const id = shopReviewId(shopId, user.id);
  if (db.reviews.get(id)) throw httpError(409, 'You have already reviewed this shop');
  const order = deliveredPurchase(shopId, user.id);
  if (!order) throw httpError(403, 'You can review a shop after receiving an order from it');
  const rating = Number(b.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw httpError(400, 'Choose 1 to 5 stars');
  const review = await db.reviews.insertOnce({
    id, kind: 'shop', seller_id: shopId, order_id: order.id, user_id: user.id,
    name: str(user.name, 60).split(/\s+/)[0] || 'Kinan customer',
    rating, text: str(b.text, 1500), status: 'pending' // published after Kinan checks it (Admin → Reviews)
  });
  if (!review) throw httpError(409, 'You have already reviewed this shop');
  return { ...require('./growth').publicReview(review), pending: true };
}

function shopReviews(id, offset) {
  activeShop(id);
  const list = db.reviews.peek((r) => r.kind === 'shop' && r.seller_id === id && r.status === 'published').sort((a, b) => b.created_at - a.created_at);
  const start = Math.max(0, Math.floor(Number(offset) || 0));
  return {
    average: list.length ? Math.round(list.reduce((sum, r) => sum + r.rating, 0) * 10 / list.length) / 10 : null,
    count: list.length,
    reviews: list.slice(start, start + 12).map(require('./growth').publicReview)
  };
}

// The official Kinan store: what it shows until the owner or store staff write their own (Seller Center → Shop profile)
const KINAN_STORE = {
  description: "Kinan's official store. Thousands of products for your home, fashion, beauty, tech, kids and gifts — chosen and checked by our team, with tracked delivery across the UK and Europe, secure card payment and help from real people.",
  cover: '/assets/kinan-store-cover.jpg'
};

const DEFAULT_RETURNS = 'Returns are accepted only for items that arrive damaged or different from the listing. Contact Kinan support within 7 days of delivery with photos.';

function publicShop(s, { full = false, lang = 'en' } = {}) {
  const products = db.listings.peek((l) => l.seller_id === s.id && l.status === 'active' && !require('./kinanCatalog').hideOriginal(l)).length;
  const official = Boolean(s.official);
  return {
    id: s.id, name: s.shop_name, logo: require('./catalog').logoUrl(s), description: require('./brandShops').localizedDescription(s, lang) || (official ? KINAN_STORE.description : ''), products,
    since: s.created_at, ...(official ? { official: true } : {}), ...(s.operated_by_company ? { operator: require('../config').config.operator.name } : {}),
    ...(full ? { return_policy: s.return_policy || DEFAULT_RETURNS, cover: coverUrl(s) || (official ? KINAN_STORE.cover : null), sections: storefrontSections(s) } : {})
  };
}

function listShops(lang) {
  return db.sellers.all((s) => s.status === 'active').map((s) => publicShop(s, { lang })).filter((s) => s.products > 0)
    .sort((a, b) => b.products - a.products);
}

const shopSearchKey = (name) => String(name || '').normalize('NFKD').toLowerCase()
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function searchShops(query) {
  const q = shopSearchKey(String(query || '').slice(0, 100));
  if (!q) return [];
  return db.sellers.peek((s) => s.status === 'active' && (!s.system || s.official))
    .map((s) => {
      const key = shopSearchKey(s.shop_name);
      return { s, key, rank: key === q ? 0 : key.startsWith(q) ? 1 : key.includes(q) ? 2 : 3 };
    })
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key))
    .slice(0, 6)
    .map(({ s }) => ({ id: s.id, name: s.shop_name, logo: require('./catalog').logoUrl(s) }));
}

function activeShop(id) {
  const s = db.sellers.get(id);
  if (!s || (s.system && !s.official) || s.status !== 'active') throw httpError(404, 'Shop not found'); // the Kinan store has a shop page
  return s;
}

/** Units customers paid for in this shop; unpaid, cancelled and refunded orders do not count. */
function unitsSold(shopId) {
  let units = 0;
  for (const o of db.orders.peek((x) => x.paid_at && !['cancelled', 'refunded', 'pending_payment'].includes(x.status))) {
    for (const l of o.lines || []) if (l.seller_id === shopId && Number(l.qty) > 0) units += Number(l.qty);
  }
  return units;
}

const MIN_SOLD_SHOWN = 10; // a new shop shows no sales number until it reaches this

function getShop(id, lang) {
  const shop = publicShop(activeShop(id), { full: true, lang });
  const sold = unitsSold(id);
  return sold >= MIN_SOLD_SHOWN ? { ...shop, sold } : shop;
}

// ---------------- Wallet ----------------
// Ledger of signed amounts per buyer: credits (refunds, shipping overpay) and debits (payments, shipping underpay).

/**
 * Wallet balance that can still be spent. Money put on an unpaid order with "Use my wallet" is only taken when the
 * card pays the rest (orders.markPaid), so until then it is reserved: it must not be spent again on another order.
 * `ledger` is the plain sum of the entries; `reserved` lists what unpaid orders hold.
 */
function walletReserved(userId) {
  return db.orders.peek((o) => o.buyer_id === userId && o.status === 'pending_payment' && o.wallet_applied > 0 && !o.wallet_debited)
    .map((o) => ({ order_id: o.id, amount: money(o.wallet_applied) }));
}
function walletOf(userId) {
  const entries = db.wallet.all((w) => w.user_id === userId).sort((a, b) => b.created_at - a.created_at);
  const ledger = money(entries.reduce((a, w) => a + w.amount, 0));
  const reserved = walletReserved(userId);
  const held = money(reserved.reduce((a, r) => a + r.amount, 0));
  return { currency: config.currency, balance: money(ledger - held), ledger, reserved: held, reserved_orders: reserved, entries: entries.slice(0, 100) };
}

function walletEntry(userId, amount, reason, extra = {}) {
  const a = money(amount);
  if (!a) throw httpError(400, 'Amount must not be zero');
  const entry = db.wallet.insert({ user_id: userId, amount: a, currency: config.currency, reason: str(reason, 200) || (a > 0 ? 'Credit' : 'Debit'), ...extra });
  // Payments the customer makes, and refunds (the cancelled order or the return already says it), are not announced twice
  if (!['payment', 'shipping_due', 'refund'].includes(extra.kind)) { try { require('../notify').walletChanged(entry); } catch (e) { console.warn('[notify]', e.message); } }
  return entry;
}

/** Admin adjustment, e.g. shipping difference after weighing. Debits may not push the balance below zero. */
function adminAdjust(userId, { amount, reason }, admin) {
  const u = db.users.get(userId);
  if (!u || u.role !== 'buyer') throw httpError(404, 'Customer not found');
  const a = money(amount);
  if (!a || Math.abs(a) > 100000) throw httpError(400, 'Enter an amount (use a minus sign to deduct)');
  if (!str(reason, 200)) throw httpError(400, 'Enter a reason — the customer sees it');
  if (a < 0 && walletOf(userId).balance + a < 0) throw httpError(409, 'Balance is too low for this deduction');
  walletEntry(userId, a, reason, { by: admin.id, kind: 'adjustment' });
  return walletOf(userId);
}

// ---------------- Custom item requests ----------------

const REQ_STATUS = ['new', 'quoted', 'listed', 'declined', 'accepted'];

function createRequest(buyer, b) {
  const note = str(b.note, 1000);
  const rawLink = str(b.link, 2000);
  if (!rawLink && !note) throw httpError(400, 'Paste a product link or describe the item');
  const bfm = require('./buyforme');
  const parsed = rawLink ? bfm.parse(rawLink) : null;
  const link = parsed ? parsed.url : '';
  const qty = Math.floor(Number(b.qty) || 1);
  if (!(qty >= 1 && qty <= 999)) throw httpError(400, 'Invalid quantity');
  const open = db.requests.all((r) => r.buyer_id === buyer.id && r.status === 'new').length;
  if (open >= 10) throw httpError(429, 'You have 10 open requests — please wait for answers first');
  const priceCny = b.price_cny === '' || b.price_cny === undefined || b.price_cny === null ? null : money(b.price_cny);
  if (priceCny !== null && !(priceCny > 0 && priceCny < 1e6)) throw httpError(400, 'Invalid price');
  let est = null;
  if (priceCny) { try { est = bfm.estimate({ price_cny: priceCny, qty, country_code: str(b.country_code, 2).toUpperCase() }); } catch { est = null; } }
  require('../push').telegram(`🔗 Buy-for-me request${parsed ? ` (${parsed.platform_name})` : ''}: ${str(b.title, 80) || parsed?.title || link || note.slice(0, 80)}${priceCny ? ` — ¥${priceCny}` : ''} × ${qty}\n${config.publicBaseUrl}/admin`);
  return db.requests.insert({
    buyer_id: buyer.id, link, note, qty, status: 'new', reply: '', quote: null, listing_id: null,
    platform: parsed?.platform || null, platform_name: parsed?.platform_name || null, item_id: parsed?.item_id || null,
    title: str(b.title, 200) || parsed?.title || '', variant: str(b.variant, 200), price_cny: priceCny, estimate: est
  });
}

const buyerRequestView = ({ id, link, note, qty, status, reply, quote, listing_id, created_at, updated_at, platform_name, title, variant, price_cny, estimate }) => ({ id, link, note, qty, status, reply, quote, listing_id, created_at, updated_at, platform_name, title, variant, price_cny, estimate, currency: config.currency });

function adminRequests() {
  return db.requests.all().sort((a, b) => b.created_at - a.created_at).map((r) => ({ ...r, buyer: db.users.get(r.buyer_id)?.email || '—' }));
}

function answerRequest(id, b) {
  const r = db.requests.get(id);
  if (!r) throw httpError(404, 'Request not found');
  if (r.status === 'accepted') throw httpError(409, 'The customer already accepted this price');
  const patch = {};
  if (b.status !== undefined) { if (!REQ_STATUS.includes(b.status)) throw httpError(400, 'Invalid status'); patch.status = b.status; }
  if (b.reply !== undefined) patch.reply = str(b.reply, 1000);
  if (b.title !== undefined && b.title !== null && String(b.title).trim()) patch.title = str(b.title, 200);
  if (b.weight_kg !== undefined && b.weight_kg !== null && b.weight_kg !== '') { const w = Number(b.weight_kg); if (!(w > 0 && w < 100)) throw httpError(400, 'Invalid weight'); patch.weight_kg = w; }
  if (b.price_cny !== undefined && b.price_cny !== null && b.price_cny !== '') { const c = money(b.price_cny); if (!(c > 0)) throw httpError(400, 'Invalid cost'); patch.price_cny = c; }
  if (b.quote !== undefined) { const q = b.quote === null || b.quote === '' ? null : money(b.quote); if (q !== null && !(q > 0)) throw httpError(400, 'Invalid price'); patch.quote = q; }
  if (b.listing_id !== undefined) {
    if (b.listing_id) { const l = db.listings.get(String(b.listing_id)); if (!l || l.status !== 'active') throw httpError(400, 'That product is not live in the shop'); patch.listing_id = l.id; }
    else patch.listing_id = null;
  }
  const out = db.requests.update(id, patch);
  if (out.status !== 'new') require('../notify').requestAnswered(out);
  return out;
}

module.exports = { profilePatch, storefrontSections, reviewAccess, addShopReview, shopReviews, publicShop, listShops, searchShops, getShop, walletOf, walletEntry, adminAdjust, createRequest, buyerRequestView, adminRequests, answerRequest, DEFAULT_RETURNS };
