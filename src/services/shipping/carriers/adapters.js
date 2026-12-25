// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Carrier adapters behind one interface:
     { code, configured(), missing(), submitAsn(asn), createDdpOrder(order) } → { reference, raw }
   Errors are CarrierError with `retryable` (network, timeout, HTTP 429/5xx, not configured) so the gateway can fall back
   from SFC to 4PX; a carrier's own rejection (validation, duplicate reference…) is not retryable.

   LIVE field names, paths and signing below are marked VERIFY: the carriers' API documentation could not be read from
   the build environment. Confirm each against the SFC (customer Y7422) and 4PX developer docs, in their sandbox, before
   CARRIER_MOCK_MODE=false is set anywhere. Paths and methods can be corrected with env variables without a code change.

   MOCK adapter (CARRIER_MOCK_MODE, default on): deterministic references, no network, every call kept in `mock.calls`.
   CARRIER_MOCK_FAIL=SFC (or 4PX, comma-separated) simulates an outage of that carrier, to exercise the fallback. */
'use strict';
const crypto = require('crypto');

class CarrierError extends Error {
  constructor(message, { carrier, retryable = false, status = 502, code = 'CARRIER_ERROR', httpStatus = null } = {}) {
    super(message); this.carrier = carrier; this.retryable = retryable; this.status = status; this.code = code; this.httpStatus = httpStatus;
  }
}

const env = (k, d = '') => (process.env[k] === undefined || process.env[k] === '' ? d : process.env[k]);
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

/** POST JSON with a timeout; classifies failures for the fallback. Never logs credentials or bodies. */
async function postJson(carrier, url, { headers = {}, body, timeoutMs = 30000 }) {
  let r;
  try {
    r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(timeoutMs), headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers }, body });
  } catch (e) {
    throw new CarrierError(`${carrier}: network error (${e.name === 'TimeoutError' ? 'timeout' : e.message})`, { carrier, retryable: true, code: 'CARRIER_UNREACHABLE' });
  }
  const text = await r.text();
  let j = {}; try { j = text ? JSON.parse(text) : {}; } catch { j = { raw: text.slice(0, 300) }; }
  if (r.status === 429 || r.status >= 500) throw new CarrierError(`${carrier}: HTTP ${r.status}`, { carrier, retryable: true, code: 'CARRIER_UNAVAILABLE', httpStatus: r.status });
  if (!r.ok) throw new CarrierError(`${carrier}: rejected (HTTP ${r.status}) ${String(j.message || j.msg || j.errorMessage || '').slice(0, 200)}`.trim(), { carrier, code: 'CARRIER_REJECTED', status: 422, httpStatus: r.status });
  return j;
}

/** First non-empty value of the candidate fields, read from the response root and its `data`. VERIFY the real field. */
function pick(j, fields) {
  for (const src of [j && j.data, j]) for (const f of fields) if (src && src[f] !== undefined && src[f] !== null && String(src[f]).trim()) return String(src[f]).trim();
  return null;
}
function businessFailure(j) {
  if (!j) return false;
  return j.success === false || String(j.result) === '0' || /^(fail|failure|error)$/i.test(String(j.ask || j.status || ''));
}

// ---------------------------------------------------------------------------------------------------------------
// SFC — SendFromChina, customer code Y7422 (primary)
// ---------------------------------------------------------------------------------------------------------------
const SFC_KEYS = ['SFC_CUSTOMER_CODE', 'SFC_APP_KEY', 'SFC_API_TOKEN', 'SFC_API_BASE_URL'];
const sfc = {
  code: 'SFC',
  missing: () => SFC_KEYS.filter((k) => !env(k)),
  configured: () => sfc.missing().length === 0,
  customerCode: () => env('SFC_CUSTOMER_CODE', 'Y7422'),
  async call(path, payload) {
    if (!sfc.configured()) throw new CarrierError(`SFC is not configured (missing ${sfc.missing().join(', ')})`, { carrier: 'SFC', retryable: true, code: 'CARRIER_NOT_CONFIGURED', status: 503 });
    // VERIFY: SFC authenticates with appKey + token + user (customer) code; the docs say URL-encode them over HTTP.
    const headers = { appKey: encodeURIComponent(env('SFC_APP_KEY')), token: encodeURIComponent(env('SFC_API_TOKEN')), userId: encodeURIComponent(env('SFC_CUSTOMER_CODE')) };
    const j = await postJson('SFC', `${env('SFC_API_BASE_URL').replace(/\/$/, '')}${path}`, { headers, body: JSON.stringify(payload) });
    // SFC also reports its own errors with HTTP 200 and { code: 500, msg }: a refusal, not an accepted request.
    if (businessFailure(j) || /^[45]\d\d$/.test(String(j?.code ?? ''))) throw new CarrierError(`SFC: ${String(j.message || j.msg || j.Error?.message || 'request refused').slice(0, 200)}`, { carrier: 'SFC', code: 'CARRIER_REJECTED', status: 422 });
    return j;
  },
  async submitAsn(asn) {
    // VERIFY path and field names against the SFC ASN (inbound) API.
    const j = await sfc.call(env('SFC_ASN_PATH', '/asn/create'), {
      customerCode: asn.customer_code, warehouseCode: asn.warehouse_code, referenceNo: asn.reference,
      trackingNumber: asn.cn_tracking_no, receiverMark: asn.receiver_tag, sourcePlatform: asn.supplier_platform,
      items: asn.items.map((i) => ({ name: i.description, quantity: i.qty }))
    });
    const reference = pick(j, ['asnCode', 'asn_code', 'receivingCode', 'referenceNo', 'id']);
    if (!reference) throw new CarrierError('SFC: ASN accepted without a reference (VERIFY response field)', { carrier: 'SFC', code: 'CARRIER_BAD_RESPONSE' });
    return { reference, raw: j };
  },
  async createDdpOrder(o) {
    // VERIFY path and field names against the SFC consolidation / DDP order API.
    const j = await sfc.call(env('SFC_ORDER_PATH', '/consolidation/order/create'), {
      customerCode: o.customer_code, referenceNo: o.reference, shippingMethod: o.service_code, incoterm: 'DDP',
      inboundTrackingNumbers: o.inbound_tracking_numbers,
      valueAddedServices: { removeSupplierPackaging: o.vas.removeSupplierPackaging, removeSupplierInvoices: o.vas.removeSupplierInvoices, packagingSku: o.vas.packagingSku, inserts: o.vas.inserts },
      recipient: { name: o.recipient.name, phone: o.recipient.phone, email: o.recipient.email || undefined, country: o.recipient.country_code, state: o.recipient.state || undefined,
        city: o.recipient.city, postcode: o.recipient.postal_code, address1: o.recipient.line1, address2: o.recipient.line2 || undefined },
      customs: { eori: o.customs.uk_eori_number || undefined, ioss: o.customs.eu_ioss_number || undefined, currency: o.customs.currency,
        declaredValue: o.customs.total_value, items: o.customs.lines.map((l) => ({ description: l.description, hsCode: l.hs_code, quantity: l.qty, unitValue: l.unit_value, originCountry: l.origin_country })) }
    });
    const reference = pick(j, ['orderCode', 'order_code', 'orderNo', 'order_no', 'id']);
    if (!reference) throw new CarrierError('SFC: order accepted without a reference (VERIFY response field)', { carrier: 'SFC', code: 'CARRIER_BAD_RESPONSE' });
    return { reference, raw: j };
  }
};

// ---------------------------------------------------------------------------------------------------------------
// 4PX (secondary)
// ---------------------------------------------------------------------------------------------------------------
const FOURPX_KEYS = ['FOURPX_APP_KEY', 'FOURPX_APP_SECRET'];
const fourpx = {
  code: '4PX',
  missing: () => FOURPX_KEYS.filter((k) => !env(k)),
  configured: () => fourpx.missing().length === 0,
  /** VERIFY: 4PX open-platform signature (MD5 over the public parameters, the JSON body and the secret). */
  sign({ method, timestamp, body, v = '1.0', format = 'json' }) {
    return crypto.createHash('md5').update(`app_key${env('FOURPX_APP_KEY')}format${format}method${method}timestamp${timestamp}v${v}${body}${env('FOURPX_APP_SECRET')}`).digest('hex');
  },
  async call(method, payload) {
    if (!fourpx.configured()) throw new CarrierError(`4PX is not configured (missing ${fourpx.missing().join(', ')})`, { carrier: '4PX', retryable: true, code: 'CARRIER_NOT_CONFIGURED', status: 503 });
    const body = JSON.stringify(payload); const timestamp = String(Date.now());
    const url = new URL(env('FOURPX_API_BASE_URL', 'https://open.4px.com/router/api/service'));
    for (const [k, v] of Object.entries({ method, app_key: env('FOURPX_APP_KEY'), v: '1.0', timestamp, format: 'json', sign: fourpx.sign({ method, timestamp, body }) })) url.searchParams.set(k, v);
    const j = await postJson('4PX', url, { body });
    if (businessFailure(j)) throw new CarrierError(`4PX: ${String(j.msg || j.message || (j.errors && JSON.stringify(j.errors)) || 'request refused').slice(0, 200)}`, { carrier: '4PX', code: 'CARRIER_REJECTED', status: 422 });
    return j;
  },
  async submitAsn(asn) {
    const j = await fourpx.call(env('FOURPX_ASN_METHOD', 'fu.wms.inbound.create'), { // VERIFY method and fields
      ref_no: asn.reference, logistics_no: asn.cn_tracking_no, remark: asn.receiver_tag, warehouse_code: asn.warehouse_code,
      sku_list: asn.items.map((i) => ({ sku_name: i.description, plan_qty: i.qty }))
    });
    const reference = pick(j, ['consignment_no', 'inbound_no', 'ref_no']);
    if (!reference) throw new CarrierError('4PX: ASN accepted without a reference (VERIFY response field)', { carrier: '4PX', code: 'CARRIER_BAD_RESPONSE' });
    return { reference, raw: j };
  },
  async createDdpOrder(o) {
    const j = await fourpx.call(env('FOURPX_ORDER_METHOD', 'ds.xms.order.create'), { // VERIFY method and fields
      ref_no: o.reference, logistics_service_info: { logistics_product_code: o.service_code }, duty_type: 'P', // P = DDP (VERIFY)
      inbound_logistics_no: o.inbound_tracking_numbers,
      value_added_services: { remove_original_packaging: o.vas.removeSupplierPackaging, remove_invoices: o.vas.removeSupplierInvoices, packaging_sku: o.vas.packagingSku, inserts: o.vas.inserts },
      recipient_info: { first_name: o.recipient.name, phone: o.recipient.phone, email: o.recipient.email || undefined, country: o.recipient.country_code, state: o.recipient.state || undefined,
        city: o.recipient.city, post_code: o.recipient.postal_code, street: [o.recipient.line1, o.recipient.line2].filter(Boolean).join(', ') },
      customs_info: { eori_no: o.customs.uk_eori_number || undefined, ioss_no: o.customs.eu_ioss_number || undefined, currency: o.customs.currency,
        declare_product_info: o.customs.lines.map((l) => ({ declare_product_name_en: l.description, hscode_import: l.hs_code, declare_product_code_qty: l.qty, declare_unit_price_import: l.unit_value, origin_country: l.origin_country })) }
    });
    const reference = pick(j, ['4px_tracking_no', 'ds_consignment_no', 'consignment_no', 'ref_no']);
    if (!reference) throw new CarrierError('4PX: order accepted without a reference (VERIFY response field)', { carrier: '4PX', code: 'CARRIER_BAD_RESPONSE' });
    return { reference, raw: j };
  }
};

// ---------------------------------------------------------------------------------------------------------------
// Mock (sandbox): no network
// ---------------------------------------------------------------------------------------------------------------
const mock = {
  calls: [],
  failing: new Set(),
  /** Tests: make the next calls to `carrier` fail (retryable outage by default). */
  failNext(carrier, { retryable = true, times = 1 } = {}) { for (let i = 0; i < times; i += 1) mock.failing.add(`${carrier}:${i}:${retryable}`); },
  reset() { mock.calls.length = 0; mock.failing.clear(); },
  adapter(code) {
    const fail = () => {
      const outage = String(env('CARRIER_MOCK_FAIL')).toUpperCase().split(',').map((s) => s.trim()).includes(code);
      const queued = [...mock.failing].find((k) => k.startsWith(`${code}:`));
      if (queued) mock.failing.delete(queued);
      if (outage || queued) {
        const retryable = outage || queued.endsWith(':true');
        throw new CarrierError(`${code} (mock): ${retryable ? 'simulated outage' : 'simulated rejection'}`, { carrier: code, retryable, code: retryable ? 'CARRIER_UNAVAILABLE' : 'CARRIER_REJECTED', status: retryable ? 502 : 422 });
      }
    };
    const ref = (kind, key) => `MOCK-${code}-${kind}-${sha(`${code}:${kind}:${key}`).slice(0, 12).toUpperCase()}`;
    return {
      code, mock: true, missing: () => [], configured: () => true,
      async submitAsn(asn) { fail(); mock.calls.push({ carrier: code, kind: 'ASN', payload: asn }); return { reference: ref('ASN', asn.cn_tracking_no), raw: { mock: true } }; },
      async createDdpOrder(o) { fail(); mock.calls.push({ carrier: code, kind: 'DDP_ORDER', payload: o }); return { reference: ref('ORD', o.reference), raw: { mock: true } }; }
    };
  }
};

/** CARRIER_MOCK_MODE: on unless explicitly 'false' / '0' (a missing setting never sends live orders). */
const mockMode = () => !['false', '0', 'off', 'no'].includes(String(process.env.CARRIER_MOCK_MODE ?? 'true').trim().toLowerCase());
const mode = () => (mockMode() ? 'MOCK' : 'LIVE');
const LIVE = { SFC: sfc, '4PX': fourpx };
function adapterFor(code) {
  if (!LIVE[code]) throw new CarrierError(`unknown carrier ${code}`, { carrier: code, code: 'CARRIER_UNKNOWN', status: 400 });
  return mockMode() ? mock.adapter(code) : LIVE[code];
}

module.exports = { CarrierError, adapterFor, mode, mockMode, mock, sfc, fourpx, postJson };
