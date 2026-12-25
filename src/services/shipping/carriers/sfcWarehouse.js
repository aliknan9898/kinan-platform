// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * SFC warehouse (fulfillment) SOAP API: products, inbound notices (ASN), inspection results, add-on services such as
 * repacking, and outbound orders. Kinan's own data is turned into these requests in sfcProducts.js.
 * An additional warehouse next to NextSmartShip. Its credentials are separate from the SFC shipping API (sfcRates.js).
 *
 * Contract: SFC Warehouse Fulfillment Service API, 2025-10-29, and its WSDL (document/literal, unqualified children in
 * schema order). Not verified against the live service yet. Orders use it through services/shipping/sfcFulfil.js.
 *
 * SFC_WMS_URL has no default on purpose: the WSDL publishes a plain http:// address, which would send the credentials
 * unencrypted. Only an https:// address confirmed by SFC is accepted. Calls that change something at SFC also need
 * SFC_WMS_WRITES=true.
 */
const { parseXml, kid, kidsOf, xmlEsc } = require('../../../ebay/client');

const NS = 'http://www.chinafulfill.com/CffSvc/';
const REQUIRED = ['SFC_WMS_URL', 'SFC_WMS_CUSTOMER_ID', 'SFC_WMS_APP_TOKEN', 'SFC_WMS_APP_KEY'];
const READS = new Set(['getWarehouse', 'listSpecialProject', 'getAsnInfo', 'getSpecialProjectByCode', 'getStockBySKU', 'getOrderByCode']);
const WRITES = new Set(['createProduct', 'createASN', 'createSpecialProject', 'createOrder', 'stopOrder']);
const REQUEST_ELEMENT = { createProduct: 'createProductRequest' }; // the only one the WSDL names differently
const ORDER_STATUS = ['deleted', 'draft', 'pending_submit', 'processing', 'abnormal', 'packed', 'shipped'];
const ORDER_REVIEW = [null, 'insufficient_stock', 'insufficient_funds', 'intercepted'];
const ASN_STATUS = ['deleted', 'pending_review', 'awaiting_arrival', 'arrived', 'processing', 'completed', 'on_shelf', 'partial_arrival'];
const QC_STATUS = ['draft', 'normal', 'pending', 'processed', 'completed'];
const SERVICE_STATUS = ['deleted', 'pending_submit', 'pending_review', 'approved', 'processing', 'completed'];

const fail = (code, message, extra = {}) => Object.assign(new Error(`SFC warehouse: ${message}`), { code, ...extra });
const secure = (url) => { try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } };

/** Names (never values) of the settings that are missing or unusable. */
const missingSettings = (env = process.env) => REQUIRED.filter((k) => !String(env[k] || '').trim() || (k === 'SFC_WMS_URL' && !secure(env[k])));

/** [name, value] pairs → XML in the given order. Nested arrays are elements; undefined, null and '' are left out. */
function toXml(pairs) {
  return pairs.filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([name, v]) => `<${name}>${Array.isArray(v) ? toXml(v) : xmlEsc(v)}</${name}>`).join('');
}
const text = (el, name) => { const v = kid(el, name)?.text; return v ? v : null; };
const int = (el, name) => { const v = text(el, name); return v !== null && /^\d+$/.test(v) ? Number(v) : null; };
const named = (list, n) => (n === null ? null : list[n] === undefined ? `unknown_${n}` : list[n]);

/** One call. Returns the response element once SFC answered Success. Errors never contain credentials or bodies. */
async function call(operation, pairs, { env = process.env, send = fetch, timeoutMs = 20000 } = {}) {
  const write = WRITES.has(operation);
  if (!write && !READS.has(operation)) throw fail('SFC_WMS_UNSUPPORTED', `${operation} is not supported`);
  const missing = missingSettings(env);
  if (missing.length) throw fail('SFC_WMS_NOT_CONFIGURED', `set ${missing.join(', ')}${missing.includes('SFC_WMS_URL') ? ' (the address must be https://)' : ''}`, { missing });
  if (write && env.SFC_WMS_WRITES !== 'true') throw fail('SFC_WMS_WRITES_OFF', `${operation} is switched off (SFC_WMS_WRITES)`);
  const header = [['customerId', env.SFC_WMS_CUSTOMER_ID], ['appToken', env.SFC_WMS_APP_TOKEN], ['appKey', env.SFC_WMS_APP_KEY], ['langId', 2]];
  const root = REQUEST_ELEMENT[operation] || operation;
  const body = `<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:c="${NS}"><soap:Body><c:${root}>${toXml([['HeaderRequest', header], ...pairs])}</c:${root}></soap:Body></soap:Envelope>`;
  // After a write was sent, any unclear answer may still have created something: look it up before trying again.
  const unclear = (code, message) => fail(code, `${operation} ${message}${write ? '; it may have been accepted, check at SFC before trying again' : ''}`, write ? { unconfirmed: true } : {});
  let r; let raw;
  try {
    r = await send(env.SFC_WMS_URL, { method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${NS}${operation}"` } });
    raw = await r.text();
  } catch (e) { throw unclear('SFC_WMS_UNREACHABLE', e?.name === 'TimeoutError' ? 'timed out' : 'could not be reached'); }
  const xml = parseXml(raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, t) => xmlEsc(t)));
  const out = kid(kid(kid(xml, 'Envelope'), 'Body'), `${operation}Response`);
  if (!r.ok || !out) throw unclear('SFC_WMS_BAD_RESPONSE', `was not answered correctly (HTTP ${r.status})`);
  if (!['Success', 'SuccessWithWarning'].includes(text(out, 'ask'))) {
    let why = text(out, 'message') || 'no reason given';
    for (const k of ['SFC_WMS_APP_TOKEN', 'SFC_WMS_APP_KEY']) why = why.split(env[k]).join('[hidden]');
    throw fail('SFC_WMS_REFUSED', `${operation} refused: ${why.slice(0, 200)}`);
  }
  return out;
}

const required = (v, name, max) => {
  const s = String(v ?? '').trim();
  if (!s || s.length > max) throw fail('SFC_WMS_BAD_INPUT', `${name} must have 1 to ${max} characters`);
  return s;
};
const optional = (v, name, max) => (v === undefined || v === null || v === '' ? undefined : required(v, name, max));
const count = (v, name) => { if (!Number.isSafeInteger(v) || v < 1) throw fail('SFC_WMS_BAD_INPUT', `${name} must be a whole number above 0`); return v; };
/** getWarehouse gives the IDs. No default: SFC's own document names two different ones. */
const warehouseOf = (id, env = process.env) => count(Number(id ?? env.SFC_WMS_WAREHOUSE_ID), 'warehouse ID (SFC_WMS_WAREHOUSE_ID)');
const rowsOf = (v, name) => { if (!Array.isArray(v) || !v.length) throw fail('SFC_WMS_BAD_INPUT', `${name}: at least one row`); return v; };

/** Warehouses the account can use: [{ id, name }]. */
async function warehouses(io) {
  return kidsOf(await call('getWarehouse', [], io), 'data').map((d) => ({ id: int(d, 'warehouseId'), name: text(d, 'warehouseName') })).filter((w) => w.id !== null);
}

/** Add-on services of a warehouse (inspection extras, repacking…) with the IDs requestServices() needs. */
async function services(warehouseId, io = {}) {
  const out = await call('listSpecialProject', [['warehouseId', warehouseOf(warehouseId, io.env)]], io);
  return kidsOf(out, 'data').map((d) => ({ id: int(d, 'pocId'), name: text(d, 'pocValue'), name_cn: text(d, 'pocValueCn'), requirements: text(d, 'pocDesc') })).filter((s) => s.id !== null);
}

/**
 * Announce a supplier parcel. Every SKU must already exist at SFC.
 * notice: { reference, tracking, items: [{ sku, qty }], inspect, warehouseId?, note? } → { code }
 */
async function createInbound(notice, io = {}) {
  const items = rowsOf(notice.items, 'items').map((i) => ['ASNDetail', [['sku', required(i.sku, 'SKU', 16)], ['quantity', count(i.qty, 'quantity')], ['isQC', notice.inspect === true ? 1 : 0]]]);
  const out = await call('createASN', [['ASNInfo', [
    ['referenceNo', required(notice.reference, 'reference', 32)],
    ['trackingNumber', optional(notice.tracking, 'tracking', 32)],
    ['instructions', optional(notice.note, 'note', 32)],
    ...items,
    ['warehouseId', warehouseOf(notice.warehouseId, io.env)],
    ['asnIsQualityControl', notice.inspect === true ? 1 : 0],
    ['ASNType', 1]
  ]]], io);
  const code = text(out, 'ASNCode');
  if (!code) throw fail('SFC_WMS_BAD_RESPONSE', 'createASN was accepted without a number; check at SFC before trying again', { unconfirmed: true });
  return { code };
}

/** Arrival and inspection result of one inbound notice. Counts are null, never 0, when SFC did not send them. */
async function inboundStatus(code, io) {
  const asn = required(code, 'ASN number', 32);
  const out = await call('getAsnInfo', [['AsnCode', asn], ['detailLevel', 1]], io);
  const d = kidsOf(out, 'data').find((x) => text(x, 'AsnCode') === asn);
  if (!d) throw fail('SFC_WMS_NOT_FOUND', 'the ASN was not in the answer');
  return {
    code: asn, reference: text(d, 'refCode'), status: named(ASN_STATUS, int(d, 'AsnStatu')), service_code: text(d, 'SPCode'),
    items: kidsOf(d, 'AsnDetail').map((x) => ({ sku: text(x, 'sku'), qty: int(x, 'quantity'), inspected: int(x, 'isQC') === 1 })),
    inspections: kidsOf(d, 'QCDetail').map((x) => ({ code: text(x, 'QCCode'), sku: text(x, 'sku'), status: named(QC_STATUS, int(x, 'statu')), received: int(x, 'quantity'),
      failed: int(x, 'problemQuantity'), passed: int(x, 'putawayQuantity'), note: text(x, 'QCNote') }))
  };
}

/**
 * Ask for add-on work such as repacking. SFC reviews the request and sets the fee, so read serviceStatus() afterwards.
 * request: { reference, items: [{ sku, serviceId, note, qty? }], warehouseId? } → { code }
 */
async function requestServices(request, io = {}) {
  const items = rowsOf(request.items, 'items').map((i) => ['specialProjectDetail', [['sku', required(i.sku, 'SKU', 16)], ['pocId', count(i.serviceId, 'service ID')],
    ['note', required(i.note, 'note', 200)], ['quantity', i.qty === undefined ? undefined : count(i.qty, 'quantity')]]]);
  const out = await call('createSpecialProject', [['SpecialProjectInfo', [
    ['referenceNo', required(request.reference, 'reference', 32)], ['warehouseId', warehouseOf(request.warehouseId, io.env)], ...items]]], io);
  const code = text(out, 'SPCode');
  if (!code) throw fail('SFC_WMS_BAD_RESPONSE', 'createSpecialProject was accepted without a number; check at SFC before trying again', { unconfirmed: true });
  return { code };
}

async function serviceStatus(code, io) {
  const sp = required(code, 'service number', 20);
  const d = kid(await call('getSpecialProjectByCode', [['SPCode', sp], ['detailLevel', 1]], io), 'data');
  if (!d || text(d, 'SPCode') !== sp) throw fail('SFC_WMS_NOT_FOUND', 'the service request was not in the answer');
  const fee = text(d, 'serviceFee');
  return { code: sp, reference: text(d, 'RefCode'), status: named(SERVICE_STATUS, int(d, 'statu')), fee: fee !== null && /^\d+(\.\d+)?$/.test(fee) ? Number(fee) : null, currency: text(d, 'currencyCode'), note: text(d, 'SPNote') };
}

/** Units of one SKU: available, on hold and still to be put on the shelf. */
async function stock(sku, warehouseId, io = {}) {
  const id = required(sku, 'SKU', 32);
  const d = kid(await call('getStockBySKU', [['sku', id], ['warehouseId', warehouseOf(warehouseId, io.env)]], io), 'data');
  if (!d || text(d, 'sku') !== id) throw fail('SFC_WMS_NOT_FOUND', 'the SKU was not in the answer');
  return { sku: id, available: int(d, 'stock'), held: int(d, 'stockOnHold'), pending: int(d, 'putawayQuantity') };
}

const positive = (v, name) => { if (!Number.isFinite(v) || v <= 0) throw fail('SFC_WMS_BAD_INPUT', `${name} must be above 0`); return v; };
/** Register one SKU. product: the `product` of sfcProducts.productOf(). */
async function createProduct(p, io = {}) {
  const sku = required(p.sku, 'SKU', 16);
  await call('createProduct', [['ProductInfo', [
    ['sku', sku], ['skuName', required(p.name, 'name', 256)], ['skuCNName', required(p.name_cn, 'Chinese name', 256)],
    ['weight', positive(p.weight_kg, 'weight')], ['length', positive(p.length_cm, 'length')], ['width', positive(p.width_cm, 'width')], ['height', positive(p.height_cm, 'height')],
    ['declareValue', positive(p.declared_value, 'declared value')],
    ...(p.image ? [['image', [['imgUrl', required(p.image, 'image', 256)]]]] : []),
    ['hsCode', required(p.hs_code, 'HS code', 50)], ['productDescription', required(p.description, 'description', 255)], ['withbattery', p.battery === true ? 1 : 0],
    ['opOrigin', 'China'], ['enMaterial', required(p.material, 'material', 100)], ['cnMaterial', required(p.material_cn, 'Chinese material', 100)],
    ['productPackectType', 0], ['productUsage', required(p.usage, 'usage', 100)], ['productLabel', required(p.barcode, 'barcode', 18)]
  ]]], io);
  return { sku };
}

/**
 * Create an outbound order. It stays a draft at SFC, which ships nothing, unless `submit` is true.
 * order: the `order` of sfcProducts.orderOf() → { code }
 */
async function createOrder(o, io = {}) {
  const to = o.recipient || {};
  const out = await call('createOrder', [['orderInfo', [
    ['referenceNo', required(o.reference, 'reference', 32)], ['warehouseId', warehouseOf(o.warehouseId, io.env)],
    ['consigneeFirstName', required(to.first_name, 'first name', 32)], ['consigneeLastName', required(to.last_name, 'last name', 32)],
    ['consigneeCountry', required(to.country, 'country', 128)], ['shippingMethodCode', required(o.service, 'shipping service', 16)], ['consigneeZip', required(to.zip, 'postcode', 16)],
    ['consigneeCity', optional(to.city, 'city', 64)], ['consigneeState', optional(to.state, 'state', 64)],
    ['consigneeAddress1', required(to.address1, 'address', 128)], ['consigneeAddress2', optional(to.address2, 'address line 2', 128)],
    ['consigneePhone', optional(to.phone, 'phone', 16)], ['consigneeEmail', optional(to.email, 'email', 64)],
    ...rowsOf(o.items, 'items').map((i) => ['orderDetail', [['sku', required(i.sku, 'SKU', 16)], ['quantity', count(i.qty, 'quantity')]]]),
    ['orderStatu', o.submit === true ? 3 : 1], ['returnable', 0]
  ]]], io);
  const code = text(out, 'orderCode');
  if (!code) throw fail('SFC_WMS_BAD_RESPONSE', 'createOrder was accepted without a number; check at SFC before trying again', { unconfirmed: true });
  return { code };
}

async function orderStatus(code, io) {
  const id = required(code, 'order number', 20);
  const d = kidsOf(await call('getOrderByCode', [['ordersCode', id], ['detailLevel', 1]], io), 'data').find((x) => text(x, 'ordersCode') === id);
  if (!d) throw fail('SFC_WMS_NOT_FOUND', 'the order was not in the answer');
  const fee = text(d, 'shippingFee');
  const day = [text(d, 'shipDate'), text(d, 'sendDate')].find((x) => /^20\d\d-\d\d-\d\d/.test(x || '')) || null;
  return { code: id, reference: text(d, 'referenceNo'), shipped_at: day, status: named(ORDER_STATUS, int(d, 'ordersStatus')), review: named(ORDER_REVIEW, int(d, 'underReviewStatus')) || null, tracking: text(d, 'trackingNumber'),
    fee: fee !== null && /^\d+(\.\d+)?$/.test(fee) ? Number(fee) : null, currency: text(d, 'currencyCode') };
}
/** Ask SFC to stop an order. Read orderStatus() afterwards: the parcel may already have left. */
async function stopOrder(code, io) { await call('stopOrder', [['ordersCode', required(code, 'order number', 16)]], io); return { requested: true }; }

module.exports = { missingSettings, createProduct, createOrder, orderStatus, stopOrder, warehouses, services, createInbound, inboundStatus, requestServices, serviceStatus, stock };
