'use strict';
/**
 * AliExpress words search for camera search (services/catalog/visualCatalog.js), cached for 5 minutes per country and phrase.
 * Only one search runs at a time: AliExpress refuses searches sent too close together.
 */
const { httpError } = require('../../auth');
const { isMarket } = require('../../countries');

const cache = new Map();
const inFlight = new Map();
const TTL = 5 * 60e3;
const MAX_CACHE = 120;

/** { status: 'ok' | 'busy' | 'unavailable', rows: [{ id, title, image, orders }] } */
async function retrieve(query, country) {
  const key = JSON.stringify([country, String(query).toLowerCase()]);
  const hit = cache.get(key);
  if (hit && Date.now() < hit.until) return hit.value;
  if (inFlight.has(key)) return inFlight.get(key);
  if (inFlight.size) await Promise.race([...inFlight.values()]).catch(() => {});
  const request = (async () => {
    try {
      const found = await require('../suppliers/aeSourcing').search(query, country);
      const rows = new Map();
      for (const { id, title, image, orders } of found) {
        const name = String(title || '').trim().slice(0, 200);
        if (!name || !/^\d{9,20}$/.test(id)) continue;
        if (!rows.has(id) || (!rows.get(id).image && image)) rows.set(id, { id, title: name, image: image || null, orders: Number(orders) > 0 ? Number(orders) : null, via: 'words' });
      }
      const value = { status: 'ok', rows: [...rows.values()].slice(0, 30) };
      cache.delete(key);
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, { value, until: Date.now() + TTL });
      return value;
    } catch { return { status: 'unavailable', rows: [] }; }
    finally { inFlight.delete(key); }
  })();
  inFlight.set(key, request);
  let timeout;
  try {
    return await Promise.race([request, new Promise((resolve) => { timeout = setTimeout(() => resolve({ status: 'unavailable', rows: [] }), 12000); })]);
  } finally { clearTimeout(timeout); }
}

/** Older shop pages: the same KINAN result cards, from words only (no supplier names or links). */
async function search(input, country, criteria) {
  const query = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : '';
  if (!query || query.length > 80 || !/^[\p{L}\p{N} &'()+,./-]+$/u.test(query)) throw httpError(400, 'Invalid product search');
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  const r = await require('./visualCatalog').find({ recognized: { query, criteria }, country });
  return [{ source: 'kinan', status: r.status === 'none' ? 'ok' : r.status, items: r.items }];
}

module.exports = { retrieve, search, _reset() { cache.clear(); inFlight.clear(); } };
