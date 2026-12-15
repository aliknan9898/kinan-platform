// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship — compares delivery offers for one shipment between any two supported countries.
 *
 * A provider is { id, quote(shipment, { signal }) → [{ code, carrier, service, cost_minor, currency, days_min, days_max,
 * pickup, tracked }] }. A provider that fails or is slow never hides the others. Only anonymous price snapshots are kept. Nothing is booked.
 *
 * Only example carriers exist so far, so customers never get in: /ship answers 404 except for signed-in staff while the
 * preview is on (Admin → Kinan Ship).
 */
const countries = require('../countries');
const { httpError } = require('../auth');
const { isEU } = require('../services/taxes');
const records = require('./records');
const settings = require('./settings');

const CURRENCY = 'EUR';
const TIMEOUT_MS = 8000;
const LIMITS = { parcels: 10, weight_kg: 70, side_cm: 270, girth_cm: 400 };
const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, the usual courier rule; live providers apply their own
// Origins the shop does not deliver to but goods are sent from
const EXTRA = [['CN', 'China', 'الصين'], ['HK', 'Hong Kong', 'هونغ كونغ']];

const PREVIEW_ROLES = new Set(['admin', 'procurement', 'finance', 'support', 'warehouse']);
const enabledFor = (user) => (settings.get().preview && PREVIEW_ROLES.has(user?.role));
const sandbox = require('./eurosenderProvider');
const providers = () => sandbox.enabled() ? [sandbox] : [require('./demoProvider')];
const services = () => providers().flatMap((p) => p.services().map((s) => ({ ...s, id: `${p.id}:${s.code}`, demo: Boolean(p.demo) })));

function shipCountries() {
  const list = countries.publicMarkets().map(([code, en, ar]) => [code, en, ar]);
  return [...list, ...EXTRA.filter(([code]) => !list.some(([c]) => c === code))];
}

/** Kinan's profit in cents: the percentage (rounded up) or the minimum, whichever is higher. */
function profitMinor(cost, { margin_pct: pct, min_profit_minor: min }) {
  const basisPoints = BigInt(Math.round(pct * 100));
  const roundedUp = (BigInt(cost) * basisPoints + 9999n) / 10000n;
  return Math.max(Number(roundedUp), min);
}

const text = (v) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';

/** Checks the request and returns a clean shipment. Every problem is reported at once, keyed by field. */
function parseShipment(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = {};
  const known = new Set(shipCountries().map(([c]) => c));
  const place = (key) => {
    const raw = b[key] && typeof b[key] === 'object' ? b[key] : {};
    const out = { country: text(raw.country).toUpperCase(), city: text(raw.city), postal_code: text(raw.postal_code) };
    if (!known.has(out.country)) errors[`${key}.country`] = 'Choose a country from the list';
    else if (countries.isRestrictedDestination({ country_code: out.country, city: out.city, postal_code: out.postal_code })) errors[`${key}.city`] = 'We cannot ship to or from this place';
    if (out.city.length > 80) errors[`${key}.city`] = 'Use up to 80 characters for the city';
    if ((raw.postal_code != null && typeof raw.postal_code !== 'string') || out.postal_code.length > 16) {
      errors[`${key}.postal_code`] = 'Enter a postcode of up to 16 characters';
    }
    if (!out.city) errors[`${key}.city`] = 'Enter the town or city';
    return out;
  };
  const from = place('from'); const to = place('to');

  let goods;
  if (b.goods !== undefined) {
    const { description, category, value_minor } = b.goods || {};
    goods = { description: text(description), category, value_minor };
    if (!goods.description || goods.description.length > 160) errors['goods.description'] = 'Describe the goods in 1 to 160 characters';
    if (!['clothing', 'books', 'electronics', 'other'].includes(category)) errors['goods.category'] = 'Choose a category';
    if (!Number.isSafeInteger(value_minor) || value_minor <= 0) errors['goods.value_minor'] = 'Enter a positive EUR value with up to two decimals';
  }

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
  return { from, to, goods, parcels, chargeable_kg: chargeable };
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
    const valid = rows.filter((x) => x && x.currency === CURRENCY &&
      [x.code, x.carrier, x.service].every(v => typeof v === 'string' && v.trim() && !/[\x00-\x1f\x7f]/.test(v)) &&
      x.code === x.code.trim() && !x.code.includes(':') &&
      [x.pickup, x.tracked].every(v => v === undefined || typeof v === 'boolean') &&
      Number.isSafeInteger(x.cost_minor) && x.cost_minor > 0 &&
      Number.isSafeInteger(x.days_min) && Number.isSafeInteger(x.days_max) &&
      x.days_min >= 0 && x.days_max >= x.days_min);
    if (rows.length && !valid.length) throw new Error('Invalid offers');
    return valid.map(x => ({ ...x, provider: provider.id }));
  } finally { clearTimeout(timer); }
}

/** Offers for a shipment, cheapest first, WITH Kinan's cost and profit: for Admin only. */
async function compareInternal(body, { list = providers(), timeoutMs = TIMEOUT_MS } = {}) {
  const shipment = parseShipment(body);
  const settled = await Promise.allSettled(list.map((p) => ask(p, shipment, timeoutMs)));
  settled.forEach((s, i) => { if (s.status === 'rejected') console.warn(`[ship] ${list[i].id} gave no prices`); });
  const failed = settled.filter((s) => s.status === 'rejected').length;
  if (list.length && failed === list.length) throw httpError(503, 'Prices are not available right now. Try again in a few minutes.');

  const s0 = settings.get(); const off = new Set(s0.disabled);
  const options = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).map((x) => ({ ...x, id: `${x.provider}:${x.code}` })).filter((x) => !off.has(x.id)).map((x) => {
    const profit = profitMinor(x.cost_minor, s0);
    return {
      id: x.id, carrier: x.carrier, service: x.service, cost_minor: x.cost_minor, profit_minor: profit, price_minor: x.cost_minor + profit,
      days_min: x.days_min, days_max: x.days_max, pickup: Boolean(x.pickup), tracked: x.tracked ?? null
    };
  }).filter(o => Number.isSafeInteger(o.price_minor)).sort((a, b) => a.price_minor - b.price_minor || a.days_max - b.days_max);
  const fastest = [...options].sort((a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor)[0];
  return {
    demo: list.some((p) => p.demo), currency: CURRENCY, chargeable_kg: shipment.chargeable_kg,
    customs_expected: customsExpected(shipment.from.country, shipment.to.country), partial: failed > 0,
    options: options.map((o, i) => ({ ...o, cheapest: i === 0, fastest: o === fastest }))
  };
}

/** What customers get: the same offers without Kinan's cost and profit. */
async function compare(body, opts) {
  const out = await compareInternal(body, opts);
  return { ...out, options: out.options.map(({ cost_minor, profit_minor, ...o }) => ({ ...o, ...records.issue(o, out.currency) })) };
}

/** Admin → Kinan Ship. */
function adminView() {
  const s = settings.get(); const off = new Set(s.disabled);
  return {
    sandbox: sandbox.enabled(), preview: s.preview, margin_pct: s.margin_pct, min_profit_minor: s.min_profit_minor, currency: CURRENCY,
    live_providers: providers().filter((p) => !p.demo).length, services: services().map((x) => ({ ...x, on: !off.has(x.id) })),
    countries: shipCountries(), updated_at: s.updated_at || null, updated_by: s.updated_by || null
  };
}
function saveSettings(patch, by) {
  if (patch?.updated_at !== null && !Number.isSafeInteger(patch?.updated_at)) {
    throw httpError(400, 'Reload the settings before saving.');
  }
  settings.set(patch, by, services().map((x) => x.id));
  return adminView();
}

const publicConfig = () => ({ sandbox: sandbox.enabled(), demo: providers().some((p) => p.demo), currency: CURRENCY, limits: LIMITS, countries: shipCountries() });

module.exports = { enabledFor, parseShipment, compare, compareInternal, adminView, saveSettings, publicConfig, customsExpected, shipCountries, LIMITS };
