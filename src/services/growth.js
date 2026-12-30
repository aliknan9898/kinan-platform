// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Growth: discount codes, referrals, saved items (with price-drop / back-in-stock emails),
 * reviews from customers who received the item, and reminders for carts left behind.
 * Discounts are paid by Kinan: sellers are always paid their full item price.
 */
const crypto = require('crypto');
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');
const mailer = require('../mailer');

const money = (n) => Math.round(Number(n) * 100) / 100;
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const DAY = 86400e3;
const base = () => config.publicBaseUrl;
const fire = (p) => { Promise.resolve(p).catch(() => {}); };
const fmt = (n) => { try { return Number(n).toLocaleString('en-US', { style: 'currency', currency: config.currency.toUpperCase() }); } catch { return `${n}`; } };

// ---------------- Discount codes ----------------
const normCode = (c) => String(c || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);

function saveCoupon(b, existingId = null) {
  const code = normCode(b.code);
  if (code.length < 3) throw httpError(400, 'The code needs at least 3 letters or numbers');
  const kind = b.kind === 'fixed' ? 'fixed' : 'percent';
  const value = money(b.value);
  if (!(value > 0) || (kind === 'percent' && value > 90)) throw httpError(400, kind === 'percent' ? 'Percent must be between 1 and 90' : 'Enter the discount amount');
  const doc = {
    code, kind, value, min_subtotal: money(b.min_subtotal || 0), max_discount: b.max_discount ? money(b.max_discount) : null,
    max_uses: b.max_uses ? Math.max(1, Math.floor(b.max_uses)) : null, first_order_only: Boolean(b.first_order_only),
    expires_at: b.expires_at ? new Date(b.expires_at).getTime() || null : null, active: b.active !== false, note: str(b.note, 120)
  };
  const clash = db.coupons.find((c) => c.code === code && c.id !== existingId);
  if (clash) throw httpError(409, 'That code already exists');
  return existingId ? db.coupons.update(existingId, doc) : db.coupons.insert({ ...doc, uses: 0, used_by: [] });
}

/** A personal code already on an order that waits for its payment. */
const onWaitingOrder = (c) => Boolean((c.welcome || c.owner_id) && db.orders.find((o) => o.coupon_id === c.id && o.status === 'pending_payment'));
/**
 * Works out the discount for a code, or throws a message the customer understands. With the cart ({ lines, country }),
 * supplier-shipped products are never discounted under their cost (couponFloor.js). Codes bought with Kinan points keep their
 * full value: the customer already earned it.
 */
function couponFor(code, buyer, subtotal, cart = null) {
  const c = db.coupons.find((x) => x.code === normCode(code));
  if (!c || !c.active) throw httpError(400, 'This code is not valid');
  if (c.owner_id && c.owner_id !== buyer.id) throw httpError(400, 'This code is not valid'); // a personal code (Kinan points)
  // A personal code (a new customer's 50%, Kinan points) is for one order: not for a second one while the first waits for its payment
  if (onWaitingOrder(c)) throw httpError(409, 'This code is already on an order waiting for payment. Pay for that order, or cancel it to use the code here');
  if (c.expires_at && Date.now() > c.expires_at) throw httpError(400, 'This code has expired');
  if (c.max_uses && c.uses >= c.max_uses) throw httpError(400, 'This code has been fully used');
  if ((c.used_by || []).includes(buyer.id)) throw httpError(400, 'You already used this code');
  if (c.first_order_only && db.orders.find((o) => o.buyer_id === buyer.id && o.paid_at && !['cancelled', 'refunded'].includes(o.status))) throw httpError(400, 'This code is for your first order');
  if (subtotal < c.min_subtotal) throw httpError(400, `Spend at least ${fmt(c.min_subtotal)} to use this code`);
  let d = c.kind === 'percent' ? subtotal * c.value / 100 : c.value;
  if (c.max_discount) d = Math.min(d, c.max_discount);
  d = money(Math.min(d, subtotal));
  let limited = false;
  if (cart && !c.points) {
    const most = Math.floor(require('./couponFloor').limit(d, subtotal, cart.lines, cart.country || null) * 100 + 1e-6) / 100;
    // Nothing to give: refused, so a one-time code is not used up for no discount
    if (d > 0 && !(most > 0)) throw httpError(400, 'This code cannot be used on these items: they are already at their lowest price');
    if (most < d) { d = most; limited = true; }
  }
  return { code: c.code, discount: d, ...(limited ? { limited } : {}), coupon_id: c.id, label: c.kind === 'percent' ? `${c.value}% off` : `${fmt(c.value)} off` };
}

/** For the page the email opens, before signing in: does this code still work (for the account it was sent to)? Nothing about whose it is. */
function codeStatus(code) {
  const c = db.coupons.find((x) => x.code === normCode(code));
  const available = Boolean(c && c.active && !(c.expires_at && Date.now() > c.expires_at) && !(c.max_uses && c.uses >= c.max_uses)
    && !onWaitingOrder(c));
  return available ? { available, label: c.kind === 'percent' ? `${c.value}% off` : `${fmt(c.value)} off`, personal: Boolean(c.owner_id) } : { available };
}

/** The code a customer pasted in their account, while it still works: checkout applies it by itself. */
function savedCode(user) {
  const code = db.users.get(user.id)?.saved_code; if (!code) return { code: null };
  try { return { code, label: couponFor(code, user, 1e6).label }; } catch (e) { return e.status === 409 ? { code, waiting: true } : { code: null }; }
}
function saveCode(user, code) {
  const c = couponFor(code, user, 1e6); // the order's minimum is checked at checkout
  db.users.update(user.id, { saved_code: c.code });
  return { code: c.code, label: c.label };
}
function dropCode(user) { db.users.update(user.id, { saved_code: null }); return { code: null }; }

/** Called when an order is paid: the code counts as used. */
function redeem(order) {
  if (!order.coupon_id) return;
  db.coupons.update(order.coupon_id, (c) => ({ ...c, uses: (c.uses || 0) + 1, used_by: [...new Set([...(c.used_by || []), order.buyer_id])] }));
}

/** A first-order welcome code, created once so new customers always have one to use. */
function ensureWelcome() {
  if (db.coupons.find((c) => c.code === 'WELCOME10')) return;
  db.coupons.insert({ code: 'WELCOME10', kind: 'percent', value: 10, min_subtotal: 0, max_discount: 10, max_uses: null, first_order_only: true, expires_at: null, active: true, note: 'Welcome discount (created automatically)', uses: 0, used_by: [] });
}

// ---------------- The 50% code of each new customer ----------------
const WELCOME = { percent: 50, limit: 100 };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no look-alikes
/** Gmail ignores dots and "+tags", so those spellings are one person; only a hash is kept (it outlives a deleted account). */
function mailHash(email) {
  let [name, domain] = String(email).toLowerCase().trim().split('@');
  name = name.split('+')[0]; if (['gmail.com', 'googlemail.com'].includes(domain)) { name = name.replace(/\./g, ''); domain = 'gmail.com'; }
  return crypto.createHash('sha256').update(`kinan-welcome:${name}@${domain}`).digest('hex');
}
/** The admin's settings, with what was given and what it cost so far. */
function welcomeSettings() {
  const s = db.settings.get('welcome_code') || {}; const all = db.coupons.all((c) => c.welcome); const ids = new Set(all.map((c) => c.id));
  const cost = db.orders.all((o) => ids.has(o.coupon_id) && o.paid_at && !['cancelled', 'refunded'].includes(o.status)).reduce((a, o) => a + (o.coupon_discount || 0), 0);
  return { enabled: s.enabled !== false, percent: WELCOME.percent, max_discount: s.max_discount || null, limit: s.limit ?? WELCOME.limit, currency: config.currency, given: all.length, used: all.filter((c) => c.uses).length, cost: money(cost) };
}
function setWelcome(b = {}) {
  const patch = {};
  if ('enabled' in b) { if (typeof b.enabled !== 'boolean') throw httpError(400, 'Choose on or off'); patch.enabled = b.enabled; }
  if ('limit' in b) { const n = Number(b.limit); if (!Number.isInteger(n) || n < 0 || n > 100000) throw httpError(400, 'Enter a whole number of codes'); patch.limit = n; }
  if ('max_discount' in b) { const n = b.max_discount === null ? null : money(b.max_discount); if (n !== null && !(n > 0 && n <= 1000)) throw httpError(400, 'Enter the largest discount, from 1 to 1000, or leave it empty'); patch.max_discount = n; }
  if (db.settings.get('welcome_code')) db.settings.update('welcome_code', patch); else db.settings.insert({ id: 'welcome_code', ...patch });
  return welcomeSettings();
}
/**
 * A new customer's own code (50% off the items of the first order; the admin can set a largest discount), or null: switched off, limit
 * reached, or this address already had one. Shown nowhere but in the welcome email: whoever has it can read that mailbox.
 */
function welcomeCode(user) {
  if (!user?.email || user.role !== 'buyer') return null;
  const s = welcomeSettings(); const hash = mailHash(user.email);
  if (!s.enabled || s.given >= s.limit || db.coupons.find((c) => c.welcome && (c.owner_id === user.id || c.mail_hash === hash))) return null;
  let code; do { code = `KINAN50${Array.from(crypto.randomBytes(6), (x) => LETTERS[x % 32]).join('')}`; } while (db.coupons.find((c) => c.code === code));
  return db.coupons.insert({ code, kind: 'percent', value: s.percent, min_subtotal: 0, max_discount: s.max_discount, max_uses: 1, first_order_only: true, expires_at: null, active: true, owner_id: user.id, welcome: true, mail_hash: hash, note: 'Welcome code', uses: 0, used_by: [] });
}

// ---------------- Referrals ----------------
const REF_REWARD = Number(process.env.REFERRAL_REWARD ?? 5);

function refCode(user) {
  if (user.ref_code) return user.ref_code;
  let code;
  do { code = crypto.randomBytes(4).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase(); } while (code.length < 5 || db.users.find((u) => u.ref_code === code));
  db.users.update(user.id, { ref_code: code });
  return code;
}

/** New account: remember who invited them (from the ?ref= link, kept in a cookie). */
function attachReferrer(newUser, code) {
  const c = normCode(code);
  if (!c || newUser.referred_by) return;
  const ref = db.users.find((u) => u.ref_code === c && u.id !== newUser.id);
  if (ref) db.users.update(newUser.id, { referred_by: ref.id });
}

/** When an invited customer's first order is delivered, the person who invited them gets wallet credit. */
function payReferrals() {
  const shop = require('./shop'); let n = 0;
  for (const u of db.users.all((x) => x.referred_by && !x.ref_rewarded)) {
    const delivered = db.orders.find((o) => o.buyer_id === u.id && o.status === 'delivered');
    if (!delivered) continue;
    const ref = db.users.get(u.referred_by);
    db.users.update(u.id, { ref_rewarded: Date.now() });
    if (!ref || !(REF_REWARD > 0)) continue;
    shop.walletEntry(ref.id, REF_REWARD, `Thank you for inviting a friend (${(u.name || u.email || '').split('@')[0]})`, { kind: 'adjustment', referral_of: u.id });
    fire(mailer.send({ to: ref.email, key: `ref:${u.id}`, kind: 'growth', subject: `You earned ${fmt(REF_REWARD)} on Kinan`, title: 'Your friend received their first order',
      lines: [`We added ${fmt(REF_REWARD)} to your Kinan wallet. Use it on your next order.`], button: { text: 'Open your wallet', url: `${base()}/#/wallet` } }));
    n++;
  }
  return n;
}

function referralInfo(user) {
  const code = refCode(user);
  const invited = db.users.all((u) => u.referred_by === user.id);
  return { code, link: `${base()}/?ref=${code}`, reward: REF_REWARD, currency: config.currency, invited: invited.length, rewarded: invited.filter((u) => u.ref_rewarded).length, earned: money(invited.filter((u) => u.ref_rewarded).length * REF_REWARD) };
}

// ---------------- Saved items ----------------
const priceOf = (l) => Math.min(...l.skus.map((s) => s.price));
const inStock = (l) => l.status === 'active' && l.skus.some((s) => s.stock > 0);

function wishlist(user) {
  const catalog = require('./catalog');
  return db.wishlist.all((w) => w.user_id === user.id).sort((a, b) => b.created_at - a.created_at).map((w) => {
    const l = db.listings.get(w.listing_id); const s = l && db.sellers.get(l.seller_id);
    if (!l || !s || !['active', 'paused', 'unavailable'].includes(l.status)) return null;
    return { listing_id: l.id, title: l.title, title_ar: l.title_ar || '', image: require('./media').hosted([...(l.own_images || []).map((u, i) => catalog.photoUrl(l, i, u)), ...(l.images || [])][0]) || null, price: priceOf(l), price_when_saved: w.price_at_add, in_stock: inStock(l), currency: l.currency, saved_at: w.created_at };
  }).filter(Boolean);
}

function save(user, listingId) {
  const l = db.listings.get(listingId);
  const ex = l && db.wishlist.find((w) => w.user_id === user.id && w.listing_id === l.id);
  if (ex) return { saved: true };
  const full = () => { if (db.wishlist.all((w) => w.user_id === user.id).length >= 200) throw httpError(400, 'You can save up to 200 items'); };
  const was = l && ['active', 'paused', 'unavailable'].includes(l.status) ? takeRemoved(user, l.id) : null;
  if (was) { full(); db.wishlist.insert(was); return { saved: true }; }
  if (!l || l.status !== 'active') throw httpError(404, 'Product not available');
  full();
  db.wishlist.insert({ user_id: user.id, listing_id: l.id, price_at_add: priceOf(l), last_price: priceOf(l), last_in_stock: inStock(l) });
  return { saved: true };
}
// "Undo" saves again a moment after removing. The row comes back as it was: same place in the list, same price when saved, also
// for an item that cannot be saved anew now (paused or sold out). Kept in memory only: after a restart, undo is a normal save.
const UNDO_MS = 10 * 60e3; const UNDO_MAX = 5000;
const removed = new Map();
const undoKey = (user, listingId) => `${user.id}|${listingId}`;
function unsave(user, listingId) {
  for (const [k, v] of removed) { if (Date.now() - v.at < UNDO_MS) break; removed.delete(k); } // oldest first
  for (const w of db.wishlist.all((x) => x.user_id === user.id && x.listing_id === listingId)) {
    db.wishlist.remove(w.id);
    removed.delete(undoKey(user, listingId)); removed.set(undoKey(user, listingId), { row: w, at: Date.now() });
    if (removed.size > UNDO_MAX) removed.delete(removed.keys().next().value);
  }
  return { saved: false };
}
/** The row removed a moment ago, once; null when there is none or it is too old. */
function takeRemoved(user, listingId, now = Date.now()) {
  const k = undoKey(user, listingId); const was = removed.get(k); removed.delete(k);
  return was && now - was.at < UNDO_MS ? was.row : null;
}
function isSaved(user, listingId) { return Boolean(user && db.wishlist.find((w) => w.user_id === user.id && w.listing_id === listingId)); }

/** Email when a saved item gets cheaper (3%+) or comes back in stock. */
function wishlistAlerts() {
  let n = 0;
  for (const w of db.wishlist.all()) {
    const l = db.listings.get(w.listing_id); const u = db.users.get(w.user_id);
    if (!l || !u) continue;
    const p = priceOf(l); const st = inStock(l);
    let why = null;
    if (st && w.last_in_stock === false) why = 'back';
    else if (st && p <= w.last_price * 0.97) why = 'drop';
    if (why) {
      fire(mailer.send({ to: u.email, key: `wish:${w.id}:${why}:${p}`, kind: 'growth', subject: why === 'back' ? `Back in stock: ${l.title.slice(0, 60)}` : `Price drop: ${l.title.slice(0, 60)}`,
        title: why === 'back' ? 'An item you saved is back in stock' : 'An item you saved is now cheaper',
        lines: [l.title, why === 'drop' ? `Now ${fmt(p)} (was ${fmt(w.last_price)}).` : `Price: ${fmt(p)}.`], button: { text: 'View the item', url: `${base()}/p/${l.id}` } }));
      n++;
    }
    if (p !== w.last_price || st !== w.last_in_stock) db.wishlist.update(w.id, { last_price: p, last_in_stock: st });
  }
  return n;
}

// ---------------- Reviews ----------------
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function addReview(user, orderId, b) {
  const o = db.orders.get(orderId);
  if (!o || o.buyer_id !== user.id) throw httpError(404, 'Order not found');
  if (o.status !== 'delivered') throw httpError(409, 'You can review items after they are delivered');
  const line = o.lines.find((l) => l.listing_id === String(b.listing_id));
  if (!line) throw httpError(400, 'That item is not in this order');
  if (db.reviews.find((r) => r.order_id === o.id && r.listing_id === line.listing_id)) throw httpError(409, 'You already reviewed this item');
  const rating = Math.floor(Number(b.rating));
  if (!(rating >= 1 && rating <= 5)) throw httpError(400, 'Choose 1 to 5 stars');
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 3).map(String);
  for (const p of photos) { if (!IMG.test(p)) throw httpError(400, 'Photos must be JPEG, PNG or WebP'); if (p.length > 400 * 1024) throw httpError(400, 'A photo is too large'); }
  // nothing goes public straight away: Kinan checks the text and the photos first (Admin → Reviews)
  const camera = (Array.isArray(b.camera) ? b.camera : []).slice(0, photos.length).map(Boolean);
  const r = db.reviews.insert({ listing_id: line.listing_id, seller_id: line.seller_id, order_id: o.id, user_id: user.id, name: (user.name || String(user.email || 'Customer').split('@')[0]).split(' ')[0].slice(0, 30), rating, text: str(b.text, 1500), photos, camera, status: 'pending' });
  return { ...r, points: 0, pending: true, points_on_approval: pointsFor(r) };
}

function pointsFor(r) { const base = Math.max(0, Math.floor(Number(process.env.REVIEW_POINTS ?? 50))); return (r.photos || []).length ? base * 2 : base; }

/**
 * Admin → Reviews: approve (published), reject (with a reason the customer sees) or hide a published one.
 * Points for a product review are given once, the first time it is approved.
 */
function moderate(id, b = {}, adminId = null) {
  const x = db.reviews.get(id);
  if (!x) throw httpError(404, 'Not found');
  const to = ['published', 'rejected', 'hidden'].includes(b.status) ? b.status : null;
  if (!to) throw httpError(400, 'Status: published, rejected or hidden');
  const reason = str(b.reason, 300);
  if (to === 'rejected' && !reason) throw httpError(400, 'Write why it is rejected (the customer sees it)');
  const patch = { status: to, moderated_at: Date.now(), moderated_by: adminId, reject_reason: to === 'rejected' ? reason : null };
  const r = db.reviews.update(x.id, patch);
  resetRatings();
  if (to === 'published' && x.kind !== 'shop' && !x.points_given) {
    let points = 0; try { points = require('./points').forReview(r); } catch { /* points are a bonus */ }
    db.reviews.update(x.id, { points_given: points || 0, points_at: Date.now() });
  }
  if (to !== x.status) { try { require('../notify').reviewDecision(r); } catch (e) { console.warn('[notify]', e.message); } }
  return db.reviews.get(x.id);
}

/** What the admin sees: the review with its photos (any status) and where it came from. */
function adminReview(x) {
  const order = x.order_id ? db.orders.get(x.order_id) : null;
  return {
    id: x.id, kind: x.kind || 'product', name: x.name, rating: x.rating, text: x.text, at: x.created_at, status: x.status || 'published',
    photos: (x.photos || []).map((_, i) => `/api/admin/reviews/${x.id}/photo/${i}`), camera: x.camera || [], reject_reason: x.reject_reason || null,
    listing_id: x.listing_id || null, seller_id: x.seller_id || null, order_id: x.order_id || null, order_status: order?.status || null,
    title: x.kind === 'shop' ? (db.sellers.get(x.seller_id)?.shop_name || '') : (db.listings.get(x.listing_id)?.title || ''),
    moderated_at: x.moderated_at || null, points: x.points_given || 0
  };
}
function adminPhoto(id, n) {
  const r = db.reviews.get(id);
  const m = r && /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec((r.photos || [])[Number(n) || 0] || '');
  return m ? { type: m[1], body: Buffer.from(m[2], 'base64') } : null;
}

function publicReview(r) { return { id: r.id, name: r.name, rating: r.rating, text: r.text, photos: (r.photos || []).map((_, i) => `/img/r/${r.id}/${i}`), at: r.created_at, verified: true }; }
function reviewsFor(listingId) {
  const list = db.reviews.all((r) => r.listing_id === listingId && r.status === 'published').sort((a, b) => b.created_at - a.created_at);
  const summary = reviewSummary(listingId, list);
  return { average: list.length ? Math.round((list.reduce((a, r) => a + r.rating, 0) / list.length) * 10) / 10 : null, count: list.length, ...(summary ? { summary } : {}), reviews: list.slice(0, 50).map(publicReview) };
}

/**
 * "Customers say…" (like Amazon): with 3+ written reviews the AI writes two short sentences on what shoppers like and
 * what they mention less well, plus a few tags. Kept on the product and redone when 3 more reviews arrive.
 */
const SUM_MIN = 3; const sumBusy = new Set();
function reviewSummary(listingId, list) {
  const written = list.filter((r) => String(r.text || '').trim().length >= 15);
  if (written.length < SUM_MIN) return null;
  const l = db.listings.get(listingId); const have = l && l.review_summary;
  if ((!have || written.length - (have.n || 0) >= 3) && !sumBusy.has(listingId)) {
    sumBusy.add(listingId);
    require('../cj/client').background(async () => {
      try {
        const ai = require('./ai'); if (!ai.enabled()) return;
        const r = await ai.structured({
          system: 'Summarise product reviews for shoppers, fairly and only from what the reviews say. British English. No exaggeration, no invented details.',
          name: 'review_summary', kind: 'reviews', maxTokens: 400, timeoutMs: 40000,
          schema: { type: 'object', properties: {
            text: { type: 'string', description: '2 short sentences: what customers like most, then what some mention as a drawback (if any).' },
            text_ar: { type: 'string', description: 'The same in Arabic.' },
            tags: { type: 'array', items: { type: 'object', properties: { label: { type: 'string', description: '1–3 words, e.g. "Bright light"' }, label_ar: { type: 'string' }, good: { type: 'boolean' } }, required: ['label', 'label_ar', 'good'] }, description: 'Up to 5 aspects customers mention.' }
          }, required: ['text', 'text_ar', 'tags'] },
          text: written.slice(0, 60).map((x) => `${x.rating}★ ${String(x.text).replace(/\s+/g, ' ').slice(0, 400)}`).join('\n')
        });
        db.listings.update(listingId, { review_summary: { text: String(r.text || '').slice(0, 400), text_ar: String(r.text_ar || '').slice(0, 400), tags: (r.tags || []).slice(0, 5).map((t) => ({ label: String(t.label).slice(0, 30), label_ar: String(t.label_ar || '').slice(0, 30), good: Boolean(t.good) })), n: written.length, at: Date.now() } });
      } catch (e) { console.warn('[reviews] summary:', e.message); }
      finally { sumBusy.delete(listingId); }
    }).catch(() => sumBusy.delete(listingId));
  }
  return have ? { text: have.text, text_ar: have.text_ar, tags: have.tags, based_on: have.n } : null;
}
let rcache = null; let rcacheAt = 0;
/** Average stars for one product (cached for a minute; reset when a review is added or hidden). */
function ratingFor(listingId) {
  if (!rcache || Date.now() - rcacheAt > 60e3) { rcache = ratingMap(); rcacheAt = Date.now(); }
  const a = rcache.get(listingId);
  return a ? { rating: Math.round((a.s / a.n) * 10) / 10, reviews: a.n } : { rating: null, reviews: 0 };
}
function resetRatings() { rcache = null; }
/** Rating summary per product, for product cards (one pass over all reviews). */
function ratingMap() {
  const m = new Map();
  for (const r of db.reviews.peek((x) => x.status === 'published' && x.kind !== 'shop')) { const a = m.get(r.listing_id) || { s: 0, n: 0 }; a.s += r.rating; a.n++; m.set(r.listing_id, a); }
  return m;
}
function reviewPhoto(id, n) {
  const r = db.reviews.get(id);
  if (!r || r.status !== 'published') return null;
  const m = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec((r.photos || [])[Number(n) || 0] || '');
  return m ? { type: m[1], body: Buffer.from(m[2], 'base64') } : null;
}

// ---------------- Carts left behind ----------------
function saveCart(user, items) {
  const clean = require('./publicIds').itemsIn(Array.isArray(items) ? items : []).slice(0, 100).map((x) => ({ listing_id: str(x.listing_id, 40), mp_sku_id: str(x.mp_sku_id, 60), qty: Math.max(1, Math.min(999, Math.floor(Number(x.qty) || 1))), title: str(x.title, 120) })).filter((x) => x.listing_id);
  const id = `crt_${user.id}`;
  const ex = db.carts.get(id);
  const doc = { user_id: user.id, items: clean, changed_at: Date.now(), reminded_at: null, reminded_step: 0 };
  if (ex) db.carts.update(id, doc); else db.carts.insert({ id, ...doc });
  return { saved: clean.length };
}

/**
 * Abandoned cart, in two steps (if no order was placed since the cart last changed):
 *  1. after 1 hour: email + phone notification "you left something"
 *  2. after 24 hours: email + notification with a personal 5% code for 72 hours (CART_COUPON_PCT, 0 = no code)
 */
const HOUR = 3600e3;
/** The cart's products for the reminder email: photo, name (in the customer's language), quantity and current price. */
function cartProducts(c, u) {
  const cat = require('./catalog'); const out = [];
  for (const it of c.items) {
    let p; try { p = cat.buyerListing(it.listing_id); } catch { continue; } // no longer for sale: left out
    const pubId = require('./publicIds').skuPub(it.listing_id, it.mp_sku_id); const sku = (p.skus || []).find((s) => s.mp_sku_id === pubId || s.mp_sku_id === it.mp_sku_id) || (p.skus || [])[0];
    const price = sku?.price ?? p.min_price;
    let money = ''; try { money = Number(price).toLocaleString('en-US', { style: 'currency', currency: String(p.currency || 'usd').toUpperCase() }); } catch { money = `${price}`; }
    out.push({ title: (u.lang === 'ar' && p.title_ar) || p.title || it.title, image: sku?.image || (p.images || [])[0] || '', price: money, qty: it.qty, url: `/p/${p.id}` });
  }
  return out;
}
function cartReminders(now = Date.now()) {
  const push = require('../push');
  const pct = Math.max(0, Math.min(30, Number(process.env.CART_COUPON_PCT ?? 5)));
  let n = 0;
  for (const c of db.carts.all((x) => x.items.length && now - x.changed_at > HOUR && now - x.changed_at < 7 * DAY && (x.reminded_step || 0) < 2 && !x.reminded_at)) {
    const u = db.users.get(c.user_id);
    if (!u || db.orders.find((o) => o.buyer_id === u.id && o.created_at > c.changed_at)) { db.carts.update(c.id, { reminded_step: 2 }); continue; }
    const step = (c.reminded_step || 0) + 1;
    if (step === 2 && now - c.changed_at < DAY) continue; // second reminder waits a day
    const names = c.items.map((x) => x.title).filter(Boolean).slice(0, 3).join(', ');
    const products = cartProducts(c, u);
    let code = null;
    if (step === 2 && pct > 0) {
      do { code = `CART-${crypto.randomBytes(3).toString('hex').toUpperCase()}`; } while (db.coupons.find((x) => x.code === code));
      db.coupons.insert({ code, kind: 'percent', value: pct, min_subtotal: 0, max_discount: 30, max_uses: 1, first_order_only: false, expires_at: now + 3 * DAY, active: true, owner_id: u.id, note: `Cart reminder for ${(u.email || '').split('@')[0]}`, uses: 0, used_by: [] });
    }
    fire(mailer.send({
      to: u.email, key: `cart:${c.id}:${c.changed_at}:${step}`, kind: 'growth',
      subject: step === 1 ? 'You left something in your Kinan cart' : code ? `${pct}% off your cart — 72 hours only` : 'Your Kinan cart is waiting',
      title: step === 1 ? 'Still thinking about it?' : code ? `Here is ${pct}% off to finish your order` : 'Your cart is waiting',
      lines: [products.length ? `${c.items.length} item(s) are waiting in your cart:` : `${c.items.length} item(s) are waiting in your cart: ${names}.`, ...(code ? [`Use the code above at checkout — ${pct}% off, valid for 72 hours.`] : ['Prices and stock can change, so complete your order soon.'])],
      button: { text: 'Go to your cart', url: `${base()}/#/cart` }, products,
      ...(code ? { highlight: { label: `Your ${pct}% code`, value: code, copy: { text: 'Copy the code', url: `${base()}/code/${code}` } } } : {})
    }));
    try {
      push.toUser(u.id, step === 1
        ? { title: 'Still in your cart 🛒', body: names || 'Your items are waiting', url: '/#/cart', tag: `cart-${c.id}`, ar: { title: 'ما زالت في سلتك 🛒', body: names || 'منتجاتك بانتظارك' } }
        : { title: code ? `${pct}% off your cart 🎁` : 'Your cart is waiting', body: code ? `Code ${code} — 72 hours` : names, url: '/#/cart', tag: `cart-${c.id}`, ar: { title: code ? `خصم ${pct}% على سلتك 🎁` : 'سلتك بانتظارك', body: code ? `الكود ${code} — لمدة 72 ساعة` : names } });
    } catch { /* push is optional */ }
    db.carts.update(c.id, { reminded_step: step, reminded_last: now, ...(code ? { reminder_code: code } : {}) });
    n++;
  }
  return n;
}

/** A sample cart reminder to `to` with real products from the shop (for the owner to see the email). */
function testCartMail(to, lang) {
  const items = db.listings.peek((l) => l.status === 'active' && ((l.images || []).length || (l.own_images || []).length)).sort((a, b) => (b.created_at || 0) - (a.created_at || 0)).slice(0, 3)
    .map((l, i) => ({ listing_id: l.id, mp_sku_id: l.skus?.[0]?.mp_sku_id, qty: i === 1 ? 2 : 1, title: l.title }));
  const products = cartProducts({ items }, { lang });
  if (!products.length) throw require('../auth').httpError(409, 'No products with photos to show');
  return mailer.send({ to, kind: 'growth', lang: lang || 'en', subject: '[TEST] You left something in your Kinan cart', title: 'Still thinking about it?',
    lines: [`${products.length} item(s) are waiting in your cart:`, 'Prices and stock can change, so complete your order soon.'], button: { text: 'Go to your cart', url: `${base()}/#/cart` }, products });
}

module.exports = { moderate, adminReview, adminPhoto, pointsFor, testCartMail,
  saveCoupon, couponFor, codeStatus, savedCode, saveCode, dropCode, redeem, ensureWelcome, welcomeCode, welcomeSettings, setWelcome, fmt, normCode,
  refCode, attachReferrer, payReferrals, referralInfo, REF_REWARD,
  wishlist, save, unsave, isSaved, wishlistAlerts,
  addReview, reviewsFor, ratingMap, ratingFor, resetRatings, reviewPhoto, publicReview,
  saveCart, cartReminders, cartProducts
};
