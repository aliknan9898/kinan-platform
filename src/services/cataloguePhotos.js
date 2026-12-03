'use strict';

const catalog = require('./catalog');
const MAX_IMAGE = 110 * 1024;
const CDN = /^(?:[a-z0-9-]+\.)*(?:alicdn\.com|aliexpress-media\.com|cjdropshipping\.com|staticbg\.com)$/i;

function remotePhoto(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const r2 = String(process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
    if (r2 && url.href.startsWith(r2 + '/') && /\/p\/[a-f0-9]+\.jpg$/.test(url.pathname)) return url;
    if (!CDN.test(url.hostname)) return null;
    if (/(^|\.)alicdn\.com$/.test(url.hostname) && /\.(jpe?g|png)$/i.test(url.pathname) && !url.search) url.pathname += '_350x350q75.jpg';
    if (/(^|\.)cjdropshipping\.com$/.test(url.hostname) && !url.search) {
      url.searchParams.set('x-oss-process', 'image/resize,w_350,m_lfit/format,jpg/quality,q_75');
    }
    return url;
  } catch { return null; }
}

async function photo(item) {
  const match = /^\/img\/l\/[^/]+\/(\d+)(?:\?|$)/.exec(item.images?.[0] || '');
  if (match) {
    const local = catalog.imageData('l', item.id, Number(match[1]));
    return local?.type === 'image/jpeg' && local.body.length <= MAX_IMAGE ? local.body : null;
  }
  const url = remotePhoto(item.images?.[0]);
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2200), redirect: 'error' });
    if (!response.ok || !response.body || !/^image\/jpeg(?:;|$)/i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > MAX_IMAGE) {
      await response.body?.cancel();
      return null;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return size ? Buffer.concat(chunks, size) : null;
      size += value.byteLength;
      if (size > MAX_IMAGE) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } catch { return null; }
}

const cache = new Map();
async function editionPhotos(edition) {
  const items = edition.sections.flatMap((section) => section.items);
  const bytes = [];
  for (let i = 0; i < items.length; i += 12) {
    bytes.push(...await Promise.all(items.slice(i, i + 12).map((item) => {
      const key = item.id + '|' + item.images?.[0];
      const existing = cache.get(key);
      if (existing && existing.until > Date.now()) return existing.body;
      if (cache.size >= 110) cache.delete(cache.keys().next().value);
      const body = photo(item);
      cache.set(key, { body, until: Date.now() + 3600e3 });
      return body;
    })));
  }
  const photos = new Map();
  let total = 0;
  bytes.forEach((body, index) => {
    if (body && total + body.length <= 5_000_000) {
      photos.set(items[index].id, body);
      total += body.length;
    }
  });
  return photos;
}

module.exports = { editionPhotos, remotePhoto };
