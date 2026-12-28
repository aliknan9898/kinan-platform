// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Import duty and consumption tax for every market Kinan sells to, used to build all-inclusive (delivered duty paid)
 * prices for Kinan's own supplier-shipped products (landed.js).
 *
 * One profile per destination country:
 *   vat            consumption tax (VAT / GST / sales tax) in %, charged on the whole price the customer pays
 *   duty           ad valorem customs duty in % for ordinary consumer goods made in China (no HS code per product yet)
 *   duty_free_upto consignment value (customs value, sale currency) at or under which no ad valorem duty is due
 *   flat_line      fixed duty per item line instead of the ad valorem duty, at or under `flat_line_upto` (EU €3)
 *   fee_line       fixed fee per item line (EU Union Handling Fee from 1 Nov 2026)
 *   fee_parcel     fixed clearance / handling fee per parcel (carrier, national fees)
 *   status         'verified' — official sources checked (Dec 2026); 'estimated' — a cautious default to protect the
 *                  margin (rates there vary by product and change often); override it in the admin when known
 *
 * Amounts are written in the currency the rule uses and converted to the sale currency (USD) at today's rate
 * (fx.js for EUR / GBP, the fixed fallback rates below for the others — thresholds are approximate on purpose).
 * Admin overrides (settings `tax_overrides`) replace any field of a country's profile.
 *
 * Sources (checked 2 Dec 2026):
 *  • EU €3 duty per item line on consignments ≤ €150 from 1 Jul 2026 (Council Reg. (EU) 2026/382; Commission guidance
 *    "Temporary flat fee on low-value imports", 8 Jun 2026); €2 Union Handling Fee per item line from 1 Nov 2026;
 *    France €2 per parcel from 1 Mar 2026; Romania 25 RON per parcel.
 *  • UK: £135 customs duty relief stays until the new regime (by Oct 2028); VAT 20% collected at sale
 *    (HMRC policy paper "Reforming the customs treatment of low value imports", 13 Jul 2026).
 *  • US: de minimis suspended for all countries; China-origin goods pay full duty stacks by HTS code (CBP / Zonos
 *    tracker, Nov 2026) — volatile, so a cautious 30% is used until products carry HTS codes.
 *  • Canada: C$20 duty and tax threshold for non-US/Mexico shipments (CBSA); GST 5% + provincial tax.
 *  • Australia GST 10% collected at sale up to A$1,000; New Zealand GST 15% up to NZ$1,000; Norway VOEC 25%.
 *  • GCC: VAT SA 15%, AE/OM 5%, BH 10%; duty 5%; UAE duty-free up to AED 1,000 (Dubai Customs notice 16/2026).
 *  • Türkiye: simplified low-value entry abolished 6 Feb 2026 — full duty and VAT; cautious 30% + 20% VAT.
 */
const db = require('../db');

const env = (k, d) => { const v = Number(process.env[k]); return Number.isFinite(v) && process.env[k] !== '' && process.env[k] != null ? v : d; };
// Units of a currency per 1 USD, used when fx.js has no rate (only EUR and GBP are live there)
const FALLBACK = { EUR: 0.93, GBP: 0.79, CAD: 1.38, AUD: 1.52, NZD: 1.68, NOK: 10.8, CHF: 0.88, SAR: 3.75, AED: 3.67, MYR: 4.4, RON: 4.65, USD: 1 };
const liveRate = (c) => { try { return require('./fx').chargeRate(c); } catch { return null; } }; // null: no rate yet
/** False when toSale has no rate for this currency and would count one unit as one dollar. */
const hasRate = (cur) => { const c = String(cur || '').toUpperCase(); return Boolean(c) && (c === 'USD' || liveRate(c) > 0 || Object.hasOwn(FALLBACK, c)); };
function toSale(amount, cur) {
  if (!amount) return 0;
  const c = String(cur || 'USD').toUpperCase();
  if (c === 'USD') return amount;
  const r = liveRate(c);
  return amount / (r > 0 ? r : FALLBACK[c] || 1);
}

const EU_VAT = { AT: 20, BE: 21, BG: 20, HR: 25, CY: 19, CZ: 21, DK: 25, EE: 24, FI: 25.5, FR: 20, DE: 19, GR: 24, HU: 27, IE: 23, IT: 22, LV: 21, LT: 21, LU: 17, MT: 18, NL: 21, PL: 23, PT: 23, RO: 21, SK: 23, SI: 22, ES: 21, SE: 25 };
const UHF_FROM = Date.UTC(2026, 10, 1); // EU Union Handling Fee, 1 Nov 2026

// [vat %, duty %, duty-free up to [amount, currency], fee per parcel [amount, currency], status]
const OTHER = {
  GB: [20, 8, [135, 'GBP'], [0, 'GBP'], 'verified'],
  NO: [25, 0, [0, 'NOK'], [0, 'NOK'], 'verified'],
  CH: [8.1, 5, [0, 'CHF'], [10, 'CHF'], 'estimated'], LI: [8.1, 5, [0, 'CHF'], [10, 'CHF'], 'estimated'],
  IS: [24, 10, [0, 'EUR'], [5, 'EUR'], 'estimated'],
  AL: [20, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'], AD: [4.5, 5, [0, 'EUR'], [3, 'EUR'], 'estimated'],
  BA: [17, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'], MD: [20, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'],
  MC: [20, 8, [0, 'EUR'], [0, 'EUR'], 'estimated'], ME: [21, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'],
  MK: [18, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'], RS: [20, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'],
  SM: [17, 8, [0, 'EUR'], [3, 'EUR'], 'estimated'], UA: [20, 10, [0, 'EUR'], [3, 'EUR'], 'estimated'],
  VA: [22, 8, [0, 'EUR'], [0, 'EUR'], 'estimated'],
  US: [0, 30, [0, 'USD'], [5, 'USD'], 'estimated'],
  CA: [13, 10, [20, 'CAD'], [10, 'CAD'], 'estimated'],
  AU: [10, 5, [1000, 'AUD'], [0, 'AUD'], 'verified'],
  NZ: [15, 10, [1000, 'NZD'], [0, 'NZD'], 'verified'],
  SA: [15, 5, [0, 'SAR'], [15, 'SAR'], 'estimated'], AE: [5, 5, [1000, 'AED'], [0, 'AED'], 'verified'],
  KW: [0, 5, [0, 'USD'], [3, 'USD'], 'estimated'], QA: [0, 5, [0, 'USD'], [3, 'USD'], 'estimated'],
  BH: [10, 5, [0, 'USD'], [3, 'USD'], 'estimated'], OM: [5, 5, [0, 'USD'], [3, 'USD'], 'estimated'],
  JO: [16, 10, [0, 'USD'], [3, 'USD'], 'estimated'], IQ: [0, 15, [0, 'USD'], [5, 'USD'], 'estimated'],
  LB: [11, 10, [0, 'USD'], [5, 'USD'], 'estimated'], PS: [16, 12, [0, 'USD'], [5, 'USD'], 'estimated'],
  SY: [0, 20, [0, 'USD'], [5, 'USD'], 'estimated'], YE: [0, 15, [0, 'USD'], [5, 'USD'], 'estimated'],
  EG: [14, 20, [0, 'USD'], [5, 'USD'], 'estimated'], TN: [19, 20, [0, 'USD'], [5, 'USD'], 'estimated'],
  DZ: [19, 30, [0, 'USD'], [5, 'USD'], 'estimated'], MA: [20, 25, [0, 'USD'], [5, 'USD'], 'estimated'],
  SD: [17, 20, [0, 'USD'], [5, 'USD'], 'estimated'], MR: [16, 20, [0, 'USD'], [5, 'USD'], 'estimated'],
  LY: [0, 15, [0, 'USD'], [5, 'USD'], 'estimated'],
  TR: [20, 30, [0, 'USD'], [5, 'USD'], 'estimated'],
  MY: [10, 0, [500, 'MYR'], [0, 'MYR'], 'estimated'], ID: [12, 15, [3, 'USD'], [3, 'USD'], 'estimated'],
  PK: [18, 20, [0, 'USD'], [5, 'USD'], 'estimated']
};
// Any market not listed: the most cautious common case
const UNKNOWN = [20, 20, [0, 'USD'], [5, 'USD'], 'estimated'];

const isEU = (cc) => Object.prototype.hasOwnProperty.call(EU_VAT, String(cc || '').toUpperCase());

function overrides() { try { return db.settings.get('tax_overrides')?.countries || {}; } catch { return {}; } }

/** The tax profile of a destination country (all money in the sale currency). */
function profile(cc, at = Date.now()) {
  cc = String(cc || '').toUpperCase();
  let p;
  if (isEU(cc)) {
    const fr = cc === 'FR' ? 2 : 0; const ro = cc === 'RO' ? toSale(25, 'RON') : 0;
    p = {
      cc, vat: EU_VAT[cc], duty: env('EU_DUTY_PCT', 8), duty_free_upto: 0,
      flat_line: toSale(env('EU_DUTY_EUR', 3), 'EUR'), flat_line_upto: toSale(150, 'EUR'),
      fee_line: at >= UHF_FROM ? toSale(env('EU_HANDLING_FEE_EUR', 2), 'EUR') : 0,
      fee_parcel: toSale(fr, 'EUR') + ro, status: 'verified'
    };
  } else {
    const [vat, duty, [free, fc], [fee, pc], status] = OTHER[cc] || UNKNOWN;
    p = { cc, vat, duty, duty_free_upto: toSale(free, fc), flat_line: 0, flat_line_upto: 0, fee_line: 0, fee_parcel: toSale(fee, pc), status: OTHER[cc] ? status : 'estimated' };
  }
  const o = overrides()[cc];
  if (o && typeof o === 'object') for (const k of ['vat', 'duty', 'duty_free_upto', 'flat_line', 'flat_line_upto', 'fee_line', 'fee_parcel']) if (Number.isFinite(Number(o[k])) && o[k] !== null && o[k] !== '') p[k] = Number(o[k]);
  if (o) p.status = 'override';
  return p;
}

/** Admin: change one country's profile (numbers only, sale currency). `remove: true` goes back to the defaults. */
function setOverride(cc, values, user) {
  const { isMarket } = require('../countries');
  const { httpError } = require('../auth');
  cc = String(cc || '').toUpperCase();
  if (!isMarket(cc)) throw httpError(400, 'Unknown country');
  const cur = db.settings.get('tax_overrides') || { id: 'tax_overrides', countries: {} };
  const countries = { ...(cur.countries || {}) };
  if (values && values.remove) delete countries[cc];
  else {
    const clean = {};
    const lim = { vat: 50, duty: 200, duty_free_upto: 100000, flat_line: 1000, flat_line_upto: 100000, fee_line: 1000, fee_parcel: 1000 };
    for (const [k, max] of Object.entries(lim)) {
      if (values?.[k] === undefined || values[k] === null || values[k] === '') continue;
      const n = Number(values[k]);
      if (!Number.isFinite(n) || n < 0 || n > max) throw httpError(400, `Invalid ${k}`);
      clean[k] = n;
    }
    if (!Object.keys(clean).length) throw httpError(400, 'Nothing to change');
    countries[cc] = { ...clean, by: user?.id || null, at: Date.now() };
  }
  if (db.settings.get('tax_overrides')) db.settings.update('tax_overrides', { countries }); else db.settings.insert({ id: 'tax_overrides', countries });
  return profile(cc);
}

/** Every market's profile, for the admin. */
function table() {
  const { MARKETS } = require('../countries');
  return MARKETS.map(([cc, en]) => ({ name: en, ...profile(cc) }));
}

module.exports = { profile, table, setOverride, isEU, EU_VAT, toSale, hasRate };
