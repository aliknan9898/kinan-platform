// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

const db = require('../db');
const { httpError } = require('../auth');
const { seedsFor, words, GENERIC, BRANDS } = require('./keywords');

const STATE_ID = 'amazon_kw_state';
const REFRESH = 90 * 86400e3;
const LIMIT = 25;
const MICRO_USD = 1e6;
// DataForSEO Labs Amazon live pricing: $0.012/task + $0.00012/item.
const maxCost = (items) => 12000 + 120 * items;
const day = () => new Date().toISOString().slice(0, 10);
const usd = (micros) => micros / MICRO_USD;
const used = (state, date = day()) => state.day === date ? (state.used_micros || 0) : 0;
const daily = () => {
  const amount = Number(process.env.AMAZON_KW_DAILY_USD ?? 1);
  return Number.isFinite(amount) ? Math.max(0, Math.floor(amount * MICRO_USD)) : 0;
};
const market = () => ({
  location: process.env.AMAZON_KW_LOCATION?.trim() || 'United Kingdom',
  language: process.env.AMAZON_KW_LANGUAGE?.trim() || 'en'
});

async function dataForSeo(endpoint, params) {
  const auth = Buffer.from(`${process.env.DATAFORSEO_LOGIN.trim()}:${process.env.DATAFORSEO_PASSWORD}`).toString('base64');
  const response = await fetch(`https://api.dataforseo.com/v3/dataforseo_labs/amazon/${endpoint}/live`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([params]),
    signal: AbortSignal.timeout(30000),
    redirect: 'error'
  });
  const body = await response.json().catch(() => null);
  const task = body?.tasks?.[0];
  const cost = Number.isFinite(body?.cost) && body.cost >= 0 ? Math.round(body.cost * MICRO_USD) : null;
  const codes = [response.status, body?.status_code, task?.status_code];
  let pause = 0;
  let error = null;
  if (codes.some((code) => [402, 40200, 40201, 40203].includes(code)) ||
      [body?.status_message, task?.status_message].some((msg) => /insufficient\s+funds/i.test(msg || ''))) {
    pause = 86400e3;
    error = 'DataForSEO balance or account limit';
  } else if (codes.some((code) => [429, 40202, 40205, 40206].includes(code))) {
    const retryAfter = response.headers.get('retry-after');
    const delay = Number(retryAfter) * 1000 || Date.parse(retryAfter) - Date.now();
    pause = Math.max(3600e3, delay || 0);
    error = 'DataForSEO rate limit';
  } else if (codes.some((code) => [401, 403, 40100, 40104].includes(code))) {
    pause = 6 * 3600e3;
    error = 'DataForSEO authorization failed';
  } else if (!response.ok || body?.status_code !== 20000 || ![20000, 40102].includes(task?.status_code)) {
    error = 'DataForSEO request failed';
  }
  if (error) return { cost, pause, error };
  return { cost, result: task.result?.[0] };
}

const relatedMarkets = new Set(['united states', 'egypt', 'saudi arabia', 'united arab emirates']);
const canDiscover = (target) => relatedMarkets.has(target.location.toLowerCase());
const provider = {
  configured: () => Boolean(process.env.DATAFORSEO_LOGIN?.trim() && process.env.DATAFORSEO_PASSWORD),
  estimate(seeds, target) {
    return seeds.length * maxCost(LIMIT) +
      (seeds.length && !canDiscover(target) ? maxCost(seeds.length * (LIMIT + 1)) : 0);
  },
  async research(seeds, target, fits, request) {
    const direct = canDiscover(target);
    // Related Keywords has limited market coverage. Use US data for discovery only when needed.
    const discovery = direct ? target : { location: 'United States', language: 'en' };
    const ideas = [];
    for (const seed of seeds) {
      const result = await request(maxCost(LIMIT), () => dataForSeo('related_keywords', {
        keyword: seed, location_name: discovery.location, language_code: discovery.language,
        depth: 1, limit: LIMIT, include_seed_keyword: true
      }));
      const entries = [result?.seed_keyword_data, ...(result?.items || []).slice(0, LIMIT).map((item) => item.keyword_data)];
      for (const entry of entries) {
        const idea = normalize(entry?.keyword, entry?.keyword_info?.search_volume);
        if (idea.text) ideas.push(idea);
      }
    }
    if (direct || !seeds.length) return ideas;
    const keywords = [...new Set([...seeds, ...ideas.map((idea) => idea.text)].filter(fits))]
      .slice(0, seeds.length * (LIMIT + 1));
    if (!keywords.length) return [];
    const result = await request(maxCost(keywords.length), () => dataForSeo('bulk_search_volume', {
      keywords, location_name: target.location, language_code: target.language
    }));
    const requested = new Set(keywords);
    return (result?.items || []).map((item) => normalize(item.keyword, item.search_volume))
      .filter((idea) => requested.has(idea.text));
  }
};

function normalize(text, volume) {
  return { text: typeof text === 'string' ? text.toLowerCase().trim().replace(/\s+/g, ' ') : '',
    volume, competition: null }; // Neither DataForSEO Amazon response includes competition.
}

const tokens = (phrase) => String(phrase || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const stem = (word) => word.length > 3
  ? word.replace(/ies$/, 'y').replace(/(ss|sh|ch|x|z)es$/, '$1').replace(/(?<![su])s$/, '')
  : word;
function brand(phrase) {
  const normalized = tokens(phrase).join(' ');
  return BRANDS.test(normalized) || /\b(logitech|anker|nintendo|razer|kindle|ringke|spigen)\b/i.test(normalized);
}
const signature = (phrase) => tokens(phrase).map(stem).sort().join(' ');

function eligibleSeeds(listing) {
  return [...new Set(seedsFor(listing).map((text) => text.replace(/\s+/g, ' ')))].filter((text) => {
    const count = tokens(text).length;
    return count >= 2 && count <= 4 && text.length <= 60 && !brand(text);
  }).slice(0, 3);
}

function relevanceFor(listing) {
  const product = new Set(tokens(`${listing.title} ${(listing.keywords || []).join(' ')}`).map(stem));
  return (text) => text.length <= 60 && !brand(text) &&
    tokens(text).every((word) => product.has(stem(word)) || GENERIC.has(word)) &&
    words(text).some((word) => product.has(stem(word)));
}

function pickIdeas(listing, ideas) {
  const fits = relevanceFor(listing);
  const ranked = ideas.filter((idea) => Number.isFinite(idea.volume) && idea.volume >= 50 && fits(idea.text))
    .sort((a, b) => b.volume - a.volume || (a.competition ?? Infinity) - (b.competition ?? Infinity));
  const unique = new Map();
  for (const idea of ranked) {
    const key = signature(idea.text);
    if (!unique.has(key)) unique.set(key, idea);
    if (unique.size === 8) break;
  }
  return [...unique.values()];
}

async function improveListing(id, state, persist) {
  const listing = db.listings.get(id);
  if (!listing) throw httpError(404, 'Product not found');
  if (listing.status !== 'active') throw httpError(409, 'Product is not active');
  const seeds = eligibleSeeds(listing);
  const target = market();
  if (used(state) >= daily() || used(state) + provider.estimate(seeds, target) > daily()) return null;

  const ideas = await provider.research(seeds, target, relevanceFor(listing), async (reserved, call) => {
    const date = day();
    const before = used(state, date);
    if (before + reserved > daily()) throw httpError(429, 'Amazon keyword daily budget reached');
    // Keep the reservation on a timeout or unknown charge, including after a restart.
    await persist({ day: date, used_micros: before + reserved });
    const result = await call().catch(() => ({ error: 'DataForSEO request failed' }));
    const charge = result.cost ?? reserved;
    if (result.error || charge > reserved) {
      const message = result.error || 'DataForSEO exceeded the reserved cost';
      const pause = result.pause || (charge > reserved ? 86400e3 : 0);
      await persist({ used_micros: before + charge, last_error: message, blocked_until: pause ? Date.now() + pause : 0 });
      throw httpError(pause ? 429 : 502, message);
    }
    await persist({ used_micros: before + charge });
    return result.result;
  });

  const saved = db.listings.update(id, (current) => {
    if (current.status !== 'active') throw httpError(409, 'Product is not active');
    const top = pickIdeas(current, ideas);
    const picked = new Set(top.map((idea) => signature(idea.text)));
    const existing = (current.keywords || []).filter((text) => !picked.has(signature(text)));
    const keywords = [...new Set([...top.map((idea) => idea.text), ...existing])].slice(0, 16);
    return { ...current, keywords, amazon_kw: { at: Date.now(), market: target, seeds, ideas: ideas.length, top } };
  });
  if (!saved) throw httpError(404, 'Product not found');
  return { id, keywords: saved.keywords, top: saved.amazon_kw.top };
}

let running = false;
async function run(id, max) {
  const manual = id !== null;
  if (!provider.configured() || running || !daily()) {
    if (manual) throw httpError(409, 'Amazon keywords is unavailable or already running');
    return { skipped: true };
  }
  running = true;
  try {
    const result = await db.settings.withExclusive(STATE_ID, async (state, save) => {
      const persist = async (patch) => {
        Object.assign(state, patch);
        await save(state);
      };
      if (state.blocked_until > Date.now()) {
        if (manual) throw httpError(429, state.last_error);
        return { skipped: true };
      }
      if (manual) {
        const updated = await improveListing(id, state, persist);
        if (!updated) throw httpError(429, 'Amazon keyword daily budget reached');
        if (state.last_error) await persist({ last_error: null, blocked_until: 0 });
        return updated;
      }

      const todo = db.listings.peek((listing) => listing.status === 'active' &&
        (!listing.amazon_kw?.at || Date.now() - listing.amazon_kw.at > REFRESH))
        .sort((a, b) => (a.amazon_kw?.at || 0) - (b.amazon_kw?.at || 0) || a.created_at - b.created_at)
        .slice(0, max);
      let done = 0;
      let failed = 0;
      for (const listing of todo) {
        try {
          if (!await improveListing(listing.id, state, persist)) break;
          done++;
        } catch (error) {
          failed++;
          if (error.status !== 404 && error.status !== 409) break;
        }
      }
      if (done || failed) await persist({ last_run: { at: Date.now(), done, failed },
        ...(done && !failed ? { last_error: null, blocked_until: 0 } : {}) });
      return { done, failed };
    });
    if (!result && manual) throw httpError(409, 'Amazon keywords is already running');
    return result || { skipped: true };
  } finally {
    running = false;
  }
}

async function status() {
  const state = await db.settings.shared(STATE_ID) || {};
  const active = db.listings.peek((listing) => listing.status === 'active');
  const done = active.filter((listing) => listing.amazon_kw?.at);
  const busiest = new Map();
  for (const listing of done) {
    for (const idea of listing.amazon_kw.top || []) {
      const key = signature(idea.text);
      if (!busiest.has(key) || busiest.get(key).volume < idea.volume) busiest.set(key, idea);
    }
  }
  return { configured: provider.configured(), market: market(), used_today: usd(used(state)), daily: usd(daily()),
    products_done: done.length, products_live: active.length, running, last_run: state.last_run || null,
    paused_until: state.blocked_until > Date.now() ? state.blocked_until : null, last_error: state.last_error || null,
    top: [...busiest.values()].sort((a, b) => b.volume - a.volume).slice(0, 15) };
}

module.exports = { improve: (id) => run(id, 1), tick: ({ max = 20 } = {}) => run(null, max), status };
