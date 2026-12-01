'use strict';

const { httpError } = require('../auth');
const { isMarket } = require('../countries');

const cache = new Map();
const inFlight = new Map();
const TTL = 5 * 60e3;
const MAX_CACHE = 120;

function productImage(value) {
  if (typeof value !== 'string' || value.length > 2000) return null;
  try {
    const url = new URL(value.startsWith('//') ? 'https:' + value : value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
        !/(^|\.)alicdn\.com$/i.test(url.hostname)) return null;
    url.protocol = 'https:';
    return url.href;
  } catch { return null; }
}

async function retrieve(query, country) {
  const key = JSON.stringify([country, query.toLowerCase()]);
  const hit = cache.get(key);
  if (hit && Date.now() < hit.until) return hit.value;
  if (inFlight.has(key)) return inFlight.get(key);
  if (inFlight.size) return { status: 'busy', items: [] };
  const request = (async () => {
    try {
      const rows = await require('./aeSourcing').search(query, country);
      const items = new Map();
      for (const { id, title, image } of rows) {
        const name = String(title || '').trim().slice(0, 200);
        if (!name || !/^\d{9,20}$/.test(id)) continue;
        const photo = productImage(image);
        if (!items.has(id) || (!items.get(id).image && photo)) {
          items.set(id, { title: name, url: 'https://www.aliexpress.com/item/' + id + '.html', image: photo });
        }
      }
      const value = { status: 'ok', items: [...items.values()].slice(0, 30) };
      cache.delete(key);
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, { value, until: Date.now() + TTL });
      return value;
    } catch { return { status: 'unavailable', items: [] }; }
    finally { inFlight.delete(key); }
  })();
  inFlight.set(key, request);
  return request;
}

async function search(input, country, criteria) {
  const query = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : '';
  if (!query || query.length > 80 || !/^[\p{L}\p{N} &'()+,./-]+$/u.test(query)) throw httpError(400, 'Invalid product search');
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  if (!require('./aliexpress').apiReady()) return [{ source: 'aliexpress', status: 'unavailable', items: [] }];
  let timeout;
  try {
    const response = await Promise.race([
      retrieve(query, country),
      new Promise((resolve) => { timeout = setTimeout(() => resolve({ status: 'unavailable', items: [] }), 6500); })
    ]);
    const matchesTitle = require('./visual').titleMatcher(criteria);
    return [{ source: 'aliexpress', status: response.status, items: response.items.filter((item) => matchesTitle(item.title)).slice(0, 12) }];
  } finally { clearTimeout(timeout); }
}

module.exports = { search };
