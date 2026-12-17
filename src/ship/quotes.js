// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship — compares delivery offers for one shipment between any two supported countries.
 *
 * A provider is { id, quote(shipment, { signal }) → [{ code, carrier, service, cost_minor, currency, days_min, days_max,
 * pickup, tracked }] }. A provider that fails or is slow never hides the others. Nothing is stored and nothing is booked here.
 *
 * Every offer is DOOR TO DOOR and DELIVERED DUTY PAID (DDP): the carrier collects from the sender, delivers to the
 * receiver's door, and Kinan pays import duty, tax and customs fees (estimated in ./ddp.js, shown apart and included in the
 * price). Offers without collection from the door, or that cannot be sold as DDP on the route, are left out.
 * A provider row may carry `ddp: true` when the carrier bills duties and taxes to the sender.
 *
 * Providers: the live ones whose accounts are configured (EasyPost multi-carrier, DHL Express, Aramex); the invented demo
 * carriers only when none is configured or KINAN_SHIP_MODE=demo. Customers never get in yet: /ship answers 404 except
 * for the owner (always, to try it before anyone else), for signed-in staff while the preview is on (Admin → Kinan Ship),
 * or for everyone on a development machine in demo mode.
 */
const countries = require('../countries');
const { httpError } = require('../auth');
const settings = require('./settings');
const ddp = require('./ddp');

const CURRENCY = 'EUR';
const TIMEOUT_MS = 8000;
const LIMITS = { parcels: 10, weight_kg: 70, side_cm: 270, girth_cm: 400, goods_eur: 10000, items: 50 };
const VOLUMETRIC_DIVISOR = 5000; // cm³ per kg, the usual courier rule; live providers apply their own
// Origins the shop does not deliver to but goods are sent from
const EXTRA = [['CN', 'China', 'الصين'], ['HK', 'Hong Kong', 'هونغ كونغ']];

// Countries whose addresses need a state or province (a 2–3 letter code such as NY, ON, NSW)
const REGION_COUNTRIES = ['US', 'CA', 'AU'];

const PREVIEW_ROLES = new Set(['admin', 'procurement', 'finance', 'support', 'warehouse']);
const openToAll = () => process.env.KINAN_SHIP_MODE === 'demo';
// The owner (signed in with Google, any role) may always open it; staff only while the preview is on
const enabledFor = (user) => openToAll() || Boolean(user?.owner) || (settings.get().preview && PREVIEW_ROLES.has(user?.role));
const LIVE = () => [require('./easypostProvider'), require('./dhlProvider'), require('./aramexProvider')];
/** Live carriers whose accounts are configured; the demo carriers only when there is none (or in demo mode). */
function providers() {
  if (openToAll()) return [require('./demoProvider')];
  const live = LIVE().filter((p) => p.configured());
  return live.length ? live : [require('./demoProvider')];
}
const services = () => providers().flatMap((p) => p.services().map((s) => ({ ...s, id: `${p.id}:${s.code}`, demo: Boolean(p.demo) })));

function shipCountries() {
  const list = countries.publicMarkets().map(([code, en, ar]) => [code, en, ar]);
  return [...list, ...EXTRA.filter(([code]) => !list.some(([c]) => c === code))];
}

/** Kinan's profit in cents: the percentage (rounded up) or the minimum, whichever is higher. */
function profitMinor(cost, { margin_pct: pct, min_profit_minor: min }) {
  return Math.max(Math.ceil(Math.round(cost * pct * 100) / 10000), min);
}

/** HS (customs tariff) code: 6, 8 or 10 digits, dots and spaces allowed; chapters 01–97 without the reserved 77. Null when not valid. */
function hsCode(v) {
  const s = String(v).trim();
  if (!/^\d[\d. ]*$/.test(s)) return null;
  const d = s.replace(/\D/g, ''); const chapter = Number(d.slice(0, 2));
  return [6, 8, 10].includes(d.length) && chapter >= 1 && chapter <= 97 && chapter !== 77 ? d : null;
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
    // Optional: some carriers only give a price for a full address. Left out of the result when not given.
    const line1 = text(raw.line1, 120).replace(/\s+/g, ' ');
    if (line1 && line1.length < 3) errors[`${key}.line1`] = 'Enter the street and house number';
    else if (line1) out.line1 = line1;
    const region = REGION_COUNTRIES.includes(out.country) ? text(raw.region, 20).toUpperCase() : '';
    if (region && !/^[A-Z]{2,3}$/.test(region)) errors[`${key}.region`] = 'Enter the state as 2 or 3 letters, for example NY';
    else if (region) out.region = region;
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
  // The goods: needed for customs on every DDP route (value, description), optional elsewhere.
  const g = b.goods && typeof b.goods === 'object' && !Array.isArray(b.goods) ? b.goods : {};
  const customs = !errors['from.country'] && !errors['to.country'] && ddp.customsExpected(from.country, to.country);
  const given = (v) => v !== undefined && v !== null && v !== '';
  const goods = { value: 0, description: text(g.description, 100), items: 1 };
  if (customs || given(g.value)) {
    const v = ['number', 'string'].includes(typeof g.value) && g.value !== '' ? Number(g.value) : NaN;
    if (!Number.isFinite(v) || v <= 0 || v > LIMITS.goods_eur) errors['goods.value'] = `Enter the value of the goods in euros, up to €${LIMITS.goods_eur.toLocaleString('en-GB')}`;
    else goods.value = Math.round(v * 100) / 100;
  }
  if (customs && goods.description.length < 3) errors['goods.description'] = 'Describe the goods, for example: cotton T-shirts';
  if (given(g.items)) {
    const n = Number(g.items);
    if (!Number.isInteger(n) || n < 1 || n > LIMITS.items) errors['goods.items'] = `Different kinds of goods: from 1 to ${LIMITS.items}`;
    else goods.items = n;
  }
  if (given(g.hs_code)) {
    const hs = ['number', 'string'].includes(typeof g.hs_code) ? hsCode(g.hs_code) : null;
    if (!hs) errors['goods.hs_code'] = 'Enter a customs code of 6, 8 or 10 digits, for example 6109.10';
    else goods.hs_code = hs;
  }
  if (Object.keys(errors).length) throw Object.assign(httpError(400, 'Check the shipment details'), { details: errors });

  // Each parcel is charged by its real or volumetric weight, whichever is higher, in half-kilo steps
  const chargeable = parcels.reduce((sum, p) => sum + Math.ceil(Math.max(p.weight_kg, (p.length_cm * p.width_cm * p.height_cm) / VOLUMETRIC_DIVISOR) * 2) / 2, 0);
  return { from, to, parcels, goods, chargeable_kg: chargeable };
}

/** Goods move without customs formalities inside one country or between EU countries; everywhere else a declaration is expected. */
const customsExpected = ddp.customsExpected;

async function ask(provider, shipment, timeoutMs) {
  const ctl = new AbortController();
  let timer;
  try {
    const late = new Promise((_, reject) => { timer = setTimeout(() => { ctl.abort(); reject(new Error('timeout')); }, timeoutMs); });
    const rows = await Promise.race([Promise.resolve().then(() => provider.quote(shipment, { signal: ctl.signal })), late]);
    if (!Array.isArray(rows)) throw new Error('bad response');
    return rows.filter((x) => x && x.currency === CURRENCY && Number.isInteger(x.cost_minor) && x.cost_minor > 0 && Number.isInteger(x.days_min) && Number.isInteger(x.days_max) && x.days_min >= 0 && x.days_max >= x.days_min)
      .map((x) => ({ ...x, provider: provider.id, pickup: Boolean(x.pickup), ddp: Boolean(x.ddp) }));
  } finally { clearTimeout(timer); }
}

/** A carrier's own message without the streets the customer typed (logs never hold addresses). */
const withoutStreets = (message, shipment) => [shipment.from.line1, shipment.to.line1].filter(Boolean)
  .reduce((m, s) => m.replace(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '[street]'), String(message ?? ''));

/** Offers for a shipment, cheapest first, WITH Kinan's cost and profit: for Admin only. */
async function compareInternal(body, { list = providers(), timeoutMs = TIMEOUT_MS } = {}) {
  const shipment = parseShipment(body);
  const settled = await Promise.allSettled(list.map((p) => ask(p, shipment, timeoutMs)));
  settled.forEach((s, i) => { if (s.status === 'rejected') console.warn(`[ship] ${list[i].id} gave no prices: ${withoutStreets(s.reason && s.reason.message, shipment)}`); });
  const failed = settled.filter((s) => s.status === 'rejected').length;
  if (list.length && failed === list.length) throw httpError(503, 'Prices are not available right now. Try again in a few minutes.');

  const s0 = settings.get(); const off = new Set(s0.disabled);
  const customs = customsExpected(shipment.from.country, shipment.to.country);
  const excluded = { switched_off: 0, not_door_to_door: 0, not_ddp: 0 };
  const rows = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).map((x) => ({ ...x, id: `${x.provider}:${x.code}` })).filter((x) => {
    if (off.has(x.id)) { excluded.switched_off += 1; return false; }
    if (!x.pickup) { excluded.not_door_to_door += 1; return false; } // door to door only: collected from the sender
    if (!ddp.ddpAllowed(x, shipment)) { excluded.not_ddp += 1; return false; } // the receiver must never pay on delivery
    return true;
  });
  const options = rows.map((x) => {
    const profit = profitMinor(x.cost_minor, s0);
    const shipping = x.cost_minor + profit;
    const d = ddp.estimate(shipment, shipping);
    const fee = customs ? s0.ddp_fee_minor : 0; // Kinan's customs clearance / duty-advance fee
    const dutiesTaxes = d.total_minor + fee;
    return {
      id: x.id, carrier: x.carrier, service: x.service, cost_minor: x.cost_minor, profit_minor: profit, ddp_fee_minor: fee,
      duty_minor: d.duty_minor, tax_minor: d.tax_minor, fees_minor: d.fees_minor,
      shipping_minor: shipping, duties_taxes_minor: dutiesTaxes, price_minor: shipping + dutiesTaxes,
      duties_estimated: customs && d.status === 'estimated', incoterm: 'DDP', door_to_door: true,
      days_min: x.days_min, days_max: x.days_max, pickup: true, tracked: Boolean(x.tracked)
    };
  }).sort((a, b) => a.price_minor - b.price_minor || a.days_max - b.days_max);
  const fastest = [...options].sort((a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor)[0];
  return {
    demo: list.some((p) => p.demo), currency: CURRENCY, chargeable_kg: shipment.chargeable_kg, incoterm: 'DDP', door_to_door: true,
    customs_expected: customs, prepaid_scheme: customs ? ddp.prepaidScheme(shipment.to.country, shipment.goods.value) : null, partial: failed > 0, excluded,
    options: options.map((o, i) => ({ ...o, cheapest: i === 0, fastest: o === fastest }))
  };
}

/** What customers get: the same offers without Kinan's cost and profit. */
async function compare(body, opts) {
  const out = await compareInternal(body, opts);
  const { excluded, prepaid_scheme, ...pub } = out;
  // Kept 30 minutes: a booking pays exactly these prices (src/ship/bookings.js).
  const lock = out.options.length ? require('./bookings').saveQuote(parseShipment(body), out) : {};
  return { ...pub, ...lock, options: out.options.map(({ cost_minor, profit_minor, ddp_fee_minor, ...o }) => o) };
}

/** Admin → Kinan Ship. */
function adminView() {
  const s = settings.get(); const off = new Set(s.disabled);
  return {
    preview: s.preview, open_to_all: openToAll(), margin_pct: s.margin_pct, min_profit_minor: s.min_profit_minor, ddp_fee_minor: s.ddp_fee_minor, currency: CURRENCY,
    live_providers: providers().filter((p) => !p.demo).length,
    carriers: LIVE().map((p) => ({ id: p.id, name: p.name, connected: p.configured(), missing: p.missing() })),
    ddp: { eu_ioss: Boolean(ddp.prepaidScheme('MT', 1)), uk_vat: Boolean(String(process.env.UK_VAT_NUMBER || '').trim()) }, services: [...services(), ...s.disabled.filter((id) => !services().some((x) => x.id === id)).map((id) => ({ id, carrier: id.split(':')[0], service: id.split(':')[1] }))].map((x) => ({ ...x, on: !off.has(x.id) })),
    countries: shipCountries(), updated_at: s.updated_at || null, updated_by: s.updated_by || null
  };
}
// Live offers (EasyPost, DHL) are not known in advance: an offer seen in a price check can be switched off by its id.
const LIVE_ID = /^(easypost|dhl):[A-Za-z0-9_-]{1,60}$/;
function saveSettings(patch, by) {
  const dynamic = (Array.isArray(patch?.disabled) ? patch.disabled : []).filter((x) => typeof x === 'string' && LIVE_ID.test(x));
  settings.set(patch, by, [...services().map((x) => x.id), ...dynamic, ...settings.get().disabled]);
  return adminView();
}

const publicConfig = () => ({ demo: providers().some((p) => p.demo), currency: CURRENCY, limits: LIMITS, countries: shipCountries(), region_countries: REGION_COUNTRIES });

module.exports = { enabledFor, parseShipment, compare, compareInternal, adminView, saveSettings, publicConfig, customsExpected, shipCountries, withoutStreets, LIMITS };
