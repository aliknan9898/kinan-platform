// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* EasyPost multi-carrier API: one account gives rates (and optionally labels) from every carrier enabled in it —
   USPS, UPS, FedEx, DHL Express / eCommerce, DPD, Canada Post, Purolator, Australia Post, Parcelforce and 100+ more.

     EASYPOST_API_KEY    required. A test key (EZTK…) returns sandbox rates and free test labels.
     EASYPOST_LABELS=1   also allow buying labels (a production key charges the EasyPost account for each one).

   API: POST /v2/shipments (rates come back with the shipment), POST /v2/shipments/:id/buy { rate: { id } }.
   Basic auth with the key as user name. Never logs the key, addresses or bodies. VERIFY the customs block with the
   first international test label on the owner's account before EASYPOST_LABELS=1 is set with a production key. */
'use strict';
const { config } = require('../../config');
const { httpError } = require('../../auth');

const BASE = () => (process.env.EASYPOST_API_URL || 'https://api.easypost.com/v2').replace(/\/$/, '');
const key = () => String(process.env.EASYPOST_API_KEY || '').trim();
const on = () => Boolean(key());
const labelsOn = () => on() && process.env.EASYPOST_LABELS === '1';
const money = (n) => Math.round(Number(n) * 100) / 100;
const CODE_RE = /^(shp_[A-Za-z0-9]{6,64})\|(rate_[A-Za-z0-9]{6,64})$/;

async function call(path, body) {
  let r;
  try {
    r = await fetch(`${BASE()}${path}`, {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Basic ' + Buffer.from(`${key()}:`).toString('base64'), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body)
    });
  } catch (e) { throw httpError(502, `EasyPost: network error (${e.name === 'TimeoutError' ? 'timeout' : 'unreachable'})`); }
  const text = await r.text();
  let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = {}; }
  if (!r.ok) throw Object.assign(httpError(502, `EasyPost: ${String(j.error?.message || `HTTP ${r.status}`).slice(0, 200)}`), { refused: r.status >= 400 && r.status < 500 && ![408, 409].includes(r.status) }); // refused: nothing was bought
  return j;
}

const addr = (a, fallbackName) => ({
  name: a.name || fallbackName, company: a.company || undefined, street1: a.line1, street2: a.line2 || undefined,
  city: a.city, state: a.state || undefined, zip: a.postal_code || a.zip || '', country: a.country_code, phone: a.phone || undefined
});
function fromAddress() {
  const w = config.warehouse || {};
  return { name: w.name || 'Kinan Warehouse', company: config.operator?.tradingName || 'Kinan', street1: w.detail_address || w.city, city: w.city, state: w.state || undefined, zip: w.zip || '', country: 'CN', phone: w.mobile || undefined };
}

/** Parcel in EasyPost units: inches and ounces. p = couriers.parcel() (kg, cm). */
const parcelOf = (p) => ({ length: money(p.l / 2.54), width: money(p.w / 2.54), height: money(p.h / 2.54), weight: money(p.kg * 35.274) });

function customsOf(order, p) {
  const lines = (order.lines || []).slice(0, 50);
  if (!lines.length) return undefined;
  const each = money((p.kg * 35.274) / lines.length);
  return {
    contents_type: 'merchandise', customs_certify: true, customs_signer: (config.warehouse && config.warehouse.name) || 'Kinan',
    non_delivery_option: 'return', restriction_type: 'none', eel_pfc: 'NOEEI 30.37(a)',
    customs_items: lines.map((l) => ({
      description: String(l.customs_description || l.title || 'Goods').replace(/[^\x20-\x7E]/g, '').trim().slice(0, 45) || 'Goods',
      quantity: Number(l.qty) || 1, value: money((Number(l.price) || 0) * (Number(l.qty) || 1)), weight: Math.max(0.1, each),
      hs_tariff_number: l.hs_code ? String(l.hs_code).replace(/\D/g, '').slice(0, 10) : undefined, origin_country: 'CN', currency: String(order.currency || 'USD').toUpperCase()
    }))
  };
}

/** Rates from every carrier in the EasyPost account. Rate `code` carries the shipment and rate ids for label(). */
async function rates(order, p) {
  const a = order.shipping_address;
  const shp = await call('/shipments', { shipment: { to_address: addr(a, 'Customer'), from_address: fromAddress(), parcel: parcelOf(p), customs_info: customsOf(order, p), options: { incoterm: 'DDP' }, reference: String(order.id).slice(-12).toUpperCase() } });
  return (shp.rates || []).map((x) => ({
    carrier: 'easypost', carrier_label: x.carrier, ep_carrier: x.carrier, service: x.service, code: `${shp.id}|${x.id}`,
    price: money(x.rate), currency: x.currency || '', eta: x.delivery_days ? `${x.delivery_days} day(s)` : null, via: 'EasyPost'
  })).filter((x) => x.price > 0 && CODE_RE.test(x.code));
}

/** Buy the label for a rate returned by rates(). Only with EASYPOST_LABELS=1. */
async function label(order, code) {
  if (!labelsOn()) throw httpError(403, 'EasyPost labels are switched off (EASYPOST_LABELS=1 enables them)');
  const m = CODE_RE.exec(String(code || ''));
  if (!m) throw httpError(400, 'Pick an EasyPost rate first');
  const out = await call(`/shipments/${m[1]}/buy`, { rate: { id: m[2] } });
  const sel = out.selected_rate || {};
  return {
    carrier: sel.carrier || 'EasyPost', tracking: out.tracking_code || null, cost: money(sel.rate || 0) || null,
    label: out.postage_label?.label_url ? { type: 'url', url: out.postage_label.label_url } : null
  };
}

module.exports = { on, labelsOn, rates, label, parcelOf, customsOf, CODE_RE };
