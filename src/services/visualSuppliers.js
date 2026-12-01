'use strict';

const { httpError } = require('../auth');
const { isMarket } = require('../countries');

const cache = new Map();
const inFlight = new Map();
const busy = new Set();
const TTL = 5 * 60e3;
const MAX_CACHE = 120;

function result(title, url) {
  const clean = String(title || '').trim().slice(0, 200);
  return clean && url ? { title: clean, url } : null;
}

function ebayLink(value) {
  try {
    const url = new URL(value);
    const domain = /^www\.ebay\.(com|co\.uk|de|fr|it|es|ca|com\.au)$/i;
    if (url.protocol === 'https:' && domain.test(url.hostname) && !url.username && !url.password && !url.port &&
        /^\/itm\/(?:[^/]+\/)?\d+\/?$/.test(url.pathname)) return url.origin + url.pathname;
  } catch { /* Skip malformed supplier links. */ }
  return null;
}

const adapters = {
  cj: {
    ready: () => require('../cj/client').enabled(),
    async search(q, country) {
      const { items } = await require('./cj').search({ q, country, size: 12 });
      return items.map(({ pid, title }) => result(title, /^[\w-]{3,80}$/.test(pid) ? 'https://cjdropshipping.com/product/-p-' + pid + '.html' : null));
    }
  },
  aliexpress: {
    ready: () => require('./aliexpress').apiReady(),
    async search(q, country) {
      const items = await require('./aeSourcing').search(q, country);
      return items.map(({ id, title }) => result(title, /^\d{9,20}$/.test(id) ? 'https://www.aliexpress.com/item/' + id + '.html' : null));
    }
  },
  ebay: {
    ready: () => require('../ebay/client').connected() && require('../ebay/client').env() === 'production',
    async search(q, country) {
      const marketplace = require('./ebay').prefs().marketplace;
      const response = await require('../ebay/client').api('GET', '/buy/browse/v1/item_summary/search', undefined, {
        user: false, marketplace, query: { q, filter: 'deliveryCountry:' + country, limit: '12' }
      });
      return (response.itemSummaries || []).map((item) => result(item.title, ebayLink(item.itemWebUrl)));
    }
  }
};

async function run(source, adapter, query, country) {
  const key = JSON.stringify([source, country, query.toLowerCase()]);
  const hit = cache.get(key);
  if (hit && Date.now() < hit.until) return hit.value;
  if (inFlight.has(key)) return inFlight.get(key);
  if (busy.has(source)) return { source, status: 'busy', items: [] };
  busy.add(source);
  const request = (async () => {
    try {
      const raw = await adapter.search(query, country);
      const unique = new Map(raw.filter(Boolean).map((item) => [item.url, item]));
      const value = { source, status: 'ok', items: [...unique.values()].slice(0, 30) };
      cache.delete(key);
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
      cache.set(key, { value, until: Date.now() + TTL });
      return value;
    } catch { return { source, status: 'unavailable', items: [] }; }
    finally { busy.delete(source); inFlight.delete(key); }
  })();
  inFlight.set(key, request);
  return request;
}

async function search(input, country, criteria) {
  const query = typeof input === 'string' ? input.trim().replace(/\s+/g, ' ') : '';
  if (!query || query.length > 80 || !/^[\p{L}\p{N} &'()+,./-]+$/u.test(query)) throw httpError(400, 'Invalid product search');
  if (!isMarket(country)) throw httpError(400, 'Choose a delivery country');
  const matchesTitle = require('./visual').titleMatcher(criteria);
  const providers = Object.entries(adapters).filter(([, adapter]) => adapter.ready());
  return Promise.all(providers.map(async ([source, adapter]) => {
    let timeout;
    try {
      const response = await Promise.race([
        run(source, adapter, query, country),
        new Promise((resolve) => { timeout = setTimeout(() => resolve({ source, status: 'unavailable', items: [] }), 6500); })
      ]);
      return { ...response, items: response.items.filter((item) => matchesTitle(item.title)).slice(0, 6) };
    } finally { clearTimeout(timeout); }
  }));
}

module.exports = { search };
