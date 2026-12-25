'use strict';
// SFC warehouse SOAP API: request shape, safety switches, inspection results and add-on services. No network.
const test = require('node:test');
const assert = require('node:assert/strict');
const sfc = require('../src/services/shipping/carriers/sfcWarehouse');
const check = require('../scripts/sfc-warehouse-check');

const env = { SFC_WMS_URL: 'https://sfc.invalid/svc', SFC_WMS_CUSTOMER_ID: 'CUST9', SFC_WMS_APP_TOKEN: 'tok&en', SFC_WMS_APP_KEY: 'secret<key', SFC_WMS_WAREHOUSE_ID: '4' };
const live = { ...env, SFC_WMS_WRITES: 'true' };
const wrap = (op, inner) => `<?xml version="1.0"?><SOAP-ENV:Envelope xmlns:SOAP-ENV="x" xmlns:ns1="y"><SOAP-ENV:Body><ns1:${op}Response>${inner}</ns1:${op}Response></SOAP-ENV:Body></SOAP-ENV:Envelope>`;
const io = (answers, e = env) => {
  const sent = [];
  return { sent, env: e, send: async (url, o) => {
    const op = /CffSvc\/(\w+)"$/.exec(o.headers.SOAPAction)[1]; sent.push({ url, op, ...o });
    return { ok: true, status: 200, text: async () => wrap(op, typeof answers === 'function' ? answers(op) : answers) };
  } };
};
const ok = '<ask>Success</ask><message>ok</message>';
const notice = { reference: 'KN-1', tracking: 'YT1', items: [{ sku: 'A&B', qty: 2 }, { sku: 'C', qty: 1 }], inspect: true };

test('credentials only go to an https address, and missing settings are named without a call', async () => {
  for (const url of ['http://cff.invalid/svc', 'https://u:p@sfc.invalid', 'nonsense', '']) {
    const c = io(ok, { ...env, SFC_WMS_URL: url });
    await assert.rejects(sfc.warehouses(c), (e) => e.code === 'SFC_WMS_NOT_CONFIGURED' && /SFC_WMS_URL/.test(e.message));
    assert.equal(c.sent.length, 0);
  }
  assert.deepEqual(sfc.missingSettings({}), ['SFC_WMS_URL', 'SFC_WMS_CUSTOMER_ID', 'SFC_WMS_APP_TOKEN', 'SFC_WMS_APP_KEY']);
  assert.deepEqual(sfc.missingSettings(env), []);
});

test('nothing is created at SFC until writes are switched on', async () => {
  const c = io(ok);
  await assert.rejects(sfc.createInbound(notice, c), { code: 'SFC_WMS_WRITES_OFF' });
  await assert.rejects(sfc.requestServices({ reference: 'R', items: [{ sku: 'A', serviceId: 1, note: 'n' }] }, c), { code: 'SFC_WMS_WRITES_OFF' });
  assert.equal(c.sent.length, 0);
});

test('an inbound notice follows the schema order, escapes values and asks for inspection', async () => {
  const c = io(`${ok}<ASNCode>ASN1</ASNCode>`, live);
  assert.deepEqual(await sfc.createInbound(notice, c), { code: 'ASN1' });
  const [{ body, url, redirect }] = c.sent;
  assert.equal(url, env.SFC_WMS_URL); assert.equal(redirect, 'error');
  assert.match(body, /<c:createASN><HeaderRequest><customerId>CUST9<\/customerId><appToken>tok&amp;en<\/appToken><appKey>secret&lt;key<\/appKey><langId>2<\/langId><\/HeaderRequest><ASNInfo>/);
  assert.match(body, /<referenceNo>KN-1<\/referenceNo><trackingNumber>YT1<\/trackingNumber><ASNDetail><sku>A&amp;B<\/sku><quantity>2<\/quantity><isQC>1<\/isQC><\/ASNDetail><ASNDetail>.*<\/ASNDetail><warehouseId>4<\/warehouseId><asnIsQualityControl>1<\/asnIsQualityControl><ASNType>1<\/ASNType><\/ASNInfo>/);
  const plain = io(`${ok}<ASNCode>ASN2</ASNCode>`, live);
  await sfc.createInbound({ ...notice, inspect: false }, plain);
  assert.match(plain.sent[0].body, /<asnIsQualityControl>0</);
});

test('bad input is refused before the call', async () => {
  const c = io(ok, live);
  for (const bad of [{ items: [] }, { items: [{ sku: 'x'.repeat(17), qty: 1 }] }, { items: [{ sku: 'A', qty: 0 }] }, { reference: '' }, { warehouseId: 'x' }]) {
    await assert.rejects(sfc.createInbound({ ...notice, ...bad }, c), { code: 'SFC_WMS_BAD_INPUT' });
  }
  await assert.rejects(sfc.createInbound(notice, io(ok, { ...live, SFC_WMS_WAREHOUSE_ID: '' })), { code: 'SFC_WMS_BAD_INPUT' });
  assert.equal(c.sent.length, 0);
});

test('an unclear answer to a write is marked unconfirmed; a refusal and a read are not', async () => {
  const lost = { env: live, send: async () => { throw new DOMException('x', 'TimeoutError'); } };
  await assert.rejects(sfc.createInbound(notice, lost), (e) => e.unconfirmed === true && /check at SFC/.test(e.message));
  const broken = { env: live, send: async () => ({ ok: false, status: 502, text: async () => '<html>' }) };
  await assert.rejects(sfc.createInbound(notice, broken), (e) => e.unconfirmed === true && e.code === 'SFC_WMS_BAD_RESPONSE');
  await assert.rejects(sfc.createInbound(notice, io(ok, live)), (e) => e.unconfirmed === true, 'accepted without a number');
  await assert.rejects(sfc.warehouses(lost), (e) => e.unconfirmed === undefined && e.code === 'SFC_WMS_UNREACHABLE');
  await assert.rejects(sfc.createInbound(notice, io('<ask>Error</ask><message>bad tok&amp;en for SKU</message>', live)),
    (e) => e.code === 'SFC_WMS_REFUSED' && e.unconfirmed === undefined && /\[hidden\] for SKU/.test(e.message) && !/tok&en/.test(e.message));
});

test('inspection results give received, failed and passed units, and never invent a zero', async () => {
  const data = '<data><AsnCode>ASN1</AsnCode><refCode>KN-1</refCode><SPCode></SPCode><AsnStatu>5</AsnStatu><AsnDetail><sku>A</sku><quantity>10</quantity><isQC>1</isQC></AsnDetail>'
    + '<QCDetail><statu>4</statu><sku>A</sku><QCCode>QC1</QCCode><quantity>10</quantity><problemQuantity>2</problemQuantity><putawayQuantity>8</putawayQuantity><QCNote><![CDATA[2 broken & wet]]></QCNote></QCDetail>'
    + '<QCDetail><statu>2</statu><sku>B</sku><QCCode>QC2</QCCode></QCDetail></data>';
  const r = await sfc.inboundStatus('ASN1', io(ok + data));
  assert.equal(r.status, 'completed'); assert.equal(r.service_code, null);
  assert.deepEqual(r.items, [{ sku: 'A', qty: 10, inspected: true }]);
  assert.deepEqual(r.inspections[0], { code: 'QC1', sku: 'A', status: 'completed', received: 10, failed: 2, passed: 8, note: '2 broken & wet' });
  assert.deepEqual([r.inspections[1].status, r.inspections[1].failed], ['pending', null]);
  await assert.rejects(sfc.inboundStatus('OTHER', io(ok + data)), { code: 'SFC_WMS_NOT_FOUND' });
});

test('add-on services: list, request, fee and stock', async () => {
  const list = `${ok}<data><pocId>7</pocId><pocValue>Repacking</pocValue><pocValueCn>换包装</pocValueCn></data>`;
  assert.deepEqual(await sfc.services(undefined, io(list)), [{ id: 7, name: 'Repacking', name_cn: '换包装', requirements: null }]);
  const c = io(`${ok}<SPCode>SP1</SPCode>`, live);
  assert.deepEqual(await sfc.requestServices({ reference: 'R1', items: [{ sku: 'A', serviceId: 7, note: 'Remove supplier box', qty: 3 }] }, c), { code: 'SP1' });
  assert.match(c.sent[0].body, /<SpecialProjectInfo><referenceNo>R1<\/referenceNo><warehouseId>4<\/warehouseId><specialProjectDetail><sku>A<\/sku><pocId>7<\/pocId><note>Remove supplier box<\/note><quantity>3<\/quantity><\/specialProjectDetail><\/SpecialProjectInfo>/);
  const status = (fee) => io(`${ok}<data><SPCode>SP1</SPCode><RefCode>R1</RefCode><statu>2</statu>${fee}<currencyCode>RMB</currencyCode></data>`);
  assert.deepEqual(await sfc.serviceStatus('SP1', status('<serviceFee>12.5</serviceFee>')), { code: 'SP1', reference: 'R1', status: 'pending_review', fee: 12.5, currency: 'RMB', note: null });
  assert.equal((await sfc.serviceStatus('SP1', status(''))).fee, null);
  assert.deepEqual(await sfc.stock('A', 4, io(`${ok}<data><sku>A</sku><stock>7</stock><stockOnHold>3</stockOnHold><putawayQuantity>0</putawayQuantity></data>`)), { sku: 'A', available: 7, held: 3, pending: 0 });
});

test('the check script only reads and prints no credentials', async () => {
  const c = io((op) => (op === 'getWarehouse' ? `${ok}<data><warehouseId>4</warehouseId><warehouseName>Huizhou</warehouseName></data>` : `${ok}<data><pocId>7</pocId><pocValue>Repacking</pocValue></data>`), live);
  const out = [];
  assert.equal(await check.run({ ...c, print: (s) => out.push(s) }), 0);
  assert.deepEqual(c.sent.map((x) => x.op), ['getWarehouse', 'listSpecialProject']);
  assert.match(out.join('\n'), /Warehouse 4: Huizhou\n {2}service 7: Repacking/);
  assert.equal(await check.run({ ...io(ok), print: (s) => out.push(s) }), 1);
  assert.equal(await check.run({ env: {}, send: c.send, print: (s) => out.push(s) }), 1);
  assert.doesNotMatch(out.join('\n'), /tok&en|secret/);
});
