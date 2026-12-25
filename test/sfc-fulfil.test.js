'use strict';
// SFC as an additional warehouse: choosing products, reserving paid orders, sending, tracking and cancelling. SFC is stubbed.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-fulfil-'));
for (const k of Object.keys(process.env)) if (/^(SFC_|NSS_|STRIPE_|TELEGRAM_|BREVO_|DATABASE_URL)/.test(k)) delete process.env[k];
const ON = { SFC_WMS_URL: 'https://sfc.invalid/svc', SFC_WMS_CUSTOMER_ID: 'Y0000', SFC_WMS_APP_TOKEN: 'tok-secret', SFC_WMS_APP_KEY: 'key-secret', SFC_WMS_WAREHOUSE_ID: '4', SFC_WMS_WRITES: 'true' };
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', SFC_RATE_SERVICE: 'STEXPTHPH', CNY_PER_SALE_UNIT: '8' });
const db = require('../src/db');
const auth = require('../src/auth');
const orders = require('../src/services/orders/orders');
const nss = require('../src/services/shipping/nss');
const F = require('../src/services/shipping/sfcFulfil');
const { server } = require('../src/server');

const seller = require('../src/services/orders/buyforme').systemSeller();
const realFetch = global.fetch;
let calls = []; let answer = {}; let base; let boss; let staff; let n = 0;
global.fetch = async (url, o) => {
  if (!String(url).startsWith('https://sfc.invalid')) { if (String(url).startsWith(base || 'x:')) return realFetch(url, o); throw new Error('no network'); }
  const op = /CffSvc\/(\w+)"$/.exec(o.headers.SOAPAction)[1]; calls.push({ op, body: o.body });
  const a = typeof answer[op] === 'function' ? answer[op](o.body) : answer[op];
  if (a instanceof Error) throw a;
  return { ok: true, status: 200, text: async () => `<E:Envelope><E:Body><n:${op}Response>${a || '<ask>Success</ask>'}</n:${op}Response></E:Body></E:Envelope>` };
};
const ops = () => calls.map((c) => c.op);
const ok = (x) => `<ask>Success</ask>${x}`;
const status = (code, reference, extra) => ok(`<data><ordersCode>${code}</ordersCode><referenceNo>${reference}</referenceNo>${extra}</data>`);
const product = (extra = {}) => db.listings.insert({ seller_id: seller.id, source: 'manual', fulfillment: 'warehouse', status: 'active', title: `Mug ${n += 1}`, category: 'home', currency: 'usd', images: [], last_synced_at: Date.now(),
  weight_kg: 0.3, length_cm: 10, width_cm: 9, height_cm: 8, skus: [{ mp_sku_id: 'a', props: 'Blue', price: 20, stock: 9 }], ...extra });
const line = (l, extra = {}) => ({ line_no: '1', listing_id: l.id, seller_id: l.seller_id, mp_sku_id: 'a', title: l.title, props: 'Blue', price: 20, cost_cny: 0, qty: 2, manual: true, own_stock: true, ...extra });
const paid = async (lines, extra = {}) => {
  const buyer = db.users.insert({ email: `b${n += 1}@x.com`, role: 'buyer', name: 'Test', status: 'active' });
  const o = db.orders.insert({ buyer_id: buyer.id, lines, currency: 'usd', subtotal: 40, shipping_fee: 0, total: 40, status: 'pending_payment', sub_orders: [], timeline: [],
    shipping_address: { name: 'Test Buyer', phone: '+4930123456', line1: 'Test 1', city: 'Berlin', country: 'Germany', country_code: 'DE', postal_code: '10115' }, payment: { provider: 'wallet' }, ...extra });
  return orders.markPaid(o.id, { provider: extra.payment?.provider || 'wallet', intent_id: null });
};
const connect = () => Object.assign(process.env, ON);
const disconnect = () => { for (const k of Object.keys(ON)) delete process.env[k]; };
const live = async () => { connect(); const l = product(); F.add(l.id); await F.register(l.id); F.setLive(l.id, true); calls = []; return l; };
const code = (e) => e.status;

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = (await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json()).token;
  staff = auth.createSession(db.users.insert({ email: 'wh@x.com', role: 'warehouse', name: 'W', status: 'active' })).token;
});
test.beforeEach(() => { calls = []; answer = {}; });
test.after(() => server.close());

test('before SFC is connected products can be prepared, but nothing is sent and no order is taken', async () => {
  disconnect();
  const l = product(); F.add(l.id);
  const v = F.overview();
  assert.equal(v.connection.ready, false); assert.ok(v.connection.missing.includes('SFC_WMS_URL'));
  await assert.rejects(F.register(l.id)); assert.throws(() => F.setLive(l.id, true), /not connected/);
  const o = await paid([line(l)]);
  assert.equal(o.sfc, undefined); assert.equal(o.sub_orders[0].status, 'MANUAL_TO_BUY');
  assert.equal(calls.length, 0);
});

test('only complete, hand-added warehouse products are taken; registering twice sends once', async () => {
  connect();
  for (const x of [{ source: 'cj', fulfillment: 'direct' }, { source: 'taobao' }, { status: 'pending' }]) assert.throws(() => F.add(product(x).id), (e) => code(e) === 409);
  const bare = product({ weight_kg: null }); F.add(bare.id);
  await assert.rejects(F.register(bare.id), /missing weight_kg/);
  assert.equal(calls.length, 0);
  const l = product({ skus: [{ mp_sku_id: 'a', price: 20 }, { mp_sku_id: 'b', price: 22 }] }); F.add(l.id);
  answer.createProduct = () => (calls.length === 2 ? '<ask>Error</ask><message>bad name</message>' : ok(''));
  await assert.rejects(F.register(l.id), /bad name/);
  assert.throws(() => F.setLive(l.id, true), /Register every option/);
  answer = {}; await F.register(l.id); await F.register(l.id);
  assert.equal(calls.length, 3, 'the option that succeeded is not sent again');
  F.setLive(l.id, true); assert.throws(() => F.remove(l.id), /Stop its SFC orders/);
});

test('a paid order is reserved, bought by nobody, refused at NextSmartShip and sent once by a person', async () => {
  const l = await live();
  let o = await paid([line(l)]);
  assert.equal(o.sfc.status, 'to_send'); assert.equal(o.sub_orders[0].status, 'SFC_STOCK');
  assert.equal(calls.length, 0, 'payment alone sends nothing');
  await assert.rejects(nss.createOrder(o.id, { force: true }), /reserved for the SFC/);
  assert.throws(() => orders.markManualBought(o.id, { tracking: 'X1' }, 'x'), (e) => code(e) === 404);
  answer.createOrder = ok('<orderCode>SO1</orderCode>');
  const both = await Promise.allSettled([F.send(o.id), F.send(o.id)]);
  assert.equal(both.filter((x) => x.status === 'fulfilled').length, 1);
  await assert.rejects(F.send(o.id), /already sent/);
  assert.deepEqual(ops(), ['createOrder']);
  assert.match(calls[0].body, new RegExp(`<referenceNo>${o.id}</referenceNo>.*<orderStatu>3<`));
  // "packed" or a number without a shipping date is not shipped yet
  answer.getOrderByCode = status('SO1', o.id, '<ordersStatus>5</ordersStatus><trackingNumber>T1</trackingNumber><shipDate>0000-00-00 00:00:00</shipDate>');
  await F.tick(); assert.equal(db.orders.get(o.id).status, 'procuring');
  answer.getOrderByCode = status('SO1', o.id, '<ordersStatus>6</ordersStatus><trackingNumber>T1</trackingNumber><shipDate>2026-12-28 10:00:00</shipDate><shippingFee>64</shippingFee><currencyCode>RMB</currencyCode>');
  await F.tick(); await F.tick();
  o = db.orders.get(o.id);
  assert.equal(o.status, 'shipped'); assert.equal(o.sfc.status, 'shipped');
  assert.equal(db.shipments.all((s) => s.order_id === o.id).length, 1);
  assert.equal(db.shipments.get(o.shipment_id).cost, 8);
  assert.doesNotMatch(JSON.stringify([orders.buyerView(o), orders.sellerView(o, seller.id)]), /sfc_|SO1|"sfc"/);
});

test('orders SFC cannot take whole follow the usual steps', async () => {
  const l = await live(); const other = product();
  for (const [lines, extra] of [[[line(l), line(other, { line_no: '2' })], {}], [[line(l)], { qc_requested: true }], [[line(l)], { payment: { provider: 'demo' } }]]) {
    const o = await paid(lines, extra);
    assert.equal(o.sfc, undefined); assert.ok(o.sub_orders.every((s) => s.status === 'MANUAL_TO_BUY'));
    assert.equal(db.admin_notifications.all((x) => x.key === `sfc_order:${o.id}`).length, 1);
  }
});

test('an unclear answer blocks a second attempt until a person checked at SFC', async () => {
  const l = await live(); const o = await paid([line(l)]);
  answer.createOrder = new DOMException('x', 'TimeoutError');
  await assert.rejects(F.send(o.id), /may have been accepted/);
  assert.equal(db.orders.get(o.id).sfc.status, 'unconfirmed');
  await assert.rejects(F.send(o.id)); await assert.rejects(F.release(o.id)); await assert.rejects(orders.cancelOrder(o.id, 'x'), /Could not cancel at SFC/);
  answer.getOrderByCode = status('SO9', 'someone-else', '<ordersStatus>3</ordersStatus>');
  await assert.rejects(F.resolve(o.id, 'SO9'), /another reference/);
  answer.getOrderByCode = status('SO2', o.id, '<ordersStatus>3</ordersStatus>');
  await F.resolve(o.id, 'SO2'); assert.equal(db.orders.get(o.id).sfc.code, 'SO2');
  // A crash while sending is unclear too; a refusal is not
  const p = await paid([line(l)]); db.orders.update(p.id, (x) => ({ ...x, sfc: { status: 'sending', updated_at: Date.now() - 3600e3 } }));
  await F.tick(); assert.equal(db.orders.get(p.id).sfc.status, 'unconfirmed');
  await F.resolve(p.id, null); answer.createOrder = '<ask>Error</ask><message>no stock tok-secret</message>';
  await assert.rejects(F.send(p.id), (e) => /no stock/.test(e.message) && !/tok-secret/.test(e.message));
  assert.equal(db.orders.get(p.id).sfc.status, 'to_send');
});

test('a refund waits until SFC confirms the stop', async () => {
  const l = await live();
  const waiting = await paid([line(l)]);
  assert.equal((await orders.cancelOrder(waiting.id, 'x')).status, 'refunded'); assert.equal(calls.length, 0);
  const o = await paid([line(l)]); answer.createOrder = ok('<orderCode>SO3</orderCode>'); await F.send(o.id);
  answer.getOrderByCode = status('SO3', o.id, '<ordersStatus>3</ordersStatus>');
  await assert.rejects(orders.cancelOrder(o.id, 'x'), /Nothing was refunded/);
  assert.equal(db.wallet.all((w) => w.order_id === o.id).length, 0);
  answer.getOrderByCode = status('SO3', o.id, '<ordersStatus>4</ordersStatus><underReviewStatus>3</underReviewStatus>');
  assert.equal((await orders.cancelOrder(o.id, 'x')).status, 'refunded');
  assert.equal(ops().filter((x) => x === 'stopOrder').length, 1);
});

test('releasing an order returns it to buying and the usual warehouse', async () => {
  const l = await live(); const o = await paid([line(l)]);
  await F.release(o.id);
  const x = db.orders.get(o.id);
  assert.equal(x.sfc, undefined); assert.deepEqual(x.sub_orders.map((s) => s.status), ['MANUAL_TO_BUY']);
});

test('admin page: admins only, no credentials, printable labels', async () => {
  const l = await live();
  const get = (p, token, o = {}) => realFetch(base + p, { ...o, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  assert.equal((await get('/api/admin/sfc/warehouse')).status, 401); assert.equal((await get('/api/admin/sfc/warehouse', staff)).status, 403);
  const r = await get('/api/admin/sfc/warehouse', boss); assert.equal(r.status, 200); assert.doesNotMatch(await r.text(), /secret/);
  const label = await get(`/api/admin/sfc/products/${l.id}/labels?option=a&qty=2`, boss);
  assert.match(label.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal((await label.text()).match(/<section>/g).length, 2);
  assert.equal((await get(`/api/admin/sfc/products/${l.id}/labels?option=a&qty=9999`, boss)).status, 400);
  assert.equal((await get('/api/admin/sfc/orders/nope', boss, { method: 'POST', body: '{"action":"send"}' })).status, 404);
  const fresh = product(); const found = await (await get(`/api/admin/sfc/candidates?q=${encodeURIComponent(fresh.title)}`, boss)).json();
  assert.ok(found.products.some((p) => p.listing_id === fresh.id)); assert.ok(!found.products.some((p) => p.listing_id === l.id));
});
