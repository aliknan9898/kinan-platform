// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Runtime configuration edited in the admin panel (table api_service_configs). Values are checked before they are saved,
   merged over the defaults and cached for five seconds, so a change reaches every process almost at once. */
'use strict';
const pg = require('../pg');
const { invalid, notFound } = require('../errors');
const countries = require('../../countries');

const MODULES = ['products', 'warehouse', 'orders', 'shipping', 'reels', 'wallet', 'webhooks'];
const EVENTS = ['order.updated', 'warehouse.parcel_arrived', 'shipment.delivered', 'product.synced', 'product.price_changed'];
const SAMPLE = {
  'order.updated': { order_id: 'po_example0000000001', external_order_ref: 'SHOP-1001', version: 2, payment: 'settled', fulfillment: 'confirmed' },
  'warehouse.parcel_arrived': { parcel_id: 'whp_example0000000001', tracking_number: 'YT0000000000001', warehouse_code: 'CN-SZ', weight_grams: 850, dimensions_mm: { length: 300, width: 220, height: 120 }, version: 2 },
  'shipment.delivered': { shipment_id: 'shp_example0000000001', order_id: 'po_example0000000001', tracking_number: 'KNSB000000000001', delivered_at: '2026-01-15T10:00:00.000Z', version: 4 },
  'product.synced': { product_id: 'prd_example0000000001', status: 'active', version: 3 },
  'product.price_changed': { product_id: 'prd_example0000000001', version: 4, currency: 'EUR', variants: [{ variant_id: 'pv_example_1', old_price_minor: 1250, new_price_minor: 1310 }] }
};
const DEFAULTS = {
  modules: Object.fromEntries(MODULES.map((m) => [m, true])),
  pricing: { product_markup_pct: 0, shipping_markup_pct: 15, shipping_min_profit_minor: 100, ddp_fee_minor: 150, fees: { qc: 100, photos: 150, repack: 250, measure: 0, consolidation: 300 } },
  markets: { blocked: ['LY'] },
  limits: { default_rate_per_min: 120, default_daily_quota: 10000, log_retention_days: 30 },
  webhook_templates: Object.fromEntries(EVENTS.map((e) => [e, { enabled: true, sample: SAMPLE[e] }]))
};

const num = (field, v, min, max, whole = true) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (whole && !Number.isInteger(v))) throw invalid(field, `${whole ? 'Whole number' : 'Number'} from ${min} to ${max}`);
  return v;
};
const bool = (field, v) => { if (typeof v !== 'boolean') throw invalid(field, 'true or false'); return v; };
/** Keep known fields only; check[key](field, value) validates each one. */
function pick(prefix, patch, checks) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw invalid(prefix, 'Expected an object');
  const out = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!Object.prototype.hasOwnProperty.call(checks, k)) throw invalid(`${prefix}.${k}`, 'Unknown setting', 'unknown_field');
    out[k] = checks[k](`${prefix}.${k}`, v);
  }
  return out;
}
const each = (keys, fn) => Object.fromEntries(keys.map((k) => [k, fn]));
const pct = (f, v) => num(f, v, 0, 500, false); const cents = (f, v) => num(f, v, 0, 1e6);
const CHECKS = {
  modules: (v) => pick('modules', v, each(MODULES, bool)),
  pricing: (v) => pick('pricing', v, { product_markup_pct: pct, shipping_markup_pct: pct, shipping_min_profit_minor: cents, ddp_fee_minor: cents, fees: (f, x) => pick(f, x, each(Object.keys(DEFAULTS.pricing.fees), cents)) }),
  markets: (v) => pick('markets', v, { blocked: (f, x) => { if (!Array.isArray(x) || x.length > 250 || x.some((c) => !/^[A-Z]{2}$/.test(c))) throw invalid(f, 'List of ISO country codes'); return [...new Set(x)].sort(); } }),
  limits: (v) => pick('limits', v, { default_rate_per_min: (f, x) => num(f, x, 1, 100000), default_daily_quota: (f, x) => num(f, x, 1, 1e8), log_retention_days: (f, x) => num(f, x, 1, 365) }),
  webhook_templates: (v) => pick('webhook_templates', v, each(EVENTS, (f, x) => pick(f, x, {
    enabled: bool, sample: (g, s) => { if (!s || typeof s !== 'object' || Array.isArray(s) || JSON.stringify(s).length > 8192) throw invalid(g, 'A JSON object of at most 8 KB'); return s; }
  })))
};
// Samples are replaced as a whole; every other object is merged field by field
function merge(base, patch, key = '') {
  if (key === 'sample' || !patch || typeof patch !== 'object' || Array.isArray(patch) || !base || typeof base !== 'object') return patch === undefined ? base : patch;
  const out = { ...base }; for (const [k, v] of Object.entries(patch)) out[k] = merge(base[k], v, k); return out;
}

let cache = null; let at = 0;
async function all() {
  if (cache && Date.now() - at < 5000) return cache;
  const rows = (await pg.q('SELECT key, value FROM api_service_configs')).rows;
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  cache = Object.fromEntries(Object.entries(DEFAULTS).map(([k, d]) => [k, merge(d, saved[k])])); at = Date.now();
  return cache;
}
const get = async (key) => (await all())[key];
async function set(key, patch, by) {
  if (!Object.prototype.hasOwnProperty.call(CHECKS, key)) throw notFound('Setting');
  const clean = CHECKS[key](patch);
  await pg.tx(async (c) => {
    await c.query(`INSERT INTO api_service_configs (key, value) VALUES ($1, '{}') ON CONFLICT DO NOTHING`, [key]);
    const cur = (await c.query('SELECT value FROM api_service_configs WHERE key = $1 FOR UPDATE', [key])).rows[0].value;
    await c.query('UPDATE api_service_configs SET value = $2, version = version + 1, updated_by = $3, updated_at = now() WHERE key = $1', [key, JSON.stringify(merge(cur, clean)), by || null]);
  });
  cache = null;
  return get(key);
}
/** A destination KINAN ships to through the API: any ISO country except sanctioned/unserved ones and those the admin blocked. */
const ISO = new Set('AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
async function shippable(place) {
  const cc = String(place.country || '').toUpperCase();
  return ISO.has(cc) && !(await get('markets')).blocked.includes(cc) && !countries.isRestrictedDestination({ country_code: cc, city: place.city, state: place.region, postal_code: place.postal_code });
}
module.exports = { MODULES, EVENTS, DEFAULTS, ISO, all, get, set, shippable, _reset: () => { cache = null; } };
