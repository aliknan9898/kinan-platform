// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Today's deals: every day (midnight, Malta time) the AI picks a dozen products shoppers will love, from different
 * departments, with room in the margin; each gets 10–20% off until midnight. The discount is applied where prices
 * are read (shop, cart, checkout), so the stored prices and the CJ price sync are never touched.
 *   DEALS_COUNT (12) · DEALS_MAX_PCT (20) · DEALS_MIN_MARGIN (1.2 = the deal price stays ≥ 120% of the CJ cost)
 * Admin → Deals & sales can change the count and the biggest discount, pause the deals, take a product out of
 * today's deals or put one in (never below the margin floor). Order of precedence: sale campaign → admin → env.
 */
const db = require('../../db');

const SID = 'deals';
const PREFS = 'deals_prefs';
const httpError = (status, message) => Object.assign(new Error(message), { status });
const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));
/** What the admin set (null = not set, the env default applies). */
function prefs() {
  const p = db.settings.get(PREFS) || {};
  return { count: Number.isFinite(p.count) ? p.count : null, max_pct: Number.isFinite(p.max_pct) ? p.max_pct : null, paused: Boolean(p.paused), at: p.at || null };
}
const TZ = 'Europe/Malta';
// During a sale campaign (Black Friday…) the campaign's bigger numbers apply
const camp = () => require('../storefront/campaigns').active();
const COUNT = () => camp()?.count ?? Math.min(40, Math.max(0, Math.floor(Number(prefs().count ?? process.env.DEALS_COUNT ?? 12))));
const MAX_PCT = () => camp()?.max_pct ?? Math.min(50, Math.max(5, Number(prefs().max_pct ?? process.env.DEALS_MAX_PCT ?? 20)));
const MIN_MARGIN = () => camp()?.min_margin ?? Math.max(1.05, Number(process.env.DEALS_MIN_MARGIN ?? 1.2));
const money = (v) => Math.round(Number(v) * 100) / 100;

/** The day in Malta and the moment it ends. */
function dayInfo(now = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map((p) => [p.type, p.value]));
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  const secs = Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second);
  return { day, ends: now + (86400 - secs) * 1000 - (now % 1000) };
}

function current() {
  if (prefs().paused) return null;
  const d = db.settings.get(SID);
  return d && Date.now() < d.ends ? d : null;
}

/** The deal on a product right now (null when none). */
function dealFor(l) {
  const d = current(); if (!d || !l) return null;
  const x = (d.items || []).find((i) => i.id === l.id);
  return x ? { pct: x.pct, ends: d.ends, campaign: d.campaign || null, min_margin: d.min_margin || null } : null;
}
/** The price a shopper pays for this option right now. */
/**
 * The list price of an option for a destination: Kinan's own supplier-shipped products are priced all-inclusive for the
 * customer's country (duty and tax included, landed.js); everything else has one price.
 */
function listOf(l, s, cc = null) {
  const landed = require('../money/landed');
  return cc && landed.isOwn(l) && Number(s.cost_sale) > 0 ? landed.priceFor(l, s, cc) : s.price;
}
function priceOf(l, s, cc = null) {
  const list = listOf(l, s, cc);
  const d = dealFor(l);
  if (!d) return list;
  const cost = Number(s.cost_sale) || 0;
  const p = money(list * (1 - d.pct / 100));
  // a deal never goes under the net-margin price of a supplier-shipped product (all-inclusive for Kinan's own)
  const landed = require('../money/landed');
  const floor = l.fulfillment === 'direct' ? landed.minPrice(l, s, landed.isOwn(l) ? cc : null) : 0;
  return Math.min(list, Math.max(p, floor, cost ? money(cost * (d.min_margin || MIN_MARGIN())) : 0));
}

const sameDay = (d) => d && d.day === dayInfo().day && (d.campaign || null) === (camp()?.id || null);

/** How deep a discount this product can take (its cheapest option with stock ≥ 5), or null when none. */
function roomFor(l, maxPct = MAX_PCT()) {
  const s = [...(l.skus || [])].filter((k) => k.stock >= 5).sort((a, b) => a.price - b.price)[0];
  if (!s || !(s.price > 0)) return null;
  const cost = Number(s.cost_sale) || 0;
  const floor = l.fulfillment === 'direct' ? require('../money/landed').minPrice(l, s) : 0;
  const room = cost ? Math.floor((1 - Math.max(cost * MIN_MARGIN(), floor) / s.price) * 100) : maxPct;
  return { pct: Math.min(maxPct, room), sku: s, known: Boolean(cost || floor) };
}

/** Products that can be a deal: live, in stock, photos, enough margin for at least 10% off. */
function candidates() {
  const sellers = new Set(db.sellers.all((s) => s.status === 'active').map((s) => s.id));
  const recent = new Set((db.settings.get(SID)?.history || []).flat());
  const out = [];
  for (const l of db.listings.peek((x) => x.status === 'active' && sellers.has(x.seller_id) && (x.images || []).length && !require('./kinanCatalog').hideOriginal(x))) {
    const r = roomFor(l);
    if (!r || r.pct < 10) continue;
    out.push({ l, pct: Math.floor(r.pct / 5) * 5, recent: recent.has(l.id), eu: Boolean(l.cj_from && l.cj_from !== 'CN'), dept: l.sourcing?.dept || (l.collections || [])[0] || l.category || 'other' });
  }
  // fresh products first, then European stock, then newest
  return out.sort((a, b) => (a.recent - b.recent) || (b.eu - a.eu) || ((b.l.created_at || 0) - (a.l.created_at || 0))).slice(0, 80);
}

/** Without the AI: take turns across departments so the deals are varied. */
function mix(cands, n) {
  const by = new Map();
  for (const c of cands) { if (!by.has(c.dept)) by.set(c.dept, []); by.get(c.dept).push(c); }
  const out = []; const lists = [...by.values()];
  for (let i = 0; out.length < n && lists.some((x) => x[i]); i++) for (const x of lists) if (x[i] && out.length < n) out.push(x[i]);
  return out;
}

async function pick() {
  const n = COUNT(); const cands = candidates();
  if (!n || !cands.length) return [];
  const ai = require('../ai/ai');
  if (ai.enabled() && cands.length > n) {
    try {
      const r = await ai.structured({
        system: 'You are the merchandiser of Kinan, an online marketplace for the UK and Europe. Pick today\'s deals: products most shoppers would want right now (season, gifting, usefulness, wow factor), varied across departments, no two alike.',
        name: 'todays_deals', kind: 'deals', maxTokens: 400,
        schema: { type: 'object', properties: { picks: { type: 'array', items: { type: 'integer' }, description: `Exactly ${n} different numbers from the list.` } }, required: ['picks'] },
        text: `Today is ${dayInfo().day}.${camp() ? ` It is ${camp().name}: pick the strongest, most wanted products for the sale.` : ''} Choose ${n}:\n${cands.map((c, i) => `${i}. ${c.l.title.slice(0, 90)} — ${c.dept}, -${c.pct}%`).join('\n')}`
      });
      const chosen = [...new Set((r.picks || []).map(Number))].filter((i) => cands[i]).slice(0, n).map((i) => cands[i]);
      if (chosen.length >= Math.min(n, 4)) return [...chosen, ...mix(cands.filter((c) => !chosen.includes(c)), n - chosen.length)];
    } catch (e) { console.warn('[deals] AI pick:', e.message); }
  }
  return mix(cands, n);
}

let busy = false;
/** Every few minutes: a new set of deals when the day changes in Malta. */
async function tick({ force = false } = {}) {
  if (busy) return null;
  const d = db.settings.get(SID);
  if (!force && sameDay(d)) return d;
  busy = true;
  try {
    const { day, ends } = dayInfo();
    const chosen = await pick();
    const items = chosen.map((c) => ({ id: c.l.id, pct: c.pct }));
    const history = [items.map((x) => x.id), ...((d?.history) || [])].slice(0, 3); // not the same products three days running
    const c = camp();
    const doc = { day, ends: c ? Math.min(ends, c.ends) : ends, items, history, at: Date.now(), campaign: c?.id || null, min_margin: c?.min_margin || null };
    if (d) db.settings.update(SID, doc); else db.settings.insert({ id: SID, ...doc });
    console.log(`[deals] ${day}: ${items.length} deal(s)${c ? ` — ${c.name}` : ''}`);
    if (c && items.length) { try { require('../storefront/campaigns').announce(c); } catch (e) { console.warn('[campaigns] announce:', e.message); } }
    return doc;
  } finally { busy = false; }
}

// ---- Admin → Deals & sales ----

function setPrefs(b = {}) {
  const p = prefs();
  const next = { count: p.count, max_pct: p.max_pct, paused: p.paused };
  if ('count' in b) { const n = num(b.count); if (n !== null && !(Number.isInteger(n) && n >= 0 && n <= 40)) throw httpError(400, 'Deals per day: a whole number from 0 to 40'); next.count = n; }
  if ('max_pct' in b) { const n = num(b.max_pct); if (n !== null && !(n >= 10 && n <= 50)) throw httpError(400, 'Biggest discount: from 10% to 50%'); next.max_pct = n === null ? null : Math.round(n); }
  if ('paused' in b) next.paused = b.paused === true;
  const doc = { ...next, at: Date.now() };
  if (db.settings.get(PREFS)) db.settings.update(PREFS, doc); else db.settings.insert({ id: PREFS, ...doc });
  console.log(`[deals] settings: ${next.paused ? 'paused' : 'on'}, ${next.count ?? 'default'} a day, up to ${next.max_pct ?? 'default'}%`);
  return prefs();
}

/** A listing id from an id, a shop link (…/#/p/<id>) or a product page link (…/p/<id>). */
function listingId(x) {
  const t = String(x || '').trim();
  const m = t.match(/\/p\/([A-Za-z0-9_-]{1,80})/);
  return m ? m[1] : (/^[A-Za-z0-9_-]{1,80}$/.test(t) ? t : null);
}

function today() {
  const d = db.settings.get(SID);
  if (!d || !(Date.now() < d.ends)) throw httpError(409, 'No deals for today yet — press “Pick new deals now” first');
  return d;
}

/** Put a product in today's deals (or change its discount). The discount is capped by the product's margin room. */
function addItem(idOrLink, pct) {
  const id = listingId(idOrLink);
  if (!id) throw httpError(400, 'Paste a product id or its link');
  const l = db.listings.get(id);
  if (!l || l.status !== 'active') throw httpError(404, 'No live product with this id');
  const seller = db.sellers.get(l.seller_id);
  if (!seller || seller.status !== 'active') throw httpError(409, 'This product’s shop is not active');
  if (!(l.images || []).length) throw httpError(409, 'This product has no photo');
  const r = roomFor(l, 60);
  if (!r) throw httpError(409, 'Not enough stock for a deal (an option with at least 5 in stock is needed)');
  if (!r.known) r.pct = Math.min(r.pct, MAX_PCT()); // cost unknown: no deeper than the usual daily deals
  if (r.pct < 5) throw httpError(409, 'Not enough margin for a deal on this product');
  const want = num(pct) ?? Math.min(MAX_PCT(), r.pct);
  if (!(want >= 5 && want <= 60)) throw httpError(400, 'Discount: from 5% to 60%');
  const final = Math.min(Math.round(want), r.pct);
  const d = today();
  const items = (d.items || []).filter((x) => x.id !== id);
  items.unshift({ id, pct: final, by_admin: true });
  db.settings.update(SID, { items });
  return { id, pct: final, capped: final < Math.round(want), room: r.pct };
}

function removeItem(id) {
  const d = today();
  const items = (d.items || []).filter((x) => x.id !== id);
  if (items.length === (d.items || []).length) throw httpError(404, 'This product is not in today’s deals');
  db.settings.update(SID, { items });
  return { removed: id, left: items.length };
}

function adminView() {
  const d = db.settings.get(SID);
  const p = prefs();
  const live = Boolean(d && Date.now() < d.ends) && !p.paused;
  const items = ((d && Date.now() < d.ends && d.items) || []).map((x) => {
    const l = db.listings.get(x.id);
    if (!l) return { id: x.id, pct: x.pct, missing: true };
    const s = [...(l.skus || [])].filter((k) => k.price > 0).sort((a, b) => a.price - b.price)[0];
    return {
      id: x.id, pct: x.pct, by_admin: Boolean(x.by_admin), title: l.title, image: (l.images || [])[0] || null, status: l.status,
      currency: l.currency || 'USD', price: s?.price ?? null, deal_price: s && live ? priceOf(l, s) : null, stock: s?.stock ?? null
    };
  });
  const C = require('../storefront/campaigns');
  return {
    prefs: p,
    defaults: { count: Math.min(40, Math.max(0, Math.floor(Number(process.env.DEALS_COUNT ?? 12)))), max_pct: Math.min(50, Math.max(5, Number(process.env.DEALS_MAX_PCT ?? 20))) },
    effective: { count: COUNT(), max_pct: MAX_PCT(), min_margin: MIN_MARGIN() },
    live, day: d?.day || null, ends: d?.ends || null, picked_at: d?.at || null, next_refresh: dayInfo().ends,
    items, candidates: candidates().length,
    campaign: camp() ? C.publicInfo() : null,
    campaigns: C.adminList()
  };
}

function publicDeals() {
  const d = current();
  if (!d || !d.items.length) return null;
  return { ends: d.ends, ids: d.items.map((x) => x.id), count: d.items.length, max_pct: Math.max(...d.items.map((x) => x.pct)), campaign: d.campaign || null };
}

module.exports = { listOf, tick, current, dealFor, priceOf, publicDeals, dayInfo, candidates, roomFor, prefs, setPrefs, addItem, removeItem, adminView, listingId };
