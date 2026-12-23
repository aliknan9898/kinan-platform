'use strict';

const catalog = require('./catalog');
const sharp = require('sharp');

const MAX_INPUT = 3 * 1024 * 1024;
const MAX_IMAGE = 60 * 1024;
const RASTER = /^(?:image\/(?:jpeg|jpg|png|webp|avif|gif)|application\/octet-stream)(?:;|$)/i;
const CDN = /^(?:[a-z0-9-]+\.)*(?:alicdn\.com|aliexpress-media\.com|cjdropshipping\.com|staticbg\.com)$/i;

function remotePhoto(raw) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const r2 = String(process.env.R2_PUBLIC_URL || '').replace(/\/$/, '');
    if (r2 && url.href.startsWith(r2 + '/') && /\/p\/[a-f0-9]+\.(?:jpg|jpeg|png|webp|avif|gif)$/i.test(url.pathname)) return url;
    return CDN.test(url.hostname) ? url : null;
  } catch { return null; }
}

function thumbnail(url) {
  const sized = new URL(url);
  if (/(^|\.)alicdn\.com$/.test(sized.hostname) && /\.(jpe?g|png)$/i.test(sized.pathname) && !sized.search) {
    sized.pathname += '_350x350q75.jpg';
  }
  if (/(^|\.)cjdropshipping\.com$/.test(sized.hostname) && !sized.search) {
    sized.searchParams.set('x-oss-process', 'image/resize,w_350,m_lfit/format,jpg/quality,q_75');
  }
  return sized;
}

async function normalize(buffer) {
  if (!buffer?.length || buffer.length > MAX_INPUT) return null;
  try {
    const source = sharp(buffer, { limitInputPixels: 16_000_000, animated: false });
    const { format } = await source.metadata();
    if (!['jpeg', 'png', 'webp', 'heif', 'gif'].includes(format)) return null;
    for (const [width, quality] of [[420, 76], [300, 58]]) {
      const jpeg = await source.clone().rotate().resize({ width, height: width * 2, fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' }).jpeg({ quality }).toBuffer();
      if (jpeg.length <= MAX_IMAGE) return jpeg;
    }
  } catch { /* Corrupt or unsupported input, try the next product photo. */ }
  return null;
}

async function fetchPhoto(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2200), redirect: 'error' });
    if (!response.ok || !response.body || !RASTER.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > MAX_INPUT) {
      await response.body?.cancel();
      return null;
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return normalize(Buffer.concat(chunks, size));
      size += value.byteLength;
      if (size > MAX_INPUT) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } catch { return null; }
}

async function photo(item) {
  for (const image of (item.images || []).slice(0, 3)) {
    const match = /^\/img\/l\/([^/]+)\/(\d+)(?:\?|$)/.exec(image || '');
    if (match) {
      const local = match[1] === item.id && catalog.imageData('l', item.id, Number(match[2]));
      const jpeg = await normalize(local?.body);
      if (jpeg) return jpeg;
      continue;
    }
    const url = remotePhoto(image);
    if (!url) continue;
    const sized = thumbnail(url);
    const jpeg = await fetchPhoto(sized) || (sized.href !== url.href && await fetchPhoto(url));
    if (jpeg) return jpeg;
  }
  return null;
}

const cache = new Map();
async function editionPhotos(edition) {
  const items = edition.sections.flatMap((section) => section.items);
  const bytes = [];
  for (let i = 0; i < items.length; i += 12) {
    bytes.push(...await Promise.all(items.slice(i, i + 12).map((item) => {
      const key = JSON.stringify([item.id, item.images]);
      const existing = cache.get(key);
      if (existing && existing.until > Date.now()) return existing.body;
      if (cache.size >= 110) cache.delete(cache.keys().next().value);
      const entry = { body: null, until: Date.now() + 3600e3 };
      const body = photo(item).then((jpeg) => { if (!jpeg) entry.until = Date.now() + 3 * 60e3; return jpeg; });
      entry.body = body;
      cache.set(key, entry);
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
