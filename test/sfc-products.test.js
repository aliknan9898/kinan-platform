'use strict';
// Kinan products and orders prepared for the SFC warehouse, SKU labels and the calls that send them. No network.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-products-'));
delete process.env.DATABASE_URL;
const P = require('../src/services/shipping/carriers/sfcProducts');
const sfc = require('../src/services/shipping/carriers/sfcWarehouse');

const env = { SFC_WMS_URL: 'https://sfc.invalid/svc', SFC_WMS_CUSTOMER_ID: 'Y0000', SFC_WMS_APP_TOKEN: 't', SFC_WMS_APP_KEY: 'k', SFC_WMS_WAREHOUSE_ID: '4', SFC_WMS_WRITES: 'true', SFC_RATE_SERVICE: 'STEXPTHPH' };
const listing = { id: 'lst_1', title: 'Ceramic mug', category: 'home', images: ['https://example.com/a.jpg'], skus: [{ mp_sku_id: 'a', props: 'Blue', price: 12, weight_kg: 0.3, length_cm: 10, width_cm: 9, height_cm: 8 }] };
const line = { listing_id: 'lst_1', mp_sku_id: 'a', title: 'Ceramic mug', props: 'Blue', price: 12, qty: 2 };
const address = { name: 'Test Buyer', phone: '+4930123456', line1: 'Test 1', city: 'Berlin', country_code: 'DE', postal_code: '10115' };
const io = (inner) => { const sent = []; return { sent, env, send: async (_, o) => { const op = /CffSvc\/(\w+)"$/.exec(o.headers.SOAPAction)[1]; sent.push({ op, body: o.body });
  return { ok: true, status: 200, text: async () => `<E:Envelope><E:Body><n:${op}Response><ask>Success</ask>${inner}</n:${op}Response></E:Body></E:Envelope>` }; } }; };

test('a SKU is stable, fits SFC and differs between options', () => {
  assert.match(P.skuOf(line), /^KN[0-9A-F]{10}$/);
  assert.equal(P.skuOf(line), P.skuOf({ ...line, title: 'Renamed', price: 1 }));
  assert.notEqual(P.skuOf(line), P.skuOf({ ...line, mp_sku_id: 'b' }));
  assert.ok(P.barcodeOf(P.skuOf(line), env).length <= 18);
});

test('a complete product is registered with its barcode, size and customs data in schema order', async () => {
  const { product, problems } = P.productOf(line, listing, env);
  assert.deepEqual(problems, []);
  const c = io('');
  await sfc.createProduct(product, c);
  const { body } = c.sent[0];
  assert.match(body, /<c:createProductRequest><HeaderRequest>/);
  const names = [...body.split('<ProductInfo>')[1].matchAll(/<([a-zA-Z]+)>/g)].map((m) => m[1]);
  assert.deepEqual(names, ['sku', 'skuName', 'skuCNName', 'weight', 'length', 'width', 'height', 'declareValue', 'image', 'imgUrl', 'hsCode', 'productDescription', 'withbattery', 'opOrigin',
    'enMaterial', 'cnMaterial', 'productPackectType', 'productUsage', 'productLabel']);
  assert.match(body, new RegExp(`<productLabel>Y0000${product.sku}</productLabel>`));
});

test('missing data is listed for a person instead of guessed', () => {
  const p = (l, x = {}) => P.productOf({ ...line, ...x }, l, env).problems;
  assert.deepEqual(p({ ...listing, skus: [{ mp_sku_id: 'a', price: 12 }] }), ['missing weight_kg', 'missing length_cm', 'missing width_cm', 'missing height_cm']);
  assert.ok(p(listing, { title: '陶瓷杯' }).includes('missing English name'));
  assert.ok(p(listing, { title: 'Power bank 10000' }).some((x) => /battery on its own/.test(x)));
  assert.ok(P.productOf(line, listing, {}).problems.includes('missing SFC customer code'));
});

test('an order carries only warehouse items and goes out as a draft unless it is submitted', async () => {
  const order = { id: 'ord_1', lines: [line, { ...line, qty: 1 }, { ...line, mp_sku_id: 'z', direct: true }], shipping_address: address };
  const { order: ready, problems } = P.orderOf(order, () => listing, env);
  assert.deepEqual(problems, []);
  assert.deepEqual(ready.items, [{ sku: P.skuOf(line), qty: 3 }]);
  const c = io('<orderCode>SO1</orderCode>');
  assert.deepEqual(await sfc.createOrder(ready, c), { code: 'SO1' });
  assert.match(c.sent[0].body, /<shippingMethodCode>STEXPTHPH<\/shippingMethodCode><consigneeZip>10115<.*<orderDetail><sku>KN[^<]+<\/sku><quantity>3<\/quantity><\/orderDetail><orderStatu>1<\/orderStatu><returnable>0</);
  await sfc.createOrder({ ...ready, submit: true }, c);
  assert.match(c.sent[1].body, /<orderStatu>3</);
  await assert.rejects(sfc.createOrder(ready, { ...c, env: { ...env, SFC_WMS_WRITES: '' } }), { code: 'SFC_WMS_WRITES_OFF' });
  assert.equal(c.sent.length, 2);
});

test('an order that SFC would refuse or misroute is stopped first', () => {
  const problems = (o, l = listing, e = env) => P.orderOf({ id: 'o', lines: [line], shipping_address: address, ...o }, () => l, e).problems;
  assert.ok(problems({ shipping_address: { ...address, postal_code: '' } }).includes('missing postcode'), 'no invented 00000');
  assert.ok(problems({ shipping_address: { ...address, line1: 'x'.repeat(129) } }).some((x) => /address is longer/.test(x)), 'never cut silently');
  const lamp = [{ ...line, title: 'Lamp with battery' }];
  assert.ok(problems({ lines: lamp }).some((x) => /does not take batteries/.test(x)));
  assert.deepEqual(problems({ lines: lamp }, listing, { ...env, SFC_RATE_SERVICES: 'DE:STEXPTH' }), []);
  assert.ok(problems({ lines: [{ ...line, direct: true }] }).includes('no warehouse items'));
});

test('order status gives tracking, review reason and fee', async () => {
  const s = (x) => sfc.orderStatus('SO1', io(`<data><ordersCode>SO1</ordersCode>${x}</data>`));
  assert.deepEqual(await s('<referenceNo>ord_1</referenceNo><shipDate>2026-12-28</shipDate><ordersStatus>6</ordersStatus><underReviewStatus>0</underReviewStatus><trackingNumber>T1</trackingNumber><shippingFee>38.5</shippingFee><currencyCode>RMB</currencyCode>'),
    { code: 'SO1', reference: 'ord_1', shipped_at: '2026-12-28', status: 'shipped', review: null, tracking: 'T1', fee: 38.5, currency: 'RMB' });
  assert.equal((await s('<ordersStatus>4</ordersStatus><underReviewStatus>2</underReviewStatus>')).review, 'insufficient_funds');
});

test('labels: valid Code 128, one page per unit, escaped text', () => {
  // Decode the bars back: 11 modules per character, checksum and stop included
  const widths = P.code128('Y0000KN0123ABCDEF');
  assert.equal([...widths].reduce((a, w) => a + Number(w), 0), 11 * (17 + 2) + 13);
  const { product } = P.productOf(line, listing, env);
  const html = P.labels([{ product: { ...product, name: '<b>Mug' }, qty: 3 }]);
  assert.equal(html.match(/<section>/g).length, 3);
  assert.doesNotMatch(html, /<b>Mug/);
  assert.throws(() => P.labels([{ product, qty: 0 }]));
  assert.throws(() => P.code128('شحن'));
});
