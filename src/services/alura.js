// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Alura (alura.io, Etsy keyword research): for each live product, the phrases buyers really search on Etsy, with their
 * monthly searches and competition. The best relevant ones are added to the product's keywords (shop search, Google
 * Shopping and ChatGPT feeds, eBay), next to the Google Keyword Planner ones (services/keywords.js).
 *
 * Per product (about 4 API credits): look up up to 3 seed phrases from the title (1 credit each found), then the
 * related searches of the busiest seed (1 credit per page of 25). Keywords are kept only when every word describes
 * the product (or is a plain shopping word) and no brand is named. Refreshed every 90 days.
 *
 * Setup (Render → Environment): ALURA_API_KEY (alura_sk_…, Alura → Settings → API; server-side only).
 * ALURA_DAILY_CREDITS (60 — the Basic plan has 2,000 a month), ALURA_LANGUAGE (en).
 */
const db = require('../db');
const { httpError } = require('../auth');

const SID = 'alura_state';
const BASE = 'https://api.alura.io/v1';
const KEY = () => String(process.env.ALURA_API_KEY || '').trim();
const LANG = () => String(process.env.ALURA_LANGUAGE || 'en').trim() || 'en';
const DAILY = () => Math.max(0, Math.floor(Number(process.env.ALURA_DAILY_CREDITS ?? 60)));
const PER_PRODUCT = 4; // the most one product can cost
const REFRESH = 90 * 86400e3;
const configured = () => /^alura_sk_/.test(KEY());
const today = () => new Date().toISOString().slice(0, 10);

function state() { return db.settings.get(SID) || {}; }
function saveState(p) { return db.settings.get(SID) ? db.settings.update(SID, (x) => ({ ...x, ...(typeof p === 'function' ? p(x) : p) })) : db.settings.insert({ id: SID, ...(typeof p === 'function' ? p({}) : p) }); }
const usedToday = () => { const s = state(); return s.day === today() ? s.used || 0 : 0; };
const left = () => Math.max(0, DAILY() - usedToday());

/** One API call; records the credits Alura reports (Alura-Credits-Cost / -Remaining). */
async function call(path, params = []) {
  if (!configured()) throw httpError(409, 'Alura is not set up (ALURA_API_KEY)');
  const st = state();
  if (st.blocked_until > Date.now()) throw httpError(429, st.last_error || 'Alura is paused');
  const qs = params.length ? `?${params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')}` : '';
  const r = await fetch(`${BASE}${path}${qs}`, { headers: { Authorization: `Bearer ${KEY()}`, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
  const cost = Number(r.headers.get('alura-credits-cost')) || 0;
  const remaining = r.headers.get('alura-credits-remaining');
  saveState((x) => ({ day: today(), used: (x.day === today() ? x.used || 0 : 0) + cost, ...(remaining !== null ? { remaining: Number(remaining) } : {}) }));
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = `Alura: ${j.detail || j.title || j.code || `HTTP ${r.status}`}`.slice(0, 300);
    // 402 = the month's credits are used up; 429 = too fast or the day's share is used: wait instead of asking again
    const wait = r.status === 402 ? 24 * 3600e3 : r.status === 429 ? Math.max(60e3, (Number(r.headers.get('retry-after')) || 600) * 1000) : r.status === 401 || r.status === 403 ? 6 * 3600e3 : 0;
    saveState({ last_error: msg, last_error_at: Date.now(), ...(wait ? { blocked_until: Date.now() + wait } : {}) });
    throw httpError(r.status === 402 || r.status === 429 ? 429 : r.status === 401 || r.status === 403 ? 409 : 502, msg);
  }
  return j;
}

/** Alura keyword object → { text, etsy, google, competition, listings, trend }. */
function norm(x) {
  const text = String(x.keyword ?? x.text ?? x.query ?? x.name ?? '').toLowerCase().trim();
  return { id: x.id ? String(x.id) : null, text, etsy: Number(x.volume?.etsy_monthly) || 0, google: Number(x.volume?.google_monthly) || 0,
    competition: x.competition?.level || null, listings: Number(x.competition?.competing_listings) || 0, trend: Number.isFinite(x.trend?.change_3m) ? x.trend.change_3m : null };
}
const COMP = { very_low: 1.3, low: 1.15, medium: 1, high: 0.85, very_high: 0.7 };
/** Busy on Etsy and on Google, easier when competition is low, a little more when rising. */
const score = (k) => (k.etsy + k.google * 0.2) * (COMP[k.competition] || 1) * (k.trend !== null ? Math.min(1.3, Math.max(0.7, 1 + k.trend * 0.3)) : 1);

/** Keyword ideas for one product: [{ text, etsy, google, competition, … }], relevant ones first. */
async function ideasFor(l) {
  const K = require('./keywords');
  const seeds = K.seedsFor(l).filter((x) => !K.BRANDS.test(x) && x.split(' ').length >= 2 && x.split(' ').length <= 4).slice(0, 3);
  if (!seeds.length) return { seeds, all: [] };
  const found = (await call('/research/keywords', [...seeds.map((q) => ['q', q]), ['language', LANG()]])).data || [];
  const known = found.map(norm).filter((k) => k.text);
  const best = [...known].filter((k) => k.id).sort((a, b) => b.etsy - a.etsy)[0];
  let related = [];
  if (best && best.etsy > 0) related = ((await call(`/research/keywords/${encodeURIComponent(best.id)}/related`, [['limit', '25']])).data || []).map(norm).filter((k) => k.text);
  return { seeds, all: [...known, ...related] };
}

/** Adds the best Etsy search phrases to a product's keywords (keeps the others, 16 at most). */
async function improve(listingId) {
  const l = db.listings.get(listingId);
  if (!l) throw httpError(404, 'Product not found');
  const K = require('./keywords');
  const { seeds, all } = await ideasFor(l);
  const stem = (w) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');
  const mine = new Set(K.words(`${l.title} ${(l.keywords || []).join(' ')} ${l.collection_group || ''} ${l.sourcing?.keyword || ''}`).map(stem));
  const fits = (t) => { const w = K.words(t); return w.length > 0 && w.every((x) => mine.has(stem(x)) || K.GENERIC.has(x)) && w.some((x) => mine.has(stem(x))); };
  const seen = new Set(); const picked = [];
  for (const k of all.filter((x) => (x.etsy >= 20 || x.google >= 100) && x.text.length <= 60 && !K.BRANDS.test(x.text) && fits(x.text)).sort((a, b) => score(b) - score(a))) {
    const sig = K.words(k.text).map(stem).sort().join(' '); if (seen.has(sig)) continue; seen.add(sig); picked.push(k); if (picked.length >= 8) break;
  }
  const rest = (l.keywords || []).filter((x) => !picked.some((p) => p.text === x));
  const keywords = [...new Set([...picked.map((x) => x.text), ...rest])].slice(0, 16);
  db.listings.update(l.id, (x) => ({ ...x, keywords, alura_kw: { at: Date.now(), language: LANG(), seeds, ideas: all.length, top: picked.map((k) => ({ text: k.text, etsy: k.etsy, google: k.google, competition: k.competition })) } }));
  return { id: l.id, keywords, top: picked };
}

let running = false;
/** Hourly: live products without Alura keywords (or older than 90 days), while today's credit budget lasts. */
async function tick({ max = 20 } = {}) {
  if (running || !configured() || left() < PER_PRODUCT || state().blocked_until > Date.now()) return { skipped: true };
  running = true; let done = 0; let failed = 0;
  try {
    const todo = db.listings.all((l) => l.status === 'active' && (!l.alura_kw || Date.now() - l.alura_kw.at > REFRESH))
      .sort((a, b) => (b.created_at || 0) - (a.created_at || 0)).slice(0, max);
    for (const l of todo) {
      if (left() < PER_PRODUCT) break;
      try { await improve(l.id); done++; } catch (e) { failed++; if (e.status === 429 || e.status === 409) break; }
      await new Promise((r) => setTimeout(r, 2500)); // well under the plan's requests per minute
    }
  } finally { running = false; }
  if (done || failed) { console.log(`[alura] Etsy keywords for ${done} product(s)${failed ? `, ${failed} failed` : ''}`); saveState({ last_run: { at: Date.now(), done, failed } }); }
  return { done, failed };
}

function status() {
  const s = state();
  const withData = db.listings.all((l) => l.alura_kw);
  const top = withData.flatMap((l) => (l.alura_kw.top || []).slice(0, 1).map((x) => ({ ...x, product: String(l.title).slice(0, 60), id: l.id }))).sort((a, b) => b.etsy - a.etsy).slice(0, 15);
  return { configured: configured(), language: LANG(), used_today: usedToday(), daily: DAILY(), credits_remaining: s.remaining ?? null, last_run: s.last_run || null,
    last_error: s.last_error || null, paused_until: s.blocked_until > Date.now() ? s.blocked_until : null, products_done: withData.length, products_live: db.listings.all((l) => l.status === 'active').length, top };
}

/** The admin pressed "Update now": lift a pause (the owner may have added credits or fixed the key). */
function unblock() { saveState({ blocked_until: 0 }); }

module.exports = { configured, call, ideasFor, improve, tick, status, unblock, score, norm };
