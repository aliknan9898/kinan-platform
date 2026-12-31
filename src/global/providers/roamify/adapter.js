// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Roamify as an affiliate: KINAN shows the packages and sends the traveller to Roamify, which sells, charges, delivers
 * and refunds. Facts come from docs.getroamify.com (read 2026-12-31); what the documents leave open stays marked open.
 */
const crypto = require('crypto');
const client = require('./client');
const { iso } = require('../../countries');
const { toMicros } = require('../../money');

const LINK_HOSTS = new Set(['www.getroamify.com', 'getroamify.com']);
const ORDER_STATUS = new Set(['completed', 'pending', 'failed', 'refunded']);

const capabilities = {
  package_list: { certainty: 'documented', note: 'GET /api/esim/affiliate/packages; not yet called with a KINAN token.' },
  commission: { certainty: 'documented', note: '10% of what the traveller pays after the discount is the standard; the dashboard shows the rate of the account.' },
  order_events: { certainty: 'documented', note: 'Signed webhook affiliate/order with commission_amount; up to 3 retries.' },
  click_matching: { certainty: 'unconfirmed', note: 'No sub-ID is documented, so an order cannot be tied to a KINAN click.' },
  price_currency: { certainty: 'unconfirmed', note: 'The package list does not state the currency of price.' },
  commission_currency: { certainty: 'unconfirmed', note: 'Taken as order_currency; the documents do not say it outright.' },
  refund_reversal: { certainty: 'unconfirmed', note: 'KINAN counts a refunded order as zero commission until Roamify confirms its rule.' }
};

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
/** Links are used exactly as sent. One that leaves Roamify, or carries no referrer, would lose the sale or mislead: dropped. */
function goodLink(v) {
  if (typeof v !== 'string' || !/^[\x21-\x7e]{1,2000}$/.test(v)) return null; // it goes into a Location header
  let u; try { u = new URL(v); } catch { return null; }
  return u.protocol === 'https:' && !u.username && !u.password && !u.port && LINK_HOSTS.has(u.hostname) && u.searchParams.get('referrer') ? v : null;
}

/** The provider's list as KINAN offers. Regional and global plans are counted and left out: their country lists are not verified. */
function toOffers(groups) {
  const offers = new Map(); const skipped = { not_local: 0, bad_country: 0, bad_package: 0 };
  for (const g of groups) {
    const list = Array.isArray(g?.packages) ? g.packages : [];
    if (g?.region !== 'local') { skipped.not_local += list.length; continue; }
    const country = iso(g.countryCode);
    if (!country) { skipped.bad_country += list.length; continue; }
    for (const p of list) {
      const ref = ['string', 'number'].includes(typeof p?.id) ? String(p.id).slice(0, 200) : '';
      const price = toMicros(p?.price); const link = goodLink(p?.link); const days = Number(p?.validity);
      const name = text(p?.name, 200);
      if (!ref || !name || price === null || !link || !Number.isInteger(days) || days < 1 || days > 3650) { skipped.bad_package++; continue; }
      const id = `eo_${crypto.createHash('sha256').update(`roamify|${country}|${ref}`).digest('hex').slice(0, 24)}`;
      offers.set(id, {
        id, provider_ref: ref, country, name, price_micros: price, validity_days: days, link,
        details: {
          unlimited: p.isUnlimited === true, data_amount: typeof p.dataAmount === 'number' && p.dataAmount > 0 ? p.dataAmount : null, data_unit: text(p.dataUnit, 10) || null,
          identity_check: p.withKyc === true, top_up: p.withTopUp === true, hotspot: p.withHotspot === true, sms: p.withSMS === true, calls: p.withCall === true,
          networks: (Array.isArray(p.networks) ? p.networks : []).map((n) => text(typeof n === 'string' ? n : n?.name, 60)).filter(Boolean).slice(0, 8)
        }
      });
    }
  }
  return { offers: [...offers.values()], skipped };
}
const fetchOffers = async (opts) => toOffers(await client.packages(opts));

/** X-Roamify-Signature: hex HMAC-SHA256 of the raw body. False without a secret, so an unconfigured webhook accepts nothing. */
function verifyEvent(rawBody, headers) {
  const secret = process.env.ROAMIFY_WEBHOOK_SECRET; const given = String(headers['x-roamify-signature'] || '').trim().toLowerCase();
  if (!secret || !/^[0-9a-f]{64}$/.test(given)) return false;
  return crypto.timingSafeEqual(Buffer.from(given, 'hex'), crypto.createHmac('sha256', secret).update(rawBody).digest());
}

/** { type, conversion } for an affiliate order; conversion is null for other events; `invalid` names what is wrong. */
function parseConversion(event) {
  const type = `${text(event?.event_category, 40) || '?'}/${text(event?.event_type, 40) || '?'}`;
  if (type !== 'affiliate/order') return { type, conversion: null };
  const d = event.data || {}; const o = d.order_data || {};
  const orderId = ['string', 'number'].includes(typeof o.order_id) ? String(o.order_id).trim().slice(0, 200) : '';
  const c = {
    order_id: orderId, status: o.order_status, currency: String(o.order_currency || '').toUpperCase(),
    total_micros: toMicros(o.order_total), commission_micros: toMicros(d.commission_amount),
    rate: typeof d.commission_rate === 'number' && d.commission_rate >= 0 && d.commission_rate <= 100 ? d.commission_rate : null,
    at: Number.isFinite(d.timestamp) && d.timestamp > 1.5e9 && d.timestamp < 4e9 ? new Date(d.timestamp * 1000) : null
  };
  const invalid = !c.order_id ? 'order_id' : !ORDER_STATUS.has(c.status) ? 'order_status' : !/^[A-Z]{3}$/.test(c.currency) ? 'order_currency'
    : c.total_micros === null ? 'order_total' : c.commission_micros === null ? 'commission_amount' : !c.at ? 'timestamp' : null;
  return invalid ? { type, conversion: null, invalid, order_id: orderId || null } : { type, conversion: c };
}

/** The list's currency, once the owner has read it in the Roamify dashboard; until then prices are not shown. */
const priceCurrency = () => (/^[A-Z]{3}$/.test(process.env.ROAMIFY_PRICE_CURRENCY || '') ? process.env.ROAMIFY_PRICE_CURRENCY : null);

module.exports = { id: 'roamify', name: 'Roamify', model: 'affiliate', product_type: 'esim_data', capabilities, configured: client.configured, fetchOffers, toOffers, verifyEvent, parseConversion, priceCurrency };
