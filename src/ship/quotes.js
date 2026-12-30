// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship — compares delivery offers for one shipment between any two supported countries.
 *
 * A provider is { id, quote(shipment, { signal }) → [{ code, carrier, service, cost_minor, currency, days_min, days_max,
 * pickup, tracked }] }. A provider that fails or is slow never hides the others. Nothing is stored and nothing is booked here.
 *
 * Every offer has its OWN shipping terms (./terms.js): DDP, DAP, EXW or unconfirmed, from what the provider proved for that
 * service, account and route (`terms` on the row), never from the carrier's name. Only DDP offers include import duty, tax
 * and customs fees (estimated in ./ddp.js, shown apart). DAP and EXW offers say what is left out, and the customer accepts
 * it before paying. Unconfirmed offers are shown but cannot be booked.
 * Door to door is separate: `door_to_door` only when the provider confirms the collection. A row whose carrier collects but
 * did not confirm it sets `pickup_confirmed: false`; MaltaPost is handed in by the sender (`dropoff`, owner decision).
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
const terms = require('./terms');
const health = require('./health');
const registry = require('./carrierRegistry');
const compareOffers = require('./compareOffers');
const { quoteProviders } = require('./offerFanout');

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
const LIVE = () => [require('./easypostProvider'), require('./dhlProvider'), require('./aramexProvider'), require('./upsProvider'), require('./eurosenderProvider'), require('./easyshipProvider'), require('./sendcloudProvider'), require('./maltapostProvider'), require('./nssProvider')];
/** Live carriers whose accounts are configured; the demo carriers only when there is none (or in demo mode). */
function providers() {
  if (openToAll()) return [require('./demoProvider')];
  // Next to the carriers connected by API: the companies with a price list in Admin, each its own provider (./companies.js)
  const connected = [...LIVE().filter((p) => p.configured()), ...require('./companies').providers()]; const live = connected.filter((p) => registry.active(p.id));
  // Carriers switched off in Admin leave no offers; examples never take the place of real carriers
  if (connected.some((p) => !p.priceCheckOnly) && !live.some((p) => !p.priceCheckOnly)) return live;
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
  // The goods: needed for customs on every customs route (value, description), optional elsewhere.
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
    const once = () => Promise.resolve().then(() => provider.quote(shipment, { signal: ctl.signal }));
    // One more try when the carrier did not answer (a price question changes nothing there), inside the same time limit
    const call = () => Promise.race([once().catch(async (e) => { if (ctl.signal.aborted || health.classify(e).kind !== 'outage') throw e; await new Promise((ok) => setTimeout(ok, 200)); return once(); }), late]);
    const rows = await (registry.get(provider.id) ? health.run(provider.id, 'quote', call) : call());
    if (!Array.isArray(rows)) throw new Error('bad response');
    return rows.filter((x) => x && x.currency === CURRENCY && Number.isInteger(x.cost_minor) && x.cost_minor > 0 && Number.isInteger(x.days_min) && Number.isInteger(x.days_max) && x.days_min >= 0 && x.days_max >= x.days_min)
      .map((x) => ({ ...x, provider: provider.id, pickup: Boolean(x.pickup), dropoff: Boolean(x.dropoff) }));
  } finally { clearTimeout(timer); }
}

/** Where a price and a delivery time come from: the carrier now, Kinan's own estimate, a table read by hand, or an example. */
function provenance(x, list) {
  if (list.some((p) => p.id === x.provider && p.demo)) return { price: 'example', time: 'example' };
  if (x.price_list) return { price: 'price_list', time: 'price_list' };
  if (x.reference_price) return { price: 'reference', time: 'reference' };
  return { price: 'live', time: x.days_typical || ['aramex', 'maltapost'].includes(x.provider) ? 'estimated' : 'carrier' };
}
/** The wishes that steer a recommendation; anything unknown is ignored. */
function wishOf(b) {
  const days = Number(b?.deadline_days);
  return { wish: ['price', 'speed', 'value'].includes(b?.wish) ? b.wish : 'value', deadline_days: Number.isInteger(days) && days > 0 && days <= 90 ? days : null, incoterm: ['DDP', 'DAP', 'EXW'].includes(b?.want_terms) ? b.want_terms : null };
}

/** Offers for a shipment, cheapest first, WITH Kinan's cost and profit: for Admin only. */
/** `warehouse_key`: our warehouse the parcel is in. Set by the server only; price-list companies collect from there. */
async function compareInternal(body, { list = providers(), timeoutMs = TIMEOUT_MS, warehouse_key = null } = {}) {
  const shipment = { ...parseShipment(body), ...(warehouse_key ? { warehouse_key } : {}) };
  if (shipment.postal_only) list = list.filter((p) => p.worldwide); // duties are not known there, so no other carrier is asked
  const fanout = await quoteProviders({ providers: list, shipment, ask, timeoutMs });
  list = fanout.providers;
  const { settled, failed, provider_results } = fanout;
  settled.forEach((s, i) => { if (s.status === 'rejected') console.warn(`[ship] ${list[i].id} quote failed (${provider_results[i].reason})`); });
  if (list.length && failed === list.length) throw httpError(503, 'Prices are not available right now. Try again in a few minutes.');

  const s0 = settings.get(); const off = new Set(s0.disabled);
  const customs = customsExpected(shipment.from.country, shipment.to.country);
  const excluded = { switched_off: 0, not_door_to_door: 0, not_ddp: 0 };
  const rows = settled.flatMap((s) => (s.status === 'fulfilled' ? s.value : [])).map((x) => ({ ...x, id: `${x.provider}:${x.code}` })).filter((x) => {
    if (off.has(x.id)) { excluded.switched_off += 1; return false; }
    // Collected from the sender, or a postal service the owner chose to offer where the sender hands the parcel in (MaltaPost)
    if (!x.pickup && !x.dropoff) { excluded.not_door_to_door += 1; return false; }
    return true;
  });
  const quotedAt = Date.now();
  const options = rows.map((x) => {
    const collection = x.dropoff ? 'dropoff' : x.pickup_confirmed === false ? 'unconfirmed' : 'confirmed';
    const t = terms.resolve(x, shipment, { collection, id: x.id, at: quotedAt });
    const paid = t.incoterm === 'DDP'; const door = collection === 'confirmed' && t.incoterm !== 'EXW';
    const profit = profitMinor(x.cost_minor, { margin_pct: x.margin_pct ?? s0.margin_pct, min_profit_minor: x.min_profit_minor ?? s0.min_profit_minor }); // a company can have its own
    const shipping = x.cost_minor + profit;
    const d = paid ? ddp.estimate(shipment, shipping) : { duty_minor: 0, tax_minor: 0, fees_minor: 0, total_minor: 0, status: t.duties_payer };
    const fee = customs && paid ? s0.ddp_fee_minor : 0; // Kinan's customs clearance / duty-advance fee
    const dutiesTaxes = d.total_minor + fee;
    return {
      id: x.id, carrier: x.carrier, service: x.service, cost_minor: x.cost_minor, profit_minor: profit, ddp_fee_minor: fee,
      duty_minor: d.duty_minor, tax_minor: d.tax_minor, fees_minor: d.fees_minor,
      shipping_minor: shipping, duties_taxes_minor: dutiesTaxes, price_minor: shipping + dutiesTaxes,
      duties_estimated: customs && d.status === 'estimated', incoterm: t.incoterm, terms: t, dap: t.incoterm === 'DAP', customs_form: Boolean(x.customs_form), door_to_door: door, collection, dropoff: x.dropoff,
      price_source: provenance(x, list).price, time_source: provenance(x, list).time, insurance: 'not_offered',
      ...(!paid && customs && t.incoterm && !shipment.postal_only ? { receiver_duties_minor: ddp.estimate(shipment, shipping).total_minor } : {}),
      ...(x.departure ? { departure: x.departure } : {}), ...(x.reference_price ? { reference_price: true } : {}), bookable: t.status === 'confirmed' && !x.reference_price,
      days_min: x.days_min, days_max: x.days_max, pickup: collection === 'confirmed', tracked: Boolean(x.tracked)
    };
  }).sort((a, b) => b.bookable - a.bookable || a.price_minor - b.price_minor || a.days_max - b.days_max);
  const fastest = options.filter((o) => o.bookable).sort((a, b) => a.days_max - b.days_max || a.days_min - b.days_min || a.price_minor - b.price_minor)[0];
  // A price without duties is not "the lowest" next to prices that include them
  const cheapest = options.find((o) => o.bookable && o.incoterm === 'DDP') || options.find((o) => o.bookable);
  const best = compareOffers.bestValue(options);
  const recommended = compareOffers.recommend(options, { ...wishOf(body), priority: compareOffers.priorityFor(s0.priorities, shipment.from.country, shipment.to.country), reliability: compareOffers.reliability() });
  return {
    recommended, demo: list.some((p) => p.demo), currency: CURRENCY, chargeable_kg: shipment.chargeable_kg, incoterm: !options.length ? null : options.every((o) => o.incoterm === options[0].incoterm) ? options[0].incoterm : 'mixed', door_to_door: options.every((o) => o.door_to_door),
    customs_expected: customs, prepaid_scheme: customs ? ddp.prepaidScheme(shipment.to.country, shipment.goods.value) : null, partial: failed > 0, provider_results, excluded,
    options: options.map((o) => ({ ...o, cheapest: o === cheapest, fastest: o === fastest, best_value: o === best }))
  };
}

/** What customers get: the same offers without Kinan's cost and profit. */
/** `stored_parcel_id`: the parcel from our storage this quote is for (set by the server, services/storedShip.js). */
async function compare(body, { stored_parcel_id = null, ddp_only = false, ...opts } = {}) {
  const warehouse_key = stored_parcel_id ? require('../db').parcels.get(stored_parcel_id)?.warehouse_key || null : null;
  const out = await compareInternal(body, { list: bookable(), ...opts, warehouse_key });
  const { excluded, prepaid_scheme, recommended, provider_results, ...pub } = out;
  // Kept 30 minutes: a booking pays exactly these prices (src/ship/bookings.js).
  const lock = out.options.length ? require('./bookings').saveQuote(parseShipment(body), out, { stored_parcel_id }) : {};
  // App versions from before terms existed say "DDP, door to door" on every offer: they only get offers where that is true
  const told = ddp_only ? out.options.filter((o) => o.bookable && o.incoterm === 'DDP' && o.door_to_door) : out.options;
  return { ...pub, ...lock, options: told.map(({ cost_minor, profit_minor, ddp_fee_minor, ...o }) => ({ ...o, terms: terms.publicView(o.terms) })) };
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
// Live offers (EasyPost, DHL, Eurosender, Easyship, Sendcloud, MaltaPost) are not known in advance: an offer seen in a price check can be switched off by its id.
const LIVE_ID = /^(easypost|dhl|ups|eurosender|easyship|sendcloud|maltapost|nss):[A-Za-z0-9_-]{1,60}$/;
function saveSettings(patch, by) {
  const dynamic = (Array.isArray(patch?.disabled) ? patch.disabled : []).filter((x) => typeof x === 'string' && LIVE_ID.test(x));
  settings.set(patch, by, [...services().map((x) => x.id), ...dynamic, ...settings.get().disabled]);
  return adminView();
}

const publicConfig = () => ({ demo: providers().some((p) => p.demo), currency: CURRENCY, limits: LIMITS, countries: shipCountries(), destinations: destinations(), content_types: require('../services/maltapost').CONTENT_TYPES });

module.exports = { profitMinor, enabledFor, parseShipment, compare, compareInternal, adminView, saveSettings, publicConfig, customsExpected, shipCountries, LIMITS };
