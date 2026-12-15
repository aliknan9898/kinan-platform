// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship — compares delivery offers for one shipment between any two supported countries.
 *
 * A provider is { id, quote(shipment, { signal }) → [{ code, carrier, service, cost_minor, currency, days_min, days_max,
 * pickup, tracked }] }. A provider that fails or is slow never hides the others. Nothing is stored and nothing is booked here.
 *
 * KINAN_SHIP_MODE: anything but "demo" keeps the app switched off (404), so merging this code cannot publish invented prices.
 */
const countries = require('../countries');
const { httpError } = require('../auth');
const { isEU } = require('../services/taxes');

const CURRENCY = 'EUR';
const TIMEOUT_MS = 8000;
const LIMITS = { parcels: 10, weight_kg: 70, side_cm: 270, girth_cm: 400 };
const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, the usual courier rule; live providers apply their own
// Origins the shop does not deliver to but goods are sent from
const EXTRA = [['CN', 'China', 'الصين'], ['HK', 'Hong Kong', 'هونغ كونغ']];

const mode = () => (process.env.KINAN_SHIP_MODE === 'demo' ? 'demo' : 'off');
const enabled = () => mode() !== 'off';
const providers = () => (mode() === 'demo' ? [require('./demoProvider')] : []);

function shipCountries() {
  const list = countries.publicMarkets().map(([code, en, ar]) => [code, en, ar]);
  return [...list, ...EXTRA.filter(([code]) => !list.some(([c]) => c === code))];
}

function marginPct() {
  const n = Number(process.env.KINAN_SHIP_MARGIN_PCT || 0);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : 0;
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** Checks the request and returns a clean shipment. Every problem is reported at once, keyed by field. */
function parseShipment(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = {};
  const known = new Set(shipCountries().map(([c]) => c));
  const place = (key) => {
    const raw = b[key] && typeof b[key] === 'object' ? b[key] : {};
    const out = { country: text(raw.country, 2).toUpperCase(), city: text(raw.city, 80), postal_code: text(raw.postal_code, 16) };
    if (!known.has(out.country)) errors[`${key}.country`] = 'Choose a country from the list';
    else if (countries.isRestrictedDestination({ country_code: out.country, city: out.city, postal_code: out.postal_code })) errors[`${key}.city`] = 'We cannot ship to or from this place';
    if (!out.city) errors[`${key}.city`] = 'Enter the town or city';
    return out;
  };
  const from = place('from'); const to = place('to');

  const list = Array.isArray(b.parcels) ? b.parcels : [];
  if (!list.length) errors.parcels = 'Add at least one parcel';
  if (list.length > LIMITS.parcels) errors.parcels = `Up to ${LIMITS.parcels} parcels per shipment`;
  const parcels = list.slice(0, LIMITS.parcels).map((raw, i) => {
    const p = raw && typeof raw === 'object' ? raw : {};
    const num = (field, max, message) => {
      const n = ['number', 'string'].includes(typeof p[field]) && p[field] !== '' ? Number(p[field]) : NaN;
      if (!Number.isFinite(n) || n <= 0 || n > max) errors[`parcels.${i}.${field}`] = message;
      return n;
    };
    const out = {
      weight_kg: num('weight_kg', LIMITS.weight_kg, `Weight must be above 0 and up to ${LIMITS.weight_kg} kg`),
      length_cm: num('length_cm', LIMITS.side_cm, `Each side must be above 0 and up to ${LIMITS.side_cm} cm`),
      width_cm: num('width_cm', LIMITS.side_cm, `Each side must be above 0 and up to ${LIMITS.side_cm} cm`),
      height_cm: num('height_cm', LIMITS.side_cm, `Each side must be above 0 and up to ${LIMITS.side_cm} cm`)
    };
    const [a, c, d] = [out.length_cm, out.width_cm, out.height_cm].sort((x, y) => y - x);
    if (a + 2 * (c + d) > LIMITS.girth_cm && !errors[`parcels.${i}.length_cm`]) errors[`parcels.${i}.length_cm`] = 'This parcel is too large for parcel delivery';
    return out;
  });
  if (Object.keys(errors).length) throw Object.assign(httpError(400, 'Check the shipment details'), { details: errors });

  // Each parcel is charged by its real or volumetric weight, whichever is higher, in half-kilo steps
  const chargeable = parcels.reduce((sum, p) => sum + Math.ceil(Math.max(p.weight_kg, (p.length_cm * p.width_cm * p.height_cm) / VOLUMETRIC_DIVISOR) * 2) / 2, 0);
  return { from, to, parcels, chargeable_kg: chargeable };
}

/** Goods move without customs formalities inside one country or between EU countries; everywhere else a declaration is expected. */
const customsExpected = (a, b) => a !== b && !(isEU(a) && isEU(b));

async function ask(provider, shipment, timeoutMs) {
  const ctl = new AbortController();
  let timer;
  try {
    const late = new Promise((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')); }, timeoutMs); });
    const rows = await Promise.race([Promise.resolve().then(() => provider.quote(shipment, { signal: ctl.signal })), late]);
    if (!Array.isArray(rows)) throw new Error('bad response');
    return rows.filter((x) => x && x.currency === CURRENCY && Number.isInteger(x.cost_minor) && x.cost_minor > 0 && Number.isInteger(x.days_min) && Number.isInteger(x.days_max) && x.days_min >= 0 && x.days_max >= x.days_min)
      .map((x) => ({ ...x, provider: provider.id }));
  } finally { clearTimeout(timer); }
}

/** Offers for a shipment, cheapest first. Kinan's cost and margin are never part of the answer. */
async function compare(body, { list = providers(), timeoutMs = TIMEOUT_MS } = {}) {
  const shipment = parseShipment(body);
  const settled = await Promise.allSettled(list.map((p) => ask(p, shipment, timeoutMs)));
  settled.forEach((s, i) => { if (s.status === 'rejected') console.warn(`[ship] ${list[i].id} gave no prices: ${s.reason && s.reason.message}`); });
  const failed = settled.filter((s) => s.status === 'rejected').length;
  if (list.length && failed === list.length) throw httpError(503, 'Prices are not available right now. Try again in a few minutes.');

  const pct = marginPct();
  const options = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).map((x) => ({
    id: `${x.provider}:${x.code}`, carrier: x.carrier, service: x.service, price_minor: Math.ceil(Math.round(x.cost_minor * (100 + pct) * 100) / 10000),
    days_min: x.days_min, days_max: x.days_max, pickup: Boolean(x.pickup), tracked: Boolean(x.tracked)
  })).sort((a, b) => a.price_minor - b.price_minor || a.days_max - b.days_max);
  const fastest = [...options].sort((a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor)[0];
  return {
    demo: mode() === 'demo', currency: CURRENCY, chargeable_kg: shipment.chargeable_kg,
    customs_expected: customsExpected(shipment.from.country, shipment.to.country), partial: failed > 0,
    options: options.map((o, i) => ({ ...o, cheapest: i === 0, fastest: o === fastest }))
  };
}

const publicConfig = () => ({ demo: mode() === 'demo', currency: CURRENCY, limits: LIMITS, countries: shipCountries() });

module.exports = { mode, enabled, parseShipment, compare, publicConfig, customsExpected, shipCountries, LIMITS };
