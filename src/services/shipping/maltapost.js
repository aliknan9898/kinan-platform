// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * MaltaPost work orders for parcels Kinan posts from Malta (Admin → MaltaPost, the warehouse page and Kinan Ship bookings). An admin compares postage, then
 * creates one work order per parcel. It is paid and its label printed on the eSellers website, so nothing is charged here.
 * Settings `maltapost` keeps the last work orders without any recipient details.
 */
const crypto = require('node:crypto');
const db = require('../../db');
const mp = require('../../maltapost/client');
const { httpError } = require('../../auth');
const { isEU } = require('../money/landed');
const { isRestrictedDestination } = require('../../countries');

const SID = 'maltapost';
const KEEP = 50;
const CONTENT_TYPES = ['Sales of Goods', 'Gift', 'Commercial Sample', 'Documents', 'Returned Goods', 'Other'];
/**
 * MaltaPost asked its eSellers (9 July 2026) not to send parcels to the USA through this platform: they are declared at
 * maltapost.com/sendyouritem and handed in at Marsa or Għajnsielem. Its suspension also named the US territories. UN and UO are its own codes for the USA.
 */
const NOT_BY_ESELLERS = new Set(['US', 'PR', 'GU', 'VI', 'AS', 'MP', 'UM', 'UN', 'UO']);
// Places that use no postcodes: MaltaPost requires one, so zeros are sent
const NO_POSTCODE = new Set('AE QA HK MO AO AG AW BS BZ BJ BO BW BF CM KM CK CI CW DJ DM FJ GA GM GH GQ GD GY JM KI ML MR MW NR NU RW SC SL SB SR SX TG TK TO TT TV UG VU WS ZW'.split(' '));
const HS = /^(\d{6}|\d{8}|\d{10})$/;
// MaltaPost's own codes where they are not the ISO code (from its country table)
const OWN_CODE = { LY: '141', XK: 'KO', KP: '133' };

const list = (v) => (Array.isArray(v) ? v : Array.isArray(v?.Value) ? v.Value : Array.isArray(v?.value) ? v.value : []);
const text = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

function country(v, postcode = '') {
  const cc = text(v).toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc)) throw httpError(400, 'Country: 2 letters, for example GB');
  if (NOT_BY_ESELLERS.has(cc)) throw httpError(400, 'MaltaPost does not accept parcels to the USA through eSellers. Declare the parcel at maltapost.com/sendyouritem and hand it in at the Marsa post office.');
  if (isRestrictedDestination({ country_code: cc })) throw httpError(400, 'We cannot ship to or from this place');
  if (cc === 'GB' && /^BT\d/i.test(text(postcode))) return 'GZ'; // Northern Ireland has its own code
  return OWN_CODE[cc] || cc;
}
function whole(v, name, max) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > max) throw httpError(400, `${name}: a whole number from 1 to ${max}`);
  return n;
}
/** Too long is refused, never cut: a cut name or address could send the parcel to the wrong place. */
function field(v, name, max, required = true) {
  const s = text(v);
  if (!s && required) throw httpError(400, `${name} is missing`);
  if (s.length > max) throw httpError(400, `${name}: at most ${max} characters`);
  return s;
}

/** The document does not show the rates answer, so the usual names are looked for and an unknown shape is said plainly. */
function rateRow(x) {
  const pick = (re, ok) => { const k = Object.keys(x || {}).find((n) => re.test(n) && ok(x[n])); return k === undefined ? null : x[k]; };
  const filled = (v) => (typeof v === 'string' || typeof v === 'number') && v !== '';
  const code = pick(/^(postage)?(service)?code$/i, filled);
  const price = pick(/^(total|postage)?(rate|price|cost|amount)$/i, (v) => filled(v) && Number.isFinite(Number(v)));
  if (code === null) return null;
  return { code: String(code), name: String(pick(/description|name/i, filled) || code), price: price === null ? null : Number(price) };
}
async function rates(b = {}) {
  const grams = whole(b.weight_g, 'Weight in grams', 100000);
  const answer = await mp.rates(grams, country(b.country, b.postcode));
  const rows = list(answer);
  const services = rows.map(rateRow).filter(Boolean).sort((a, z) => (a.price ?? Infinity) - (z.price ?? Infinity));
  if (rows.length && !services.length) throw httpError(502, `MaltaPost answered with unknown fields: ${Object.keys(rows[0] || {}).join(', ').slice(0, 200)}`);
  if (!rows.length && !Array.isArray(answer?.Value ?? answer?.value ?? answer)) throw httpError(502, 'MaltaPost answered in an unknown format');
  return { services };
}

async function lockers() {
  return { lockers: list(await mp.lockers()).map((x) => ({ code: String(x.Code), name: String(x.Description || x.Code), max: [x.MaxLength, x.MaxWidth, x.MaxHeight].map(Number) })) };
}

/** One parcel in MaltaPost's format; checked here first so mistakes are named clearly. */
function parcel(b = {}) {
  const cc = text(b.country).toUpperCase();
  const code = country(cc, b.postcode);
  const phone = field(b.phone, 'Phone', 15, false); const email = field(b.email, 'Email', 50, false);
  if (!phone && !email) throw httpError(400, 'Add the phone or the email of the recipient');
  const item = {
    recipientName: field(b.first_name, 'First name', 14), recipientSurname: field(b.last_name, 'Last name', 20),
    recipientCountry: code, recipientAddressLine1: field(b.address1, 'Address line 1', 50),
    recipientTown: field(b.town, 'Town', 35), recipientPostCode: field(b.postcode || (NO_POSTCODE.has(cc) ? '00000' : ''), 'Postcode', 17),
    totalParcelWeight: whole(b.weight_g, 'Weight in grams', 100000), postageServiceCode: field(b.service, 'Postage service', 20)
  };
  const optional = { recipientOrganisation: field(b.company, 'Company', 100, false), recipientContactNumber: phone, recipientEmail: email, recipientAddressLine2: field(b.address2, 'Address line 2', 50, false), recipientAddressLine3: field(b.address3, 'Address line 3', 50, false) };
  for (const [k, v] of Object.entries(optional)) if (v) item[k] = v;
  if (b.locker) {
    if (cc !== 'MT') throw httpError(400, 'Lockers are only in Malta');
    Object.assign(item, { depositToLocker: true, lockerCode: field(b.locker, 'Locker', 7),
      packageSizeLengthCm: whole(b.length_cm, 'Length in cm', 200), packageSizeWidthCm: whole(b.width_cm, 'Width in cm', 200), packageSizeHeightCm: whole(b.height_cm, 'Height in cm', 200) });
  }
  // Customs details: required outside the EU, and by some EU countries, so they are sent whenever they are filled in
  if (!isEU(cc) || text(b.description)) {
    const type = CONTENT_TYPES.includes(b.content_type) ? b.content_type : 'Sales of Goods';
    const value = Number(b.value_eur); const hs = text(b.hs_code).replace(/[ .]/g, '');
    if (!(value > 0 && value <= 100000)) throw httpError(400, 'Value in euros is missing');
    if (!HS.test(hs)) throw httpError(400, 'HS code: 6, 8 or 10 digits');
    const origin = text(b.origin).toUpperCase();
    if (!/^[A-Z]{2}$/.test(origin)) throw httpError(400, 'Country of origin: 2 letters, for example CN');
    const net = whole(b.net_weight_g || b.weight_g, 'Net weight in grams', 100000);
    if (net > item.totalParcelWeight) throw httpError(400, 'Net weight is more than the parcel weight');
    const description = field(b.description, 'What is inside', 250);
    item.contentType = type;
    if (type === 'Other') item.contentDescription = description.slice(0, 50);
    item.contents = [{ itemDescription: description, itemQuantity: whole(b.qty || 1, 'Quantity', 999), itemNetWeight: net, itemValue: Math.round(value * 100) / 100, itemHSTariffNumber: hs, itemCountryOfOrigin: origin }];
  }
  return item;
}

const history = () => db.settings.get(SID)?.work_orders || [];
function remember(entry) {
  const work_orders = [entry, ...history().filter((x) => x.key !== entry.key)].slice(0, KEEP);
  if (db.settings.get(SID)) db.settings.update(SID, { work_orders }); else db.settings.insert({ id: SID, work_orders });
}
const view = () => ({ connected: mp.enabled(), content_types: CONTENT_TYPES, work_orders: history().map(({ key, ...x }) => x) });

const sending = new Set();
/** Create the work order once. The same parcel again needs `again: true`, also after a lost answer. */
async function create(b = {}, { key: ownKey } = {}) {
  if (!mp.enabled()) throw httpError(503, 'MaltaPost is not connected: add MALTAPOST_API_KEY');
  const item = parcel(b);
  // A Kinan Ship parcel has its own key, so two equal parcels of one booking are both sent
  const key = ownKey || crypto.createHash('sha256').update(JSON.stringify(item)).digest('hex').slice(0, 24);
  if (sending.has(key)) throw httpError(409, 'This parcel is being sent to MaltaPost');
  const before = history().find((x) => x.key === key);
  if (before && b.again !== true) {
    throw httpError(409, before.number ? `This parcel already has work order ${before.number}` : 'The last try got no answer. Check the eSellers website first: the work order may be there');
  }
  const entry = { key, at: Date.now(), country: text(b.country).toUpperCase(), weight_g: item.totalParcelWeight, service: item.postageServiceCode, number: null };
  sending.add(key);
  try {
    const answer = await mp.createWorkOrder(item);
    const number = text(typeof answer === 'string' || typeof answer === 'number' ? answer : answer?.Value);
    if (!number) throw new mp.MaltaPostError('MaltaPost sent no work order number', 502, true);
    remember({ ...entry, number });
    return { number };
  } catch (e) {
    if (e.unknown) { remember(entry); throw httpError(502, `${e.message}. Check the eSellers website before you try again: the work order may be there`); }
    throw e;
  } finally { sending.delete(key); }
}

/** What an order already says about its parcel, for the form. Staff check it, and add weight, service and customs codes. */
function fromOrder(o) {
  const a = o.shipping_address || {}; const words = text(a.name).split(' ');
  return {
    first_name: words.length > 1 ? words.slice(0, -1).join(' ') : words[0], last_name: words.length > 1 ? words[words.length - 1] : '',
    country: text(a.country_code).toUpperCase(), postcode: text(a.postal_code), town: text(a.city), address1: text(a.line1), address2: text(a.line2),
    phone: text(a.phone).replace(/[^\d+]/g, ''), email: text(a.email), description: (o.lines || []).map((l) => l.title).join(', ').slice(0, 250),
    qty: (o.lines || []).reduce((n, l) => n + (Number(l.qty) || 0), 0) || 1, value_eur: String(o.currency).toLowerCase() === 'eur' ? o.subtotal || '' : ''
  };
}

module.exports = { CONTENT_TYPES, NOT_BY_ESELLERS, NO_POSTCODE, HS, view, rates, lockers, create, parcel, fromOrder };
