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
 * The one exception is MaltaPost (owner decision): handed in by the sender (`dropoff`), and outside the EU without duties
 * and taxes (`dap`): the receiver may have to pay them, and the customer accepts that before paying.
 * A provider row may carry `ddp: true` when the carrier bills duties and taxes to the sender.
 *
 * Providers: the live ones whose accounts are configured (EasyPost, Eurosender and Easyship multi-carrier, DHL Express, Aramex); the invented demo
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

const PREVIEW_ROLES = new Set(['admin', 'procurement', 'finance', 'support', 'warehouse']);
const openToAll = () => process.env.KINAN_SHIP_MODE === 'demo';
// The owner (signed in with Google, any role) may always open it; staff only while the preview is on
const enabledFor = (user) => openToAll() || Boolean(user?.owner) || (settings.get().preview && PREVIEW_ROLES.has(user?.role));
const LIVE = () => [require('./easypostProvider'), require('./dhlProvider'), require('./aramexProvider'), require('./eurosenderProvider'), require('./easyshipProvider'), require('./maltapostProvider'), require('./nssProvider')];
/** Live carriers whose accounts are configured; the demo carriers only when there is none (or in demo mode). */
function providers() {
  if (openToAll()) return [require('./demoProvider')];
  const live = LIVE().filter((p) => p.configured());
  // A provider for price checks only cannot take a booking, so it does not count as a connected carrier
  return live.some((p) => !p.priceCheckOnly) ? live : [require('./demoProvider')];
}
/** The carriers a customer can book. */
const bookable = () => providers().filter((p) => !p.priceCheckOnly);
const services = () => providers().flatMap((p) => p.services().map((s) => ({ ...s, id: `${p.id}:${s.code}`, demo: Boolean(p.demo) })));

function shipCountries() {
  const list = countries.publicMarkets().map(([code, en, ar]) => [code, en, ar]);
  return [...list, ...EXTRA.filter(([code]) => !list.some(([c]) => c === code))];
}

/** Where a parcel may go: with a worldwide postal carrier connected, more than the countries parcels are collected in. */
const destinations = () => (providers().some((p) => p.worldwide) ? [...new Map([...shipCountries(), ...countries.postalCountries()].map((x) => [x[0], x])).values()] : shipCountries());

/** Kinan's profit in cents: the percentage (rounded up) or the minimum, whichever is higher. */
function profitMinor(cost, { margin_pct: pct, min_profit_minor: min }) {
  return Math.max(Math.ceil(Math.round(cost * pct * 100) / 10000), min);
}

const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** Checks the request and returns a clean shipment. Every problem is reported at once, keyed by field. */
function parseShipment(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = {};
  const known = new Set(shipCountries().map(([c]) => c)); const world = new Set(countries.postalCountries().map(([c]) => c));
  const place = (key) => {
    const raw = b[key] && typeof b[key] === 'object' ? b[key] : {};
    const out = { country: text(raw.country, 2).toUpperCase(), city: text(raw.city, 80), postal_code: text(raw.postal_code, 16) };
    if (!known.has(out.country) && !(key === 'to' && world.has(out.country))) errors[`${key}.country`] = 'Choose a country from the list';
    else if (countries.isRestrictedDestination({ country_code: out.country, city: out.city, postal_code: out.postal_code })) errors[`${key}.city`] = 'We cannot ship to or from this place';
    if (!out.city) errors[`${key}.city`] = 'Enter the town or city';
    return out;
  };
  const from = place('from'); const to = place('to');
  const postal_only = !known.has(to.country);
  if (postal_only && !errors['to.country'] && from.country !== 'MT') errors['to.country'] = 'We ship to this country only from Malta';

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
  if (Object.keys(errors).length) throw Object.assign(httpError(400, 'Check the shipment details'), { details: errors });

  // Each parcel is charged by its real or volumetric weight, whichever is higher, in half-kilo steps
  const chargeable = parcels.reduce((sum, p) => sum + Math.ceil(Math.max(p.weight_kg, (p.length_cm * p.width_cm * p.height_cm) / VOLUMETRIC_DIVISOR) * 2) / 2, 0);
  return { from, to, parcels, goods, chargeable_kg: chargeable, ...(postal_only ? { postal_only } : {}) };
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
      .map((x) => ({ ...x, provider: provider.id, pickup: Boolean(x.pickup), dropoff: Boolean(x.dropoff), ddp: Boolean(x.ddp), dap: Boolean(x.dap) }));
  } finally { clearTimeout(timer); }
}

/** Offers for a shipment, cheapest first, WITH Kinan's cost and profit: for Admin only. */
async function compareInternal(body, { list = providers(), timeoutMs = TIMEOUT_MS } = {}) {
  const shipment = parseShipment(body);
  if (shipment.postal_only) list = list.filter((p) => p.worldwide); // duties are not known there, so no other carrier is asked
  const settled = await Promise.allSettled(list.map((p) => ask(p, shipment, timeoutMs)));
  settled.forEach((s, i) => { if (s.status === 'rejected') console.warn(`[ship] ${list[i].id} gave no prices: ${s.reason && s.reason.message}`); });
  const failed = settled.filter((s) => s.status === 'rejected').length;
  if (list.length && failed === list.length) throw httpError(503, 'Prices are not available right now. Try again in a few minutes.');

  const s0 = settings.get(); const off = new Set(s0.disabled);
  const customs = customsExpected(shipment.from.country, shipment.to.country);
  const excluded = { switched_off: 0, not_door_to_door: 0, not_ddp: 0 };
  const rows = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).map((x) => ({ ...x, id: `${x.provider}:${x.code}` })).filter((x) => {
    if (off.has(x.id)) { excluded.switched_off += 1; return false; }
    // Collected from the sender, or a postal service the owner chose to offer where the sender hands the parcel in (MaltaPost)
    if (!x.pickup && !x.dropoff) { excluded.not_door_to_door += 1; return false; }
    if (ddp.ddpAllowed(x, shipment)) x.dap = false;
    else if (!x.dap) { excluded.not_ddp += 1; return false; } // the receiver must never pay on delivery
    return true;
  });
  const options = rows.map((x) => {
    const profit = profitMinor(x.cost_minor, s0);
    const shipping = x.cost_minor + profit;
    const d = x.dap ? { duty_minor: 0, tax_minor: 0, fees_minor: 0, total_minor: 0, status: 'receiver' } : ddp.estimate(shipment, shipping);
    const fee = customs && !x.dap ? s0.ddp_fee_minor : 0; // Kinan's customs clearance / duty-advance fee
    const dutiesTaxes = d.total_minor + fee;
    return {
      id: x.id, carrier: x.carrier, service: x.service, cost_minor: x.cost_minor, profit_minor: profit, ddp_fee_minor: fee,
      duty_minor: d.duty_minor, tax_minor: d.tax_minor, fees_minor: d.fees_minor,
      shipping_minor: shipping, duties_taxes_minor: dutiesTaxes, price_minor: shipping + dutiesTaxes,
      duties_estimated: customs && d.status === 'estimated', incoterm: x.dap ? 'DAP' : 'DDP', dap: x.dap, customs_form: Boolean(x.customs_form), door_to_door: !x.dropoff, dropoff: x.dropoff,
      days_min: x.days_min, days_max: x.days_max, pickup: !x.dropoff, tracked: Boolean(x.tracked)
    };
  }).sort((a, b) => a.price_minor - b.price_minor || a.days_max - b.days_max);
  const fastest = [...options].sort((a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor)[0];
  // A price without duties is not "the lowest" next to prices that include them
  const cheapest = options.find((o) => !o.dap) || options[0];
  return {
    demo: list.some((p) => p.demo), currency: CURRENCY, chargeable_kg: shipment.chargeable_kg, incoterm: options.some((o) => o.dap) ? 'mixed' : 'DDP', door_to_door: options.every((o) => o.door_to_door),
    customs_expected: customs, prepaid_scheme: customs ? ddp.prepaidScheme(shipment.to.country, shipment.goods.value) : null, partial: failed > 0, excluded,
    options: options.map((o) => ({ ...o, cheapest: o === cheapest, fastest: o === fastest }))
  };
}

/** What customers get: the same offers without Kinan's cost and profit. */
/** `stored_parcel_id`: the parcel from our storage this quote is for (set by the server, services/shipping/storedShip.js). */
async function compare(body, { stored_parcel_id = null, ...opts } = {}) {
  const out = await compareInternal(body, { list: bookable(), ...opts });
  const { excluded, prepaid_scheme, ...pub } = out;
  // Kept 30 minutes: a booking pays exactly these prices (src/ship/bookings.js).
  const lock = out.options.length ? require('./bookings').saveQuote(parseShipment(body), out, { stored_parcel_id }) : {};
  return { ...pub, ...lock, options: out.options.map(({ cost_minor, profit_minor, ddp_fee_minor, ...o }) => o) };
}

/** Admin → Kinan Ship. */
function adminView() {
  const s = settings.get(); const off = new Set(s.disabled);
  return {
    preview: s.preview, open_to_all: openToAll(), margin_pct: s.margin_pct, min_profit_minor: s.min_profit_minor, ddp_fee_minor: s.ddp_fee_minor, currency: CURRENCY,
    live_providers: bookable().filter((p) => !p.demo).length,
    carriers: LIVE().map((p) => ({ id: p.id, name: p.name, connected: p.configured(), missing: p.missing() })),
    ddp: { eu_ioss: Boolean(ddp.prepaidScheme('MT', 1)), uk_vat: Boolean(String(process.env.UK_VAT_NUMBER || '').trim()) }, services: [...services(), ...s.disabled.filter((id) => !services().some((x) => x.id === id)).map((id) => ({ id, carrier: id.split(':')[0], service: id.split(':')[1] }))].map((x) => ({ ...x, on: !off.has(x.id) })),
    countries: shipCountries(), destinations: destinations(), updated_at: s.updated_at || null, updated_by: s.updated_by || null
  };
}
// Live offers (EasyPost, DHL, Eurosender, Easyship, MaltaPost) are not known in advance: an offer seen in a price check can be switched off by its id.
const LIVE_ID = /^(easypost|dhl|eurosender|easyship|maltapost|nss):[A-Za-z0-9_-]{1,60}$/;
function saveSettings(patch, by) {
  const dynamic = (Array.isArray(patch?.disabled) ? patch.disabled : []).filter((x) => typeof x === 'string' && LIVE_ID.test(x));
  settings.set(patch, by, [...services().map((x) => x.id), ...dynamic, ...settings.get().disabled]);
  return adminView();
}

const publicConfig = () => ({ demo: providers().some((p) => p.demo), currency: CURRENCY, limits: LIMITS, countries: shipCountries(), destinations: destinations(), content_types: require('../services/shipping/maltapost').CONTENT_TYPES });

module.exports = { enabledFor, parseShipment, compare, compareInternal, adminView, saveSettings, publicConfig, customsExpected, shipCountries, LIMITS };
