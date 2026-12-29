// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Social publishing: the owner sends one product to Kinan's Facebook Pages and Instagram accounts from the admin.
 * One account per language. English uses the plain variable names, every other language a suffix (_AR, _FR, _DE, _IT, _ES):
 *   FACEBOOK_PAGE_ID, FACEBOOK_PAGE_ACCESS_TOKEN        a Page token with pages_manage_posts
 *   INSTAGRAM_ACCOUNT_ID, INSTAGRAM_ACCESS_TOKEN        see services/instagram.js (needs content publishing permission)
 * Nothing is ever posted by itself. Each attempt is saved before Meta is called, so a lost answer is never posted twice.
 */
const db = require('../db');
const { config } = require('../config');
const { httpError } = require('../auth');

const LANGS = ['en', 'ar', 'fr', 'de', 'it', 'es'];
const NETWORKS = ['facebook', 'instagram'];
const VERSION = 'v24.0';
const SID = 'social_posts';
const KEEP = 300;
const SHOP_NOW = { en: 'Shop now', ar: 'تسوّق الآن', fr: 'Acheter maintenant', de: 'Jetzt kaufen', it: 'Acquista ora', es: 'Compra ahora' };

const env = (name, lang) => String(process.env[lang === 'en' ? name : `${name}_${lang.toUpperCase()}`] || '').trim();
const numeric = (v) => /^\d+$/.test(v);

/** The account of a language on a network, or null when it is not (fully) set up. */
function account(network, lang) {
  if (network === 'facebook') {
    const id = env('FACEBOOK_PAGE_ID', lang); const token = env('FACEBOOK_PAGE_ACCESS_TOKEN', lang);
    return numeric(id) && token ? { id, token, host: 'graph.facebook.com' } : null;
  }
  const id = env('INSTAGRAM_ACCOUNT_ID', lang); const token = env('INSTAGRAM_ACCESS_TOKEN', lang);
  if (!token || (id && !numeric(id))) return null;
  return { id: id || 'me', token, host: id ? 'graph.facebook.com' : 'graph.instagram.com' };
}

/** A call to Meta. An error it answered with is `refused`; no usable answer leaves the outcome unknown. */
async function meta(acc, path, params, method = 'POST') {
  const url = new URL(`https://${acc.host}/${VERSION}/${path}`);
  const opts = { method, headers: { Authorization: `Bearer ${acc.token}` }, redirect: 'error', signal: AbortSignal.timeout(30000) };
  if (method === 'GET') for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  else opts.body = new URLSearchParams(params);
  const res = await fetch(url, opts);
  const json = await res.json();
  if (!res.ok || json.error) {
    const e = new Error(`Meta refused the request (HTTP ${res.status}${Number.isInteger(json.error?.code) ? `, code ${json.error.code}` : ''})`);
    e.refused = res.status < 500; throw e;
  }
  return json;
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function toFacebook(acc, { image, text }) {
  const out = await meta(acc, `${acc.id}/photos`, { url: image, caption: text });
  return out.post_id || out.id;
}
async function toInstagram(acc, { image, text }, pause = 2000) {
  // Until media_publish is called nothing is public, so any failure before it is a plain failure
  let box;
  try {
    box = await meta(acc, `${acc.id}/media`, { image_url: image, caption: text });
    for (let i = 0; ; i++) {
      const { status_code: s } = await meta(acc, box.id, { fields: 'status_code' }, 'GET');
      if (s === 'FINISHED') break;
      if (s === 'ERROR' || s === 'EXPIRED' || i >= 14) throw new Error('Instagram could not prepare the photo');
      await wait(pause);
    }
  } catch (e) { e.refused = true; throw e; }
  return (await meta(acc, `${acc.id}/media_publish`, { creation_id: box.id })).id;
}

const rows = () => db.settings.get(SID)?.items || [];
function save(items) { const v = { items: items.slice(0, KEEP) }; return db.settings.get(SID) ? db.settings.update(SID, v) : db.settings.insert({ id: SID, ...v }); }
const mark = (id, patch) => save(rows().map((x) => (x.id === id ? { ...x, ...patch } : x)));

/** The product as a post: text to edit and the photos each network accepts (Instagram: JPEG only). */
function draft(listingId, lang = 'en') {
  if (!LANGS.includes(lang)) throw httpError(400, 'Unknown language');
  const raw = db.listings.get(listingId);
  if (!raw || raw.status !== 'active') throw httpError(404, 'Product not available');
  const p = require('./catalog').buyerListing(listingId);
  const base = String(config.publicBaseUrl || '').replace(/\/$/, '');
  const photos = [...new Set(p.images.map((u) => (u.startsWith('/') ? base + u : u)))].filter((u) => /^https:\/\//.test(u));
  const jpeg = photos.filter((u) => /\.jpe?g$/i.test(new URL(u).pathname));
  const title = (lang === 'ar' && p.title_ar) || p.title;
  return { listing_id: p.id, lang, title, text: `${title}\n\n🛒 ${SHOP_NOW[lang]}: ${base}/p/${p.id}\n\n#KinanShop`, facebook_photo: photos[0] || null, instagram_photo: jpeg[0] || null };
}

/** Which accounts are set up, and the latest posts. Never returns a token. */
function status() {
  return { accounts: LANGS.map((lang) => ({ lang, ...Object.fromEntries(NETWORKS.map((n) => [n, Boolean(account(n, lang))])) })), posts: rows().slice(0, 30) };
}

async function publish({ listing_id, lang = 'en', network, text } = {}, userId = null, opts = {}) {
  if (!NETWORKS.includes(network)) throw httpError(400, 'Choose Facebook or Instagram');
  const d = draft(String(listing_id || ''), lang);
  const acc = account(network, lang);
  if (!acc) throw httpError(503, `${network === 'facebook' ? 'Facebook' : 'Instagram'} (${lang}) is not set up yet`);
  text = String(text ?? d.text).trim();
  if (!text) throw httpError(400, 'Write the post text');
  if (text.length > 2200) throw httpError(400, 'The post text can have at most 2200 characters');
  const image = d[`${network}_photo`];
  if (!image) throw httpError(400, network === 'instagram' ? 'Instagram needs a JPEG photo, and this product has none' : 'This product has no photo');
  const before = rows().find((x) => x.listing_id === d.listing_id && x.lang === lang && x.network === network && x.status !== 'failed');
  if (before) throw httpError(409, before.status === 'published' ? 'This product was already posted there' : 'An earlier attempt has no confirmed result. Check the account before posting again');

  const id = `soc_${require('crypto').randomBytes(8).toString('hex')}`;
  save([{ id, listing_id: d.listing_id, title: d.title, lang, network, status: 'sending', by: userId, at: Date.now() }, ...rows()]);
  try {
    const post = await (network === 'facebook' ? toFacebook(acc, { image, text }) : toInstagram(acc, { image, text }, opts.pause));
    mark(id, { status: 'published', post_id: String(post || '') });
  } catch (e) {
    mark(id, { status: e.refused ? 'failed' : 'unknown', error: e.refused ? e.message : 'No answer from Meta' });
    throw httpError(502, e.refused ? e.message : 'Meta did not confirm the post. Check the account before trying again');
  }
  return rows().find((x) => x.id === id);
}

/** The owner checked the account and the post is not there: allow another try. */
function release(id) {
  const x = rows().find((y) => y.id === id);
  if (!x) throw httpError(404, 'Not found');
  if (!['unknown', 'sending'].includes(x.status)) throw httpError(400, 'Only an unconfirmed attempt can be cleared');
  mark(id, { status: 'failed', error: 'Cleared by the owner' });
  return status();
}

module.exports = { LANGS, status, draft, publish, release };
