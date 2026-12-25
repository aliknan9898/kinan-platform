'use strict';

const { httpError } = require('../../auth');

const configured = () => Boolean(process.env.HIOBUY_API_KEY?.trim());
const enabled = () => process.env.HIOBUY_IMAGE_PROBE === '1';

function imageBytes(data) {
  if (typeof data !== 'string' || data.length > 1400000) throw httpError(400, 'Choose a JPEG or PNG image under 1 MB');
  const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!match) throw httpError(400, 'Choose a JPEG or PNG image under 1 MB');
  const bytes = Buffer.from(match[2], 'base64');
  const valid = match[1] === 'jpeg' ? bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
    : bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (!valid || bytes.length > 1024 * 1024) throw httpError(400, 'Choose a JPEG or PNG image under 1 MB');
  return match[2];
}

async function imageSearch({ image }) {
  const key = process.env.HIOBUY_API_KEY?.trim();
  if (!key) throw httpError(503, 'HIOBuy is not configured');
  const response = await fetch('https://api.hiobuy.com/v1/products/search-by-image', {
    method: 'POST', redirect: 'error',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ channel: '1688', image_base64: imageBytes(image), language: 'en', page: 1, page_size: 10 }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw httpError(response.status, 'HIOBuy image search failed');
  const result = await response.json();
  if (!Array.isArray(result.items)) throw httpError(502, 'Unexpected HIOBuy response');
  return result.items.slice(0, 10).flatMap((item) => {
    const id = String(item?.id || '');
    const title = String(item?.title?.translated || item?.title?.original || '').trim().slice(0, 200);
    if (!/^\d{5,24}$/.test(id) || !title) return [];
    const amount = item.price?.promotion_amount ?? item.price?.display_amount;
    return [{ id, title, price: Number.isFinite(amount) && amount >= 0 ? amount : null, currency: 'CNY' }];
  });
}

module.exports = { configured, enabled, imageBytes, imageSearch };
