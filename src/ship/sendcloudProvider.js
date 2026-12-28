// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Kinan Ship ← Sendcloud (API v3, https://sendcloud.dev): one account, many European carriers.
 * Prices were checked against real answers of the owner's account (GB → DE, GB → MT, DE → MT). Labels were never made with it.
 *
 *   SENDCLOUD_PUBLIC_KEY, SENDCLOUD_SECRET_KEY   the API integration in the Sendcloud panel
 *   SENDCLOUD_LABELS=1                           also create labels (Admin only). Every label is invoiced when it is created
 *
 * Origins: only the countries whose Sendcloud rates need no carrier contract of our own (ORIGINS). Malta and China are not among them.
 * Terms: DAP / DDU come from `functionalities.incoterm` of the exact option. DDP stays unconfirmed: Sendcloud sells it only with a
 * direct carrier contract. Collection is ordered apart from the label, so it is never confirmed here.
 * VERIFY: whether VAT is added on the invoice (the answer has no VAT line), and whether a shipment may be sent for a Kinan Ship customer.
 */
const crypto = require('crypto');
const { missingOf } = require('./live');
const { offerEurMinor, customsExpected } = require('./ddp');
const terms = require('./terms');

const BASE = 'https://panel.sendcloud.sc/api/v3';
const KEYS = ['SENDCLOUD_PUBLIC_KEY', 'SENDCLOUD_SECRET_KEY'];
const missing = missingOf(KEYS);
const labelsOn = () => !missing().length && process.env.SENDCLOUD_LABELS === '1';
const ORIGINS = new Set(['AT', 'BE', 'DE', 'ES', 'FR', 'GB', 'IT', 'NL']);
const covers = (shipment) => ORIGINS.has(shipment.from.country);
/** Destinations where Sendcloud needs a state or province, which a Kinan Ship booking does not ask for. */
const NEEDS_STATE = new Set(['US', 'CA', 'AU', 'IT', 'VN']);
/** Sendcloud gives no delivery time for FedEx: its usual range is shown and marked as an estimate, as for EasyPost. */
const TYPICAL_DAYS = { fedex: require('./easypostProvider').TYPICAL_DAYS.FedEx };
const REASON = { 'Sales of Goods': 'commercial_goods', Gift: 'gift', 'Commercial Sample': 'commercial_sample', Documents: 'documents', 'Returned Goods': 'returned_goods' }; // 'Other' has no Sendcloud reason: never declared as something else

/** One request. Errors carry the HTTP status and Sendcloud's own reason, never the request. `accept` are extra good statuses. */
async function call(method, path, { body, signal, accept = [], pdf = false } = {}) {
  let r;
  try {
    r = await fetch(`${BASE}${path}`, { method, signal, body: body ? JSON.stringify(body) : undefined, headers: {
      Authorization: 'Basic ' + Buffer.from(KEYS.map((k) => String(process.env[k] || '').trim()).join(':')).toString('base64'),
      Accept: pdf ? 'application/pdf' : 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) } });
    if (pdf && r.ok) {
      const file = Buffer.from(await r.arrayBuffer());
      if (file.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('not a PDF');
      return file.toString('base64');
    }
    const text = await r.text(); let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = {}; }
    if (r.ok || accept.includes(r.status)) return j;
    const e = [].concat(j.errors || [])[0] || {};
    const why = [e.detail || e.title || e.code, e.source?.pointer].filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0, 200);
    throw Object.assign(new Error(`Sendcloud: HTTP ${r.status}${why ? ` — ${why}` : ''}`), { http: r.status });
  } catch (e) {
    if (e.http || e.message === 'not a PDF') throw e.http ? e : new Error('Sendcloud: the document is not a PDF');
    throw new Error(`Sendcloud: ${['AbortError', 'TimeoutError'].includes(e.name) ? 'timeout' : 'unreachable'}`);
  }
}

// ---- prices ----
const kg = (v) => ({ value: String(v), unit: 'kg' });
const parcelOf = (p) => ({ weight: kg(p.weight_kg), dimensions: { length: String(p.length_cm), width: String(p.width_cm), height: String(p.height_cm), unit: 'cm' } });
const place = (p) => ({ country_code: p.country, city: p.city, ...(p.postal_code ? { postal_code: p.postal_code } : {}) });
/** Our id for an option: readable, safe in a URL, and different for each option and contract. */
function codeOf(o) {
  const raw = String(o.code || '');
  return `${raw.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}-${crypto.createHash('sha256').update(`${raw}|${o.contract?.id ?? ''}`).digest('hex').slice(0, 8)}`;
}
const termsOf = (f) => (['dap', 'ddu'].includes(f.incoterm) ? terms.stated(f.incoterm, 'Sendcloud', 'functionalities.incoterm') : terms.NONE);
/** Outbound parcels to the receiver's door only: no letters, no pick-up points, no return products. */
function usable(o, count) {
  const f = o.functionalities || {};
  return Boolean(o.code) && !/^sendcloud:/.test(o.code) && f.last_mile === 'home_delivery' && [undefined, null, 'parcel', 'long'].includes(f.form_factor) && f.returns !== true && !f.age_check && !/age_check/.test(o.code)
    && !o.requirements?.is_service_point_required && (count === 1 || f.multicollo === true) && ['pickup', 'dropoff', 'pickup_dropoff'].includes(f.first_mile);
}
function offerOf(o) {
  const quotes = [].concat(o.quotes || []); if (quotes.length !== 1) return null; // more than one price for one question: not guessed
  const [q] = quotes; const total = q.price?.converted_price || q.price?.total || {}; /* what the account pays, with the exchange fee */ const hours = Number(q.lead_time); const f = o.functionalities;
  const range = hours > 0 ? [Math.ceil(hours / 24), Math.ceil(hours / 24)] : TYPICAL_DAYS[o.carrier?.code];
  if (!range) return null;
  const t = termsOf(f);
  return { code: codeOf(o), carrier: String(o.carrier?.name || o.carrier?.code || 'Sendcloud').slice(0, 60), service: `${String(o.name || o.product?.name || o.code).slice(0, 80)}${f.first_mile === 'dropoff' ? ' (drop-off point)' : ''}`,
    cost_minor: offerEurMinor(total.value, total.currency), currency: 'EUR', days_min: range[0], days_max: range[1], days_typical: !(hours > 0), pickup: true, pickup_confirmed: false, terms: t, ddp: false, tracked: f.tracked === true };
}
async function options(shipment, signal) {
  const j = await call('POST', '/shipping-options', { signal, body: { from_address: place(shipment.from), to_address: place(shipment.to), parcels: shipment.parcels.map(parcelOf), calculate_quotes: true } });
  return [].concat(j.data || []).filter((o) => usable(o, shipment.parcels.length)).map((o) => ({ option: o, offer: offerOf(o) })).filter((x) => x.offer?.cost_minor > 0);
}
async function quote(shipment, { signal } = {}) {
  if (!covers(shipment)) return [];
  const customs = customsExpected(shipment.from.country, shipment.to.country);
  return (await options(shipment, signal)).map((x) => ({ ...x.offer, ...(customs ? { customs_form: true } : {}) }));
}
/** The quoted service as Sendcloud sells it now: { option, offer }, or null when it is gone. */
const current = async (b, { signal = AbortSignal.timeout(30000) } = {}) => (await options(b.shipment, signal)).find((x) => `sendcloud:${x.offer.code}` === b.option.id) || null;

// ---- labels (Admin → Kinan Ship, only with SENDCLOUD_LABELS=1) ----
/** What still has to be known before a label can be made; null when nothing is missing. */
function blocker(b, hs) {
  if (NEEDS_STATE.has(b.shipment.to.country)) return 'Sendcloud needs the state or province for this country. Book it on the Sendcloud website and enter the tracking number';
  if (!customsExpected(b.shipment.from.country, b.shipment.to.country)) return null;
  if (!b.customs) return 'The customs details are missing. Book it on the Sendcloud website and enter the tracking number';
  if (!REASON[b.customs.content_type]) return 'Sendcloud has no customs reason for this kind of sending. Book it on the Sendcloud website and enter the tracking number';
  return /^(\d{6}|\d{8}|\d{10})$/.test(hs) ? null : 'HS code: 6, 8 or 10 digits';
}
const party = (p) => ({ name: p.name, ...(p.company ? { company_name: p.company } : {}), address_line_1: p.line1, ...(p.line2 ? { address_line_2: p.line2 } : {}), postal_code: p.postal_code || '', city: p.city, country_code: p.country,
  ...(p.phone ? { phone_number: p.phone.replace(/[^\d+]/g, '') } : {}), ...(p.email ? { email: p.email } : {}) });

/** `external_reference_id` is the booking's own number: asking again returns the same shipment instead of a second label. */
function shipmentBody(b, option, hs) {
  const s = b.shipment; const n = s.parcels.length; const customs = customsExpected(s.from.country, s.to.country);
  const cents = Math.round((s.goods?.value || 0) * 100); const share = (i) => Math.max(1, Math.floor(cents / n) + (i < cents % n ? 1 : 0)); // together exactly the declared value
  return {
    from_address: party(b.sender), to_address: party(b.receiver), external_reference_id: b.ref, order_number: b.ref,
    ship_with: { type: 'shipping_option_code', properties: { shipping_option_code: option.code, ...(option.contract?.id ? { contract_id: option.contract.id } : {}) } },
    label_details: { mime_type: 'application/pdf', dpi: 72 },
    parcels: s.parcels.map((p, i) => ({ ...parcelOf(p), ...(customs ? { parcel_items: [{ description: String(s.goods.description).slice(0, 100), quantity: 1, weight: kg(p.weight_kg), price: { value: (share(i) / 100).toFixed(2), currency: 'EUR' }, hs_code: hs, origin_country: b.customs.origin }] } : {}) })),
    ...(customs ? { customs_information: { invoice_number: b.ref, export_reason: REASON[b.customs.content_type], ...(b.customs.content_type === 'Gift' ? { export_type: 'private' } : {}) } } : {})
  };
}

/** Makes the label: { id, numbers, labels: [base64 PDF], customs, missing_labels }. An error with `refused` means that no label exists. */
async function createShipment(b, option, hs, { signal = AbortSignal.timeout(60000) } = {}) {
  let j;
  try { j = await call('POST', '/shipments/announce', { signal, body: shipmentBody(b, option, hs), accept: [409] }); } catch (e) { throw Object.assign(e, { refused: [400, 401, 403, 404, 422].includes(e.http) }); }
  const s = j.data || j; const parcels = [].concat(s.parcels || []);
  const fail = [].concat(s.errors || [])[0];
  if (fail || parcels.some((p) => p.status?.code === 'ANNOUNCEMENT_FAILED')) throw new Error(`Sendcloud: the carrier did not accept the parcel${fail?.detail ? ` — ${String(fail.detail).replace(/\s+/g, ' ').slice(0, 160)}` : ''}`);
  const numbers = parcels.map((p) => String(p.tracking_number || '').trim().toUpperCase());
  if (parcels.length !== b.shipment.parcels.length || numbers.some((x) => !x)) throw new Error('Sendcloud: booked without a tracking number');
  // The label exists from here on: a document that cannot be read must not look like a failed booking
  const read = (p, type) => call('GET', `/parcels/${Number(p.id)}/documents/${type}`, { signal: AbortSignal.timeout(20000), pdf: true });
  const doc = (p, type) => read(p, type).catch(() => read(p, type)).catch(() => null);
  const labels = await Promise.all(parcels.map((p) => doc(p, 'label')));
  const customs = customsExpected(b.shipment.from.country, b.shipment.to.country) ? await doc(parcels[0], 'customs-declaration') : null;
  return { id: String(s.id || ''), numbers, labels: labels.filter(Boolean), missing_labels: labels.filter((x) => !x).length, customs };
}

const services = () => [];
module.exports = { id: 'sendcloud', name: 'Sendcloud', configured: () => !missing().length, missing, services, covers, quote, current, labelsOn, blocker, shipmentBody, createShipment, codeOf, ORIGINS };
