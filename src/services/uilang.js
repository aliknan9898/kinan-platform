// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * French, German, Italian and Spanish for every Kinan page.
 * The English phrases come from ./uiPhrases, in groups, so a page downloads only what it shows: `/i18n/<lang>.json` for
 * the phrases of public/assets/i18n.js and `/i18n/<lang>-<group>.json` for the others. Phrases the apps also use are
 * translated in uiSeed.json; the rest are translated by Kinan's AI a batch at a time and kept in settings (every 10
 * minutes, the shop first). A phrase that is not translated yet shows in English.
 */
const crypto = require('crypto');
const db = require('../db');
const phrases = require('./uiPhrases');

const LANGS = { fr: 'French', de: 'German', it: 'Italian', es: 'Spanish' };
const BATCH = 60;

const SEED = require('./uiSeed.json'); // { order: ['fr', 'de', 'it', 'es'], text: { English: [one per language] }, pages: { words that mean something else there } }
const seeded = (lang, k, scope) => (SEED[scope]?.[k] || SEED.text[k])?.[SEED.order.indexOf(lang)];

const cache = new Map();
/** Every English phrase of one group to translate (read from the page files, so both stay in step). */
function source(scope = 'shop') {
  if (!cache.has(scope)) {
    const keys = phrases.of(scope);
    cache.set(scope, { keys, hash: crypto.createHash('sha1').update(keys.join('\n')).digest('hex').slice(0, 10) });
  }
  return cache.get(scope);
}

const sid = (l, scope) => (scope === 'shop' ? `ui_${l}` : `ui_${l}_${scope}`);
/** What the AI has translated so far. */
function dict(lang, scope = 'shop') { return db.settings.get(sid(lang, scope))?.dict || {}; }

/** The page's dictionary for one language (only phrases still in use). */
function serve(lang, scope = 'shop') {
  if (!LANGS[lang] || !phrases.SCOPES.includes(scope)) return null;
  const { keys, hash } = source(scope); const d = dict(lang, scope); const out = {};
  for (const k of keys) { const t = d[k] || seeded(lang, k, scope); if (t) out[k] = t; }
  return { lang, v: `${hash}-${Object.keys(out).length}`, total: keys.length, done: Object.keys(out).length, dict: out };
}

const SCHEMA = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { i: { type: 'integer' }, t: { type: 'string' } }, required: ['i', 't'] } } }, required: ['items'] };

async function translateBatch(lang, keys) {
  const ai = require('./ai');
  const out = await ai.structured({
    system: `You translate the interface of Kinan, an online marketplace (shop, cart, checkout, orders, seller centre, shipping, warehouse and staff pages), from English to ${LANGS[lang]}. Write natural, short, friendly ${LANGS[lang]} as big shops like Amazon use. Keep exactly: placeholders like {0} {1} %s, numbers, currency signs, symbols (· → × ★ ✓ ✕ …), line breaks, and brand/product names (Kinan, Stripe, Taobao, Tmall, 1688, AliExpress, CJ, eBay, Google, Apple Pay, WhatsApp, PayPal). Keep the same capitalisation style (a button stays a short button label). Do not add quotes or notes.`,
    name: 'ui_translations', schema: SCHEMA, maxTokens: 6000, timeoutMs: 90000, kind: 'translate',
    text: `Translate each text. Answer with every index.\n${keys.map((k, i) => `${i}\t${k.replace(/\n/g, '\\n')}`).join('\n')}`
  });
  const res = {};
  for (const x of out.items || []) {
    const k = keys[x.i]; let t = String(x.t || '').replace(/\\n/g, '\n').trim();
    if (!k || !t) continue;
    const want = (k.match(/\{\d+\}|%s/g) || []).sort().join(); const got = (t.match(/\{\d+\}|%s/g) || []).sort().join();
    if (want !== got) continue; // lost a blank: keep English for this one
    res[k] = t.slice(0, 900);
  }
  return res;
}

const refused = new Set(); // phrases the AI did not give back in order: not asked again until the next start, so they never block the rest
let busy = false;
/** Every 10 minutes: translate up to `batches` batches per language of phrases not translated yet, the shop's first. */
async function tick({ batches = 2 } = {}) {
  if (busy || !require('./ai').enabled()) return { skipped: true };
  busy = true; const done = {};
  try {
    for (const lang of Object.keys(LANGS)) {
      let left = batches; done[lang] = 0;
      for (const scope of phrases.SCOPES) {
        if (left <= 0) break;
        const d = dict(lang, scope); const missing = source(scope).keys.filter((k) => !d[k] && !seeded(lang, k, scope) && !refused.has(`${lang} ${k}`));
        for (let i = 0; i < missing.length && left > 0; i += BATCH, left -= 1) {
          try {
            const part = missing.slice(i, i + BATCH); const got = await translateBatch(lang, part);
            for (const k of part) if (!got[k]) refused.add(`${lang} ${k}`);
            const id = sid(lang, scope); const cur = db.settings.get(id);
            const all = { ...(cur?.dict || {}), ...got };
            if (cur) db.settings.update(id, { dict: all, at: Date.now() }); else db.settings.insert({ id, dict: all, at: Date.now() });
            done[lang] += Object.keys(got).length;
          } catch (e) { console.warn(`[i18n] ${lang}: ${e.message}`); left = 0; break; }
        }
      }
    }
  } finally { busy = false; }
  const n = Object.values(done).reduce((a, x) => a + x, 0);
  if (n) console.log(`[i18n] translated ${JSON.stringify(done)}`);
  return done;
}

/** Progress per language over every group, for the admin. */
function status() {
  return Object.fromEntries(Object.entries(LANGS).map(([l, name]) => {
    const parts = phrases.SCOPES.map((scope) => serve(l, scope));
    return [l, { name, done: parts.reduce((a, p) => a + p.done, 0), total: parts.reduce((a, p) => a + p.total, 0) }];
  }));
}

module.exports = { LANGS, source, serve, tick, status, translateBatch, _reset: () => { cache.clear(); refused.clear(); } };
