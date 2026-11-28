// KINAN Partner API catalogue client. Requires Node.js 22+.
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

export async function exportCatalogue({ origin = 'https://kinan.shop', key, market = 'DE',
  locale = 'en', output = 'kinan-catalogue.json', incremental = false, limit = 100 }) {
  const host = new URL(origin);
  const loopback = host.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(host.hostname);
  if ((!loopback && host.protocol !== 'https:') || host.username || host.password || host.pathname !== '/' || host.search || host.hash) {
    throw new Error('Set KINAN_ORIGIN to an HTTPS origin (without a path).');
  }
  if (!/^knp_(?:test|live)_[A-Za-z0-9_-]+$/.test(key || '')) throw new Error('Set KINAN_PARTNER_KEY in your server environment.');
  market = market.toUpperCase();
  if (!/^[A-Z]{2}$/.test(market) || !/^[a-z]{2}(-[A-Z]{2})?$/.test(locale)) throw new Error('Use a market such as DE and locale such as en or de-DE.');

  async function get(path, query = {}) {
    const url = new URL('/api/partner/v1' + path, host);
    url.search = new URLSearchParams(query);
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(url, {
        headers: { Authorization: 'Bearer ' + key, Accept: 'application/json' },
        redirect: 'error', signal: AbortSignal.timeout(30000),
      });
      if (response.ok) return response.json();
      if ([429, 502, 503, 504].includes(response.status) && attempt < 3) {
        const retry = Number(response.headers.get('Retry-After')) || 2 ** attempt;
        if (retry <= 60) {
          if (response.body) await response.body.cancel();
          await wait(Math.max(1, retry) * 1000);
          continue;
        }
      }
      const problem = await response.json().catch(() => ({}));
      const error = new Error([response.status, problem.code, problem.detail || problem.title,
        response.headers.get('X-Request-Id')].filter(Boolean).join(' · '));
      error.code = problem.code;
      throw error;
    }
  }

  const me = await get('/me');
  if (!me.scopes.includes('catalog:read')) throw new Error('Your key needs catalog:read.');
  if (!me.markets.includes(market)) throw new Error('Market unavailable. Enabled markets: ' + me.markets.join(', '));
  const scope = { origin: host.origin, store_id: me.store.id, environment: me.environment, market, locale };
  const query = { market, locale, limit };
  const products = new Map();
  let cursor;
  if (incremental) {
    const saved = await readFile(output, 'utf8').then(JSON.parse, (e) => {
      if (e.code !== 'ENOENT') throw e;
      return null;
    });
    if (saved) {
      if (!Object.entries(scope).every(([field, value]) => saved[field] === value)) {
        throw new Error('Use a different output filename for this store, origin, environment, market or locale.');
      }
      if (!Array.isArray(saved.products) || typeof saved.sync_cursor !== 'string' || !saved.sync_cursor) {
        throw new Error('Invalid saved catalogue. Run a full export to rebuild it.');
      }
      cursor = saved.sync_cursor;
      for (const product of saved.products) products.set(product.product_id, product);
    }
  }
  if (!cursor) {
    let next;
    do {
      const page = await get('/catalog/products', { ...query, ...(next ? { cursor: next } : {}) });
      for (const product of page.data) products.set(product.product_id, product);
      if (page.next_cursor && page.next_cursor === next) throw new Error('Snapshot cursor did not advance.');
      next = page.next_cursor;
      cursor = page.sync_cursor;
    } while (next);
    if (!cursor) throw new Error('The snapshot is missing its final sync cursor.');
  }
  try {
    let more;
    do {
      const page = await get('/catalog/changes', { ...query, cursor });
      for (const change of page.data) {
        if (change.type === 'withdraw') products.delete(change.product_id);
        else if (change.type === 'upsert' && (products.get(change.product_id)?.version ?? 0) <= change.version) {
          products.set(change.product_id, change.product);
        }
      }
      more = page.has_more;
      if (!page.next_cursor || (more && page.next_cursor === cursor)) throw new Error('Invalid change-feed cursor.');
      cursor = page.next_cursor;
    } while (more);
  } catch (error) {
    if (incremental && error.code === 'CURSOR_EXPIRED') {
      return exportCatalogue({ origin, key, market, locale, output, limit });
    }
    throw error;
  }

  const result = { ...scope, sync_cursor: cursor, products: [...products.values()] };
  const temporary = output + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temporary, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(temporary, output);
  } finally {
    await rm(temporary, { force: true });
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { KINAN_ORIGIN, KINAN_PARTNER_KEY, KINAN_MARKET, KINAN_LOCALE } = process.env;
  const output = process.argv[2] || 'kinan-catalogue.json';
  exportCatalogue({ origin: KINAN_ORIGIN, key: KINAN_PARTNER_KEY, market: KINAN_MARKET, locale: KINAN_LOCALE,
    output, incremental: process.argv[3] === '--sync' })
    .then(({ products, environment }) => console.log(`${products.length} products (${environment}) saved to ${output}`))
    .catch((error) => { console.error(error.message); process.exitCode = 1; });
}
