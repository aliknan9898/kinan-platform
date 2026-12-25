// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * KINAN Reels: a vertical feed of short product reels, made automatically from the products that are live on Kinan.
 *
 * - Every live product of an active shop with at least one photo and at least one variant in stock is a reel. New
 *   products join the feed on their own, and a product that sells out (or is paused, hidden or cannot be delivered to
 *   the viewer's country) leaves it at once: the feed is worked out from the live catalogue on each request.
 * - A reel is drawn in the browser from the product's own photos (motion, crossfades, price and DDP overlays), so it
 *   costs nothing to make and never shows anything a product page does not (no cost, margin or supplier ids).
 * - The feed is personal: interests chosen at the start, and what the viewer does (buy, add to cart, save, open,
 *   share, like, watch to the end, replay, skip, "not interested"), weighted and fading with a 14-day half-life.
 *   80% of a page follows those interests, 20% explores; never more than two reels of one category in a row.
 *   Viewers can turn personalisation off or reset it. Guests keep their signals on their device only.
 * - One account: Reels runs on kinan.shop, so the shop's sign-in and cart are Reels' sign-in and cart.
 */
const db = require('../../db');
const { httpError } = require('../../auth');

const SETTINGS_ID = 'reels';
const HALF_LIFE_DAYS = 14;
const DAY = 86400e3;
const ONBOARDING_BOOST = 5;
const PERSONAL_RATIO = 0.8;
const MAX_SAME_CATEGORY = 2;
const PAGE = 8;
/** What each action says about a viewer's taste (KINAN_REELS tokens v3). */
const WEIGHTS = {
  purchase: 12, add_to_cart: 6, save: 4.5, open_product_sheet: 4, share: 3.5, like: 3,
  watch_complete: 2.5, replay: 2, fast_skip: -1.5, not_interested: -8
};
const EVENT_TYPES = new Set([...Object.keys(WEIGHTS), 'unlike', 'unsave', 'view']);
const MAX_SEEN = 400;
const MAX_LIST = 300;

const settings = () => ({ enabled: true, hidden: [], ...(db.settings.get(SETTINGS_ID) || {}) });
function saveSettings(patch) {
  const cur = db.settings.get(SETTINGS_ID);
  if (cur) db.settings.update(SETTINGS_ID, patch); else db.settings.insert({ id: SETTINGS_ID, enabled: true, hidden: [], ...patch });
  return settings();
}

const categories = () => require('../shipping/shipping').CATEGORIES;
const validCategory = (c) => categories().some(([id]) => id === c);
const photoCount = (l) => (l.own_images || []).length + (l.images || []).length + (l.skus || []).filter((s) => s.image).length;
const inStock = (l) => (l.skus || []).some((s) => Number(s.stock) > 0);

/** Live products that can be a reel right now (before the viewer's country is applied). */
function reelable() {
  const { listings } = require('../catalog/catalog').__publicListings();
  const hidden = new Set(settings().hidden || []);
  return listings.filter((l) => !hidden.has(l.id) && inStock(l) && photoCount(l) > 0);
}

/** Search text: lower case, Arabic diacritics and tatweel removed, alef/ya/ta-marbuta forms joined. */
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036f]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[_#]/g, ' ');
/** Reels whose product name, category or shop name contain every word of the query. */
function matching(pool, query) {
  const words = norm(query).split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return pool;
  const cats = new Map(categories().map(([id, en, ar]) => [id, `${en} ${ar}`]));
  const shops = new Map();
  const shopName = (sid) => { if (!shops.has(sid)) { const s = db.sellers.get(sid); shops.set(sid, s ? `${s.shop_name || ''}` : ''); } return shops.get(sid); };
  return pool.filter((l) => {
    const hay = norm(`${l.title || ''} ${l.title_ar || ''} ${cats.get(l.category || 'other') || ''} ${shopName(l.seller_id)}`);
    return words.every((w) => hay.includes(w));
  });
}

// ---------- the viewer's taste ----------

const decayed = (score, at, now) => score * Math.pow(0.5, Math.max(0, now - (at || now)) / (HALF_LIFE_DAYS * DAY));

/** Taste in one shape for signed-in viewers (stored) and guests (sent by the device, never stored). */
function cleanSignals(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const cats = {};
  for (const [c, v] of Object.entries(s.cats || {})) {
    if (!validCategory(c)) continue;
    const score = Number(Array.isArray(v) ? v[0] : v?.s ?? v);
    const at = Number(Array.isArray(v) ? v[1] : v?.t) || Date.now();
    if (Number.isFinite(score)) cats[c] = { s: Math.max(-60, Math.min(120, score)), t: at };
  }
  const ids = (a) => [...new Set((Array.isArray(a) ? a : []).map(String).filter((x) => /^[\w-]{3,40}$/.test(x)))].slice(-MAX_LIST);
  return {
    personalized: s.personalized !== false && s.off !== 1 && s.off !== true,
    interests: [...new Set((Array.isArray(s.interests) ? s.interests : []).filter(validCategory))].slice(0, 12),
    cats, not_interested: ids(s.not_interested || s.ni), liked: ids(s.liked)
  };
}

const prefsOf = (userId) => db.reel_prefs.find((p) => p.user_id === userId) || null;
function signalsFor(user, guest) {
  if (user) { const p = prefsOf(user.id); return cleanSignals(p || {}); }
  return cleanSignals(guest);
}
function storePrefs(userId, sig) {
  const doc = { user_id: userId, personalized: sig.personalized, interests: sig.interests, cats: sig.cats, not_interested: sig.not_interested, liked: sig.liked, updated_at: Date.now() };
  const cur = prefsOf(userId);
  if (cur) db.reel_prefs.update(cur.id, doc); else db.reel_prefs.insert(doc);
  return doc;
}

/** Apply one action to a taste profile (the same code for guests on the device copy and for signed-in viewers). */
function applyEvent(sig, ev, category, now = Date.now()) {
  const w = WEIGHTS[ev.type];
  if (w && category && validCategory(category)) {
    const cur = sig.cats[category];
    const s = (cur ? decayed(cur.s, cur.t, now) : 0) + w;
    sig.cats[category] = { s: Math.max(-60, Math.min(120, Math.round(s * 100) / 100)), t: now };
  }
  const id = String(ev.listing_id || '');
  if (ev.type === 'not_interested' && id) sig.not_interested = [...sig.not_interested.filter((x) => x !== id), id].slice(-MAX_LIST);
  if (ev.type === 'like' && id) sig.liked = [...sig.liked.filter((x) => x !== id), id].slice(-MAX_LIST);
  if (ev.type === 'unlike' && id) sig.liked = sig.liked.filter((x) => x !== id);
  return sig;
}

/**
 * The numbers under a reel's icons. Likes: signed-in viewers who like it now (guests' likes stay on their device).
 * Saves: accounts with it in their wishlist. Shares: share taps, at most one per product per request.
 * Real counts only; nothing is invented or rounded up.
 */
const countCache = { key: '', likes: new Map(), saves: new Map() };
function countsOf(ids) {
  const key = `${db.version('reel_prefs')}|${db.version('wishlist')}`;
  if (countCache.key !== key) {
    const likes = new Map(); const saves = new Map();
    for (const p of db.reel_prefs.peek()) for (const id of p.liked || []) likes.set(id, (likes.get(id) || 0) + 1);
    for (const w of db.wishlist.peek()) saves.set(w.listing_id, (saves.get(w.listing_id) || 0) + 1);
    Object.assign(countCache, { key, likes, saves });
  }
  const shares = new Map(db.reel_counts.peek().map((d) => [d.listing_id, d.shares || 0]));
  return new Map(ids.map((id) => [id, { likes: countCache.likes.get(id) || 0, saves: countCache.saves.get(id) || 0, shares: shares.get(id) || 0 }]));
}
function countShares(list) {
  for (const id of new Set(list.filter((e) => e.type === 'share').map((e) => e.listing_id))) {
    if (!db.listings.get(id)) continue;
    const docId = `rlc_${id}`;
    if (db.reel_counts.get(docId)) db.reel_counts.update(docId, (d) => ({ ...d, shares: (d.shares || 0) + 1 }));
    else db.reel_counts.insert({ id: docId, listing_id: id, shares: 1 });
  }
}

/** Actions from the feed. Signed-in viewers: stored on their account. Guests: nothing is stored on the server (only the share count). */
function record(user, events) {
  const list = (Array.isArray(events) ? events : []).slice(0, 50)
    .map((e) => ({ type: String(e?.type || ''), listing_id: String(e?.listing_id || '').slice(0, 40) }))
    .filter((e) => EVENT_TYPES.has(e.type) && /^[\w-]{3,40}$/.test(e.listing_id));
  countShares(list);
  if (!user) return { ok: true, stored: false, accepted: list.length };
  const sig = signalsFor(user);
  if (!sig.personalized) {
    // Personalisation is off: only the explicit choices are kept (likes and "not interested")
    for (const e of list) if (['not_interested', 'like', 'unlike'].includes(e.type)) applyEvent(sig, { ...e, type: e.type }, null);
  } else {
    for (const e of list) applyEvent(sig, e, db.listings.get(e.listing_id)?.category || null);
  }
  storePrefs(user.id, sig);
  return { ok: true, stored: true, accepted: list.length };
}

/** After sign-in, the device's guest signals join the account once. */
function syncGuest(user, guest) {
  const g = cleanSignals(guest);
  const sig = signalsFor(user);
  const now = Date.now();
  for (const [c, v] of Object.entries(g.cats)) {
    const cur = sig.cats[c];
    sig.cats[c] = { s: Math.max(-60, Math.min(120, (cur ? decayed(cur.s, cur.t, now) : 0) + decayed(v.s, v.t, now))), t: now };
  }
  sig.interests = [...new Set([...sig.interests, ...g.interests])].slice(0, 12);
  sig.not_interested = [...new Set([...sig.not_interested, ...g.not_interested])].slice(-MAX_LIST);
  sig.liked = [...new Set([...sig.liked, ...g.liked])].slice(-MAX_LIST);
  if (!g.personalized) sig.personalized = false;
  storePrefs(user.id, sig);
  return prefsView(user);
}

function prefsView(user) {
  const sig = signalsFor(user);
  const now = Date.now();
  const top = Object.entries(sig.cats).map(([c, v]) => [c, decayed(v.s, v.t, now)]).filter(([, s]) => s > 0.5).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);
  return { personalized: sig.personalized, interests: sig.interests, top_categories: top, liked: sig.liked };
}

function setPrefs(user, body) {
  const sig = signalsFor(user);
  if (body && 'personalized' in body) sig.personalized = body.personalized !== false;
  if (body && Array.isArray(body.interests)) sig.interests = [...new Set(body.interests.filter(validCategory))].slice(0, 12);
  storePrefs(user.id, sig);
  return prefsView(user);
}

/** "Reset my feed": the learned taste, interests and "not interested" go; the choice to personalise stays. */
function resetPrefs(user) {
  const cur = prefsOf(user.id);
  const keep = cur ? cur.personalized !== false : true;
  if (cur) db.reel_prefs.remove(cur.id);
  if (!keep) storePrefs(user.id, cleanSignals({ personalized: false }));
  return prefsView(user);
}

/** The account was deleted: its interests, learned taste, likes and "not interested" go with it. */
function forgetUser(userId) {
  for (const p of db.reel_prefs.all((x) => x.user_id === userId)) db.reel_prefs.remove(p.id);
}

// ---------- the feed ----------

/** A small, fast, seedable random number generator, so one request's choices are consistent. */
function rng(seed) {
  let x = 2166136261;
  for (const ch of String(seed)) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); }
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 1e6) / 1e6; };
}

function templateFor(p) {
  if (p.deal && p.deal.pct > 0) return 'discount_drop';
  if ((p.images || []).length >= 4) return 'detail_zoom';
  if ((p.option_groups || []).length) return 'quick_specs';
  return 'showcase';
}

/** What a reel shows: the product as the shop shows it, trimmed to what the reel and its quick buy need. */
function reelOf(p, reason) {
  return {
    id: `r_${p.id}`,
    template: templateFor(p),
    reason,
    product: {
      id: p.id, title: p.title, title_ar: p.title_ar || '', images: (p.images || []).slice(0, 6), category: p.category,
      currency: p.currency, min_price: p.min_price, ...(p.was_min_price ? { was_min_price: p.was_min_price } : {}),
      ...(p.deal ? { deal: { pct: p.deal.pct, ends: p.deal.ends || null } } : {}),
      ...(p.taxes_included ? { taxes_included: true } : {}), ...(p.rating ? { rating: p.rating, reviews: p.reviews || 0 } : {}),
      ...(p.eta ? { eta: p.eta } : {}), fulfillment: p.fulfillment,
      shop: p.shop ? { id: p.shop.id, name: p.shop.name, logo: p.shop.logo || null } : null,
      option_groups: p.option_groups || null,
      skus: (p.skus || []).map((s) => ({ mp_sku_id: s.mp_sku_id, props: s.props, ...(s.pick ? { pick: s.pick } : {}), ...(s.image ? { image: s.image } : {}), price: s.price, in_stock: s.in_stock, stock: s.stock }))
    }
  };
}

/**
 * One page of the feed.
 * @param {object} o.user signed-in viewer (or null), o.guest the device's signals, o.country delivery country,
 *   o.seen reel product ids already shown, o.category a single category, o.deals only reels with a deal,
 *   o.query search words (product name, category, shop), o.seed
 */
function feed({ user = null, guest = null, country = null, seen = [], category = null, deals = false, query = '', start = null, seed = Date.now(), limit = PAGE } = {}) {
  const cfg = settings();
  if (cfg.enabled === false) return { enabled: false, items: [], more: false };
  const now = Date.now();
  const sig = signalsFor(user, guest);
  const skip = new Set([...(seen || []).slice(-MAX_SEEN), ...sig.not_interested]);
  const random = rng(`${seed}|${user?.id || 'guest'}|${(seen || []).length}`);
  const want = Math.max(1, Math.min(12, Number(limit) || PAGE));
  const deal = require('../catalog/deals');

  let pool = reelable();
  if (category && validCategory(category)) pool = pool.filter((l) => (l.category || 'other') === category);
  if (deals) pool = pool.filter((l) => deal.dealFor(l));
  if (query) pool = matching(pool, String(query).slice(0, 80));
  let fresh = pool.filter((l) => !skip.has(l.id));
  let cycled = false;
  if (!fresh.length && pool.length) {
    // Everything has been seen: start again (still never "not interested")
    fresh = pool.filter((l) => !sig.not_interested.includes(l.id)); cycled = true;
  }

  // How much this viewer likes each category (0 when personalisation is off)
  const affinity = (c) => {
    if (!sig.personalized) return 0;
    const v = sig.cats[c];
    return (v ? decayed(v.s, v.t, now) : 0) + (sig.interests.includes(c) ? ONBOARDING_BOOST : 0);
  };
  const scored = fresh.map((l) => {
    const c = l.category || 'other';
    const ageDays = (now - (l.review?.decided_at || l.created_at || now)) / DAY;
    const hasDeal = !!deal.dealFor(l);
    const a = affinity(c);
    const score = a * 1.2 + 2.5 * Math.exp(-Math.max(0, ageDays) / 21) + (hasDeal ? 1.5 : 0) + Math.min(1, photoCount(l) / 6) + random() * 1.6;
    return { l, c, a, hasDeal, ageDays, score };
  });
  const byScore = [...scored].sort((x, y) => y.score - x.score);

  // A shared link opens on its own reel first
  const first = start ? (() => { const x = scored.find((y) => y.l.id === start); return x ? { ...x, shared: true } : null; })() || (() => {
    const l = pool.find((x) => x.id === start) || reelable().find((x) => x.id === start);
    return l ? { l, c: l.category || 'other', a: affinity(l.category || 'other'), hasDeal: !!deal.dealFor(l), ageDays: 0, score: Infinity, shared: true } : null;
  })() : null;

  // 80% follow the viewer's taste, 20% explore categories they have not shown interest in (every fifth slot)
  const taken = new Set(first ? [first.l.id] : []);
  const personal = byScore.filter((x) => !taken.has(x.l.id)).slice(0, want * 2);
  for (const x of personal) taken.add(x.l.id);
  const exploreWant = sig.personalized ? Math.max(1, Math.round(want * 2 * (1 - PERSONAL_RATIO))) : 0;
  const pool2 = scored.filter((x) => !taken.has(x.l.id) && x.a <= 0.5);
  const exploring = [];
  while (exploring.length < exploreWant && pool2.length) {
    const [x] = pool2.splice(Math.floor(random() * pool2.length), 1); x.explore = true; exploring.push(x); taken.add(x.l.id);
  }
  const chosen = [];
  while (personal.length || exploring.length) {
    const slotExplores = (chosen.length + 1) % Math.round(1 / (1 - PERSONAL_RATIO)) === 0;
    chosen.push((slotExplores && exploring.length) || !personal.length ? exploring.shift() : personal.shift());
  }

  // Build the shop's own product views (prices for the viewer's country, delivery rules, stock) for the picks
  const ids = [...(first ? [first.l.id] : []), ...chosen.map((x) => x.l.id)].slice(0, 30);
  const views = new Map(require('../catalog/catalog').many(ids.join(','), country).items.map((p) => [p.id, p]));
  const usable = (x) => { const p = views.get(x.l.id); return p && (p.skus || []).some((s) => s.in_stock) && (p.images || []).length ? p : null; };

  // Never more than two reels of one category in a row
  const out = [];
  const queue = chosen.filter((x) => usable(x));
  if (first && usable(first)) out.push(first);
  while (out.length < want && queue.length) {
    const run = out.slice(-MAX_SAME_CATEGORY);
    const blocked = run.length === MAX_SAME_CATEGORY && run.every((x) => x.c === run[0].c) ? run[0].c : null;
    const i = queue.findIndex((x) => x.c !== blocked);
    if (i < 0) break;
    out.push(queue.splice(i, 1)[0]);
  }

  const reasonOf = (x) => {
    if (x.shared) return { kind: 'shared' };
    if (x.explore) return { kind: 'explore', category: x.c };
    if (sig.personalized && sig.interests.includes(x.c)) return { kind: 'interest', category: x.c };
    if (sig.personalized && (sig.cats[x.c] ? decayed(sig.cats[x.c].s, sig.cats[x.c].t, now) : 0) > 2) return { kind: 'watched', category: x.c };
    if (x.hasDeal) return { kind: 'deal' };
    if (x.ageDays < 7) return { kind: 'new' };
    return { kind: 'popular', category: x.c };
  };
  const counts = countsOf(out.map((x) => x.l.id));
  const items = out.map((x) => ({ ...reelOf(views.get(x.l.id), reasonOf(x)), counts: counts.get(x.l.id) }));
  return { enabled: true, items, more: fresh.length > out.length || pool.length > 0, cycled, personalized: sig.personalized };
}

/** Categories for the first-run picker, from the shop's live category tree, with how many reels each has now. */
function config() {
  const cfg = settings();
  const counts = {};
  for (const l of reelable()) counts[l.category || 'other'] = (counts[l.category || 'other'] || 0) + 1;
  return {
    enabled: cfg.enabled !== false,
    categories: categories().map(([id, en, ar]) => ({ id, en, ar, count: counts[id] || 0 })).filter((c) => c.count > 0 || c.id !== 'other'),
    min_interests: 3
  };
}

// ---------- admin ----------

function adminView() {
  const cfg = settings();
  const { listings } = require('../catalog/catalog').__publicListings();
  const hidden = new Set(cfg.hidden || []);
  let live = 0; let soldOut = 0; let noPhoto = 0;
  for (const l of listings) {
    if (hidden.has(l.id)) continue;
    if (!inStock(l)) soldOut += 1; else if (!photoCount(l)) noPhoto += 1; else live += 1;
  }
  const people = db.reel_prefs.all();
  return {
    enabled: cfg.enabled !== false, live, sold_out_hidden: soldOut, no_photo: noPhoto,
    hidden: (cfg.hidden || []).map((id) => { const l = db.listings.get(id); return { id, title: l?.title || id }; }),
    viewers_with_preferences: people.length, personalisation_off: people.filter((p) => p.personalized === false).length
  };
}

function setEnabled(enabled) { saveSettings({ enabled: enabled !== false }); return adminView(); }
function hide(id) {
  if (!db.listings.get(id)) throw httpError(404, 'Product not found');
  const cfg = settings();
  saveSettings({ hidden: [...new Set([...(cfg.hidden || []), id])] });
  return adminView();
}
function show(id) { const cfg = settings(); saveSettings({ hidden: (cfg.hidden || []).filter((x) => x !== id) }); return adminView(); }

module.exports = { forgetUser, WEIGHTS, countsOf, matching, feed, config, record, syncGuest, prefsView, setPrefs, resetPrefs, adminView, setEnabled, hide, show, cleanSignals, applyEvent, reelable };
