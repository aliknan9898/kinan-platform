// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const https = require('node:https');
const net = require('node:net');
const { checkUrl, resolvePublic } = require('../../partner/webhooks');
const { httpError } = require('../../auth');

const MAX_BYTES = 1024 * 1024;
const globalIPv6 = new net.BlockList();
globalIPv6.addSubnet('2000::', 3, 'ipv6');

function pageUrl(raw) {
  const url = new URL(raw);
  url.hash = '';
  checkUrl(url.href);
  if (url.port || net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Public HTTPS hostname required');
  return url;
}

async function requestPage(url, signal) {
  const address = await resolvePublic(url.hostname);
  signal.throwIfAborted();
  const family = net.isIP(address);
  if (family === 6 && !globalIPv6.check(address, 'ipv6')) throw new Error('Public address required');
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      agent: false, signal, family,
      headers: { Accept: 'text/html, application/xhtml+xml', 'User-Agent': 'KINAN-ProductPreview/1.0' },
      lookup: (_host, options, callback) => options.all ? callback(null, [{ address, family }]) : callback(null, address, family),
    }, async (res) => {
      try {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.destroy();
          return resolve({ redirect: res.headers.location });
        }
        if (res.statusCode !== 200 || !/^(?:text\/html|application\/xhtml\+xml)\b/i.test(res.headers['content-type'] || '')) {
          res.destroy();
          throw new Error('Product page response unavailable');
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of res) {
          size += chunk.length;
          if (size > MAX_BYTES) {
            res.destroy();
            throw new Error('Product page exceeds size limit');
          }
          chunks.push(chunk);
        }
        resolve({ html: Buffer.concat(chunks).toString('utf8') });
      } catch (error) { reject(error); }
    });
    req.on('error', reject);
  });
}

function extractProduct(html, url) {
  // Read only explicitly declared Product data. Ordinary page titles and prices are not reliable listing data.
  for (const match of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    let data;
    try { data = JSON.parse(match[1]); } catch { continue; }
    const root = Array.isArray(data) ? data : [data];
    const nodes = root.flatMap((node) => [node, ...(Array.isArray(node?.['@graph']) ? node['@graph'] : [])]);
    const products = nodes.filter((node) => [node?.['@type']].flat().some((type) => /^(?:https?:\/\/schema\.org\/)?Product$/.test(type)));
    if (products.length !== 1) continue;
    const product = products[0];
    const clean = (value, max) => typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
    const title = clean(product.name, 200);
    if (!title) continue;
    const offers = [product.offers].flat().filter(Boolean);
    const offer = offers.length === 1 ? offers[0] : null;
    const price = typeof offer?.price === 'string' || typeof offer?.price === 'number' ? Number(offer.price) : NaN;
    const currency = clean(offer?.priceCurrency, 12).toUpperCase();
    return { title, description: clean(product.description, 5000),
      price: price > 0 && Number.isFinite(price) && /^[A-Z]{3}$/.test(currency) ? price : null,
      currency: /^[A-Z]{3}$/.test(currency) ? currency : null, host: url.hostname };
  }
  return null;
}

let active = 0;
async function preview(link, request = requestPage) {
  let url;
  try { url = pageUrl(link); }
  catch { throw httpError(400, 'Enter a public HTTPS product link.'); }
  if (active >= 8) throw httpError(429, 'Product previews are busy. Try again shortly.');
  active++;
  try {
    const signal = AbortSignal.timeout(7000);
    for (let hop = 0; hop <= 3; hop++) {
      const response = await request(url, signal);
      if (response.redirect) {
        url = pageUrl(new URL(response.redirect, url).href);
        continue;
      }
      const result = extractProduct(response.html, url);
      if (result) return result;
      break;
    }
  } catch { /* Present the same fallback for blocked or unreadable pages. */ }
  finally { active--; }
  throw httpError(422, 'This site did not provide readable product data. You can enter the details manually.');
}

module.exports = { preview, extractProduct };
