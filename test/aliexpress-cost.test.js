'use strict';
/* What an AliExpress product costs Kinan: the cheapest delivery in time (not the fastest), no price from a sold-out
   warehouse, and the order asks for the delivery the price was worked out with. AliExpress is faked. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-'));
Object.assign(process.env, { ALIEXPRESS_APP_KEY: 'k', ALIEXPRESS_APP_SECRET: 's' }); delete process.env.ALIEXPRESS_SHIPPING_SERVICE;
const db = require('../src/db');
const ae = require('../src/aliexpress/client');
const aes = require('../src/services/aliexpress');
const S = require('../src/services/aeSourcing');
const E = require('../src/services/eligibility');
const L = require('../src/services/landed');
db.settings.insert({ id: 'set_aliexpress', access_token: 't', expires_at: Date.now() + 30 * 86400e3 });
const kinan = require('../src/services/buyforme').systemSeller().id;

let options; let orders = []; let refuse = null;
const EXPRESS = { code: 'DHL_EXPRESS', max_delivery_days: 5, min_delivery_days: 3, shipping_fee_cent: '48.50', ship_from_country: 'CN' };
const STANDARD = { code: 'CAINIAO_STANDARD', max_delivery_days: 12, min_delivery_days: 8, shipping_fee_cent: '1.99', ship_from_country: 'CN' };
const SLOW = { code: 'CAINIAO_ECONOMY', max_delivery_days: 45, min_delivery_days: 30, shipping_fee_cent: '0.50', ship_from_country: 'CN' };
ae.call = async (method, p) => {
  if (method === 'aliexpress.ds.freight.query') return { delivery_options: { delivery_option_d_t_o: options } };
  const req = p[ae.API.ORDER_CREATE_PARAM]; orders.push(req);
  if (refuse && req.product_items[0].logistics_service_name) return { is_success: false, error_code: refuse };
  return { is_success: true, order_list: { number: [8123456789] } };
};
let n = 0;
const add = (over = {}) => db.listings.insert({ seller_id: kinan, status: 'active', source: 'aliexpress', fulfillment: 'direct', ae_product_id: String(++n), title: `P${n}`, currency: 'usd', images: ['https://x/1.jpg'],
  sourcing: { gb_fee: 48.5, eu_fee: 48.5, from: 'CN' }, skus: [{ mp_sku_id: `S${n}`, ae_sku_id: String(n), price: 90, stock: 9, cost_sale: 20 }], ...over });

test('the cheapest delivery inside the time limit is chosen, never an express one nobody asked for', async () => {
  options = [EXPRESS, STANDARD, SLOW];
  assert.strictEqual((await S.freight('1', '1', 'GB', 21)).method, 'CAINIAO_STANDARD');
  assert.strictEqual((await S.freight('1', '1', 'GB', 7)).method, 'DHL_EXPRESS', 'the only one in time');
  assert.strictEqual((await S.freight('1', '1', 'GB')).method, 'DHL_EXPRESS', 'no limit: the fastest, as before');
  options = []; assert.strictEqual(await S.freight('1', '1', 'GB', 21), null);
});

test('checking a product again lowers its shipping cost and its price; old express answers are asked again first', async () => {
  options = [EXPRESS, STANDARD, SLOW];
  const l = add(); const s = l.skus[0]; const before = L.minPrice(l, s, 'GB');
  const old = { state: 'eligible', supplier: 'aliexpress', origin: 'CN', method: 'DHL_EXPRESS', fee: 48.5, currency: 'USD', max_days: 5, verified_at: Date.now(), expires_at: Date.now() + 14 * 86400e3, next_retry_at: Date.now() + 13 * 86400e3, attempts: 0 };
  E.writeRecord(l.id, 'GB', s.mp_sku_id, 'ae_direct', old);
  const waiting = () => E.nextTasks(Infinity).some((t) => t.l.id === l.id && t.cc === 'GB');
  assert.ok(waiting());
  const r = await E.verifyOne(l, s, 'GB');
  assert.deepStrictEqual([r.method, r.fee, r.max_days], ['CAINIAO_STANDARD', 1.99, 12]);
  assert.ok(!waiting(), 'asked once');
  const now = db.listings.get(l.id);
  assert.deepStrictEqual([now.sourcing.gb_fee, now.sourcing.eu_fee], [1.99, 48.5], 'only the country that was checked');
  assert.ok(L.minPrice(now, s, 'GB') < before / 2);
  // a failed check keeps the last answer and waits its turn
  E.writeRecord(l.id, 'GB', s.mp_sku_id, 'ae_direct', { ...old, attempts: 1, next_retry_at: Date.now() + 3600e3 });
  assert.ok(!waiting());
});

test('the kept fee is the dearest option in stock, and waits until every option was checked', async () => {
  const l = add({ skus: ['X', 'Y'].map((k) => ({ mp_sku_id: k, ae_sku_id: k, price: 90, stock: 9, cost_sale: 20 })) });
  options = [STANDARD]; await E.verifyOne(l, l.skus[0], 'GB');
  assert.strictEqual(db.listings.get(l.id).sourcing.gb_fee, 48.5);
  options = [{ ...STANDARD, shipping_fee_cent: '3.10' }]; await E.verifyOne(l, l.skus[1], 'GB');
  assert.strictEqual(db.listings.get(l.id).sourcing.gb_fee, 3.1);
});

const wh = (from, cost, stock) => ({ mp_sku_id: `W${++n}`, props: `Red / ${from}`, opts: [{ name: 'Color', value: 'Red' }, { name: 'Ships From', value: from }], price: 9, cost_sale: cost, stock });
test('a sold-out warehouse no longer sets the price; the dearest one in stock still does', () => {
  const l = add({ sourcing: { gb_fee: 0, eu_fee: 0 }, skus: [wh('China', 20, 50), wh('Spain', 24, 5), wh('United States', 110, 0)] });
  L.repriceKinan({ ids: [l.id] });
  const now = db.listings.get(l.id);
  assert.ok(now.skus.every((s) => s.price === L.priceFor(now, now.skus[1])), JSON.stringify(now.skus.map((s) => s.price)));
  const gone = add({ sourcing: { gb_fee: 0, eu_fee: 0 }, skus: [wh('China', 20, 0), wh('Spain', 24, 0)] });
  L.repriceKinan({ ids: [gone.id] });
  assert.strictEqual(db.listings.get(gone.id).skus[0].price, L.priceFor(gone, gone.skus[1]), 'all sold out: as before');
});

test('Google sees the price of options that can be bought', () => {
  const l = add({ skus: [{ mp_sku_id: 'o1', price: 5, stock: 0, cost_sale: 2 }, { mp_sku_id: 'o2', price: 30, stock: 3, cost_sale: 20 }] });
  assert.match(require('../src/seo').productJsonLd(l, { shop_name: 'Kinan' }), /"lowPrice":"30.00"/);
});

test('the AliExpress order asks for the quoted delivery, once more without it when AliExpress refuses it', async () => {
  options = [EXPRESS, STANDARD]; const l = add(); await E.verifyOne(l, l.skus[0], 'GB');
  const o = { id: 'ord_12345678', shipping_address: { name: 'B', phone: '+447700900000', country_code: 'GB', city: 'London', line1: 'St 1', postal_code: 'SW1A 1AA' } };
  const lines = [{ listing_id: l.id, mp_sku_id: l.skus[0].mp_sku_id, ae_product_id: '5', ae_sku_attr: '', qty: 1 }];
  const services = () => orders.map((x) => x.product_items[0].logistics_service_name);
  const placed = await aes.place(o, {}, lines);
  assert.strictEqual(placed.status, 'AE_PLACED'); assert.deepStrictEqual(services(), ['CAINIAO_STANDARD']);
  orders = []; refuse = 'LOGISTICS_SERVICE_NOT_AVAILABLE';
  assert.strictEqual((await aes.place(o, {}, lines)).status, 'AE_PLACED'); assert.deepStrictEqual(services(), ['CAINIAO_STANDARD', undefined]);
  orders = []; refuse = 'PRODUCT_SOLD_OUT';
  assert.match((await aes.place(o, {}, lines)).error, /SOLD_OUT/); assert.strictEqual(orders.length, 1, 'any other refusal is never sent twice');
});

test('the log names products whose costs need a look', () => {
  const l = add({ skus: [wh('China', 20, 5), wh('United States', 110, 5)], sourcing: { gb_fee: 0, eu_fee: 0 } });
  const c = L.costCheck(20);
  assert.ok(c.products > 0 && c.warehouse_gap >= 1); assert.strictEqual(c.look_at.find((x) => x.id === l.id).gap, 5.5);
});
