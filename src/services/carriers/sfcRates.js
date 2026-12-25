// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';

// Read-only rating. Never enable the carrier booking adapter from checkout.
const endpoint = 'https://www.sfcservice.com/ishipsvc/http-api';
const pending = new Map();
const DEFAULT_DIVISION = '17'; // Huizhou Warehouse, the distribution center of the Kinan account
const divisionOf = (env) => env.SFC_DIVISION_ID || DEFAULT_DIVISION;

/**
 * SFC_RATE_SERVICES picks services per country in order of preference, e.g. "DE:WWMGR|STEXPTH,FR:WWMGR".
 * Returns { CC: [codes] }, or null when any entry is malformed: a typo must not silently change what customers pay.
 */
function countryServices(env) {
  const map = {};
  for (const entry of String(env.SFC_RATE_SERVICES || '').split(',').map(s => s.trim()).filter(Boolean)) {
    const m = /^([A-Z]{2}):([A-Z0-9]+(?:\|[A-Z0-9]+)*)$/.exec(entry);
    if (!m || Object.hasOwn(map, m[1])) return null;
    map[m[1]] = m[2].split('|');
  }
  return map;
}
/**
 * SFC_HANDLING_CNY: what the warehouse charges per order on top of the freight, as "first unit,each further unit,box".
 * getRates does not include it. Returns { first, extra, box }, or null when it is missing or malformed.
 */
function handling(env) {
  const m = /^(\d{1,4}(?:\.\d{1,2})?),(\d{1,4}(?:\.\d{1,2})?),(\d{1,4}(?:\.\d{1,2})?)$/.exec(String(env.SFC_HANDLING_CNY || '').replace(/\s+/g, ''));
  return m ? { first: Number(m[1]), extra: Number(m[2]), box: Number(m[3]) } : null;
}
const EU = new Set(['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE']);
/** SFC charges import VAT on EU parcels. Until it is confirmed whether getRates includes it, EU orders keep Kinan's own price. */
const allowedTo = (country, env) => !EU.has(country) || env.SFC_RATES_EU === 'true';
/** Services to try for a country, best first. SFC_RATE_SERVICE is always the last resort. */
const servicesFor = (country, env) => [...new Set([...((countryServices(env) || {})[country] || []), env.SFC_RATE_SERVICE])].filter(Boolean);

async function request(apiName, fields, env, send) {
  if (!['getRates', 'getShipTypes'].includes(apiName)) throw new Error('Unsupported operation');
  const HeaderRequest = { appKey: env.SFC_APP_KEY, token: env.SFC_API_TOKEN, userId: env.SFC_CUSTOMER_CODE };
  const body = new URLSearchParams({ apiName, parameter: JSON.stringify({ HeaderRequest, ...fields }) });
  const response = await send(endpoint, { method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(3500) });
  if (!response.ok) return null;
  return response.json();
}

/** { rate } or { failure }: why there is no usable rate, as a fixed code. */
async function findRate(info, env, send) {
  const data = await request('getRates', { ratesRequestInfo: info }, env, send);
  if (!data) return { failure: 'http_error' };
  // SFC answers its own errors with HTTP 200 and { code: 500, msg }. Never pass msg on: it is carrier-controlled text.
  if (!Array.isArray(data.rates) || (data.ask && data.ask !== 'Success')) return { failure: 'api_error' };
  const usable = r => ['CNY', 'RMB'].includes(r.currency) && /^\d+(\.\d+)?$/.test(String(r.totalfee)) &&
    Number(r.totalfee) > 0 && Number.isFinite(Number(r.totalfee));
  let seen = false;
  for (const code of servicesFor(info.country, env)) {
    const offered = data.rates.filter(r => r?.shiptypecode === code);
    if (offered.length) seen = true;
    const rate = offered.find(usable);
    if (rate) return { rate };
  }
  return { failure: seen ? 'bad_rate' : 'service_unavailable' };
}

const getRate = async (info, env, send) => (await findRate(info, env, send)).rate || null;

const REQUIRED = ['SFC_CUSTOMER_CODE', 'SFC_APP_KEY', 'SFC_API_TOKEN', 'SFC_RATE_SERVICE'];
/** Names (never values) of the settings live rates still need or cannot read; empty when rating is switched off. */
const missingSettings = (env = process.env) => (env.SFC_RATES_ENABLED === 'true'
  ? [...REQUIRED.filter(k => !env[k]), ...(countryServices(env) ? [] : ['SFC_RATE_SERVICES']), ...(handling(env) ? [] : ['SFC_HANDLING_CNY'])] : []);

/**
 * onResult({ ok, reason, listing_id?, missing? }) reports whether a warehouse quote used SFC. It is not called when SFC does
 * not apply (switched off, also for the EU, no warehouse items, flat pricing) or the address is still incomplete. It must not throw.
 */
async function rateWarehouse(items, address, fallback, { env, lookup, cnyRate, send = fetch, onResult = () => {} }) {
  const cc = fallback.country_code;
  if (env.SFC_RATES_ENABLED !== 'true' || !/^[A-Z]{2}$/.test(cc) || fallback.mode !== 'weight' || !fallback.fee || !allowedTo(cc, env)) return fallback;
  const fail = (reason, extra = {}) => { onResult({ ok: false, reason, ...extra }); return fallback; };
  const missing = missingSettings(env);
  if (missing.length) return fail('not_configured', { missing });
  if (!Number.isFinite(cnyRate) || cnyRate <= 0) return fail('no_exchange_rate');
  const zip = String(address.postal_code || '').trim();
  const state = String(address.state || '').trim() || cc;
  if (!/^[a-z0-9 -]{3,10}$/i.test(zip) || state.length > 64) return fallback;
  let units = 0, weight = 0, length = 0, width = 0, height = 0;
  for (const item of items) {
    const listing = lookup(item.listing_id);
    if (!listing || !['active', 'private'].includes(listing.status)) return fallback;
    if (listing.fulfillment === 'direct') continue;
    const sku = listing.skus?.find(s => s.mp_sku_id === item.mp_sku_id);
    const qty = Number(item.qty || 1);
    if (!sku || !Number.isSafeInteger(qty) || qty < 1) return fallback;
    const [kg, l, w, h] = ['weight_kg', 'length_cm', 'width_cm', 'height_cm'].map(k => Number(sku[k] ?? listing[k]));
    if (![kg, l, w, h].every(v => Number.isFinite(v) && v > 0)) return fail('missing_dimensions', { listing_id: item.listing_id });
    // Conservative single stack. SFC determines dimensional weight.
    units += qty;
    weight += kg * qty;
    length = Math.max(length, l);
    width = Math.max(width, w);
    height += h * qty;
  }
  if (!weight || !Number.isFinite(weight + height)) return fallback;
  const info = { country: cc, state, zip_code: zip, divisionId: divisionOf(env), priceType: '1',
    weight: String(Math.ceil(weight * 1000) / 1000), length: String(Math.ceil(length)),
    width: String(Math.ceil(width)), height: String(Math.ceil(height)) };
  const key = JSON.stringify([servicesFor(cc, env), info]);
  try {
    if (!pending.has(key)) {
      if (pending.size >= 8) return fail('busy');
      pending.set(key, findRate(info, env, send).finally(() => pending.delete(key)));
    }
    const { rate, failure } = await pending.get(key);
    if (!rate) return fail(failure);
    const h = handling(env);
    // Rounded up: a fraction of a cent must not become Kinan's loss (1e-6 absorbs floating point noise)
    const cents = Math.ceil((Number(rate.totalfee) + h.first + (units - 1) * h.extra + h.box) * 100 / cnyRate - 1e-6);
    if (!Number.isSafeInteger(cents) || cents <= 0) return fail('bad_rate');
    const days = String(rate.deliverytime || '');
    onResult({ ok: true });
    return { ...fallback, fee: cents / 100, carrier: 'SFC', sfc_service: rate.shiptypecode, weight_kg: Number(info.weight),
      chargeable_kg: null, days: /^\d+(?:\.\d+)?(?:[-~]\d+(?:\.\d+)?)?$/.test(days) ? days : fallback.days };
  } catch (e) {
    // Network exceptions can contain request details. Report only the kind of failure.
    return fail(e?.name === 'TimeoutError' ? 'timeout' : 'network_error');
  }
}
// Per-process counters. No address, order, credential or price is retained.
const counts = { live: 0, fallback: 0 };
async function liveQuote(items, address, fallback, options) {
  const quote = await rateWarehouse(items, address, fallback, options);
  if (fallback.mode === 'weight' && fallback.fee > 0) {
    counts[quote.carrier === 'SFC' ? 'live' : 'fallback']++;
  }
  return quote;
}
module.exports = { liveQuote, rateWarehouse, missingSettings, countryServices, servicesFor, divisionOf, handling, allowedTo, getRate, request, usage: () => ({ ...counts }) };
