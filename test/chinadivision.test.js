'use strict';
// ChinaDivision as an additional warehouse. Their API is stubbed: no request leaves this test.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'chinadivision-'));
for (const k of Object.keys(process.env)) if (/^(EU_IOSS_NUMBER|CHINADIVISION_|SFC_|NSS_|STRIPE_|TELEGRAM_|BREVO_|DATABASE_URL)/.test(k)) delete process.env[k];
const ON = { CHINADIVISION_APP_ID: 'app-1', CHINADIVISION_APP_SECRET: 'very-secret', CHINADIVISION_WRITES: 'true' };
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });
const db = require('../src/db');
const auth = require('../src/auth');
const orders = require('../src/services/orders');
const nss = require('../src/services/nss');
const C = require('../src/chinadivision/client');
const F = require('../src/services/chinadivision');
const { shippingGroup } = require('../src/services/warehouse');
const { server } = require('../src/server');

const seller = require('../src/services/buyforme').systemSeller();
const realFetch = global.fetch;
let calls = []; let answer = {}; let base; let boss; let staff; let n = 0;
const ok = (data = {}) => ({ error_code: 0, msg: 'success', data });
const DEFAULT = { 'POST /api/oauth/token': ok({ accessToken: 'tok-1', expiresIn: 7200 }), 'GET /v1/product/sku/list': ok({ list: [] }), 'POST /v1/product/sku': ok({ product_id: '77' }), 'POST /v1/order/create': (b) => ok({ order_id: b.order_id, sys_order_id: 'S9' }) };
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (u.origin !== 'https://openapi.chinadivision.com') { if (String(url).startsWith(base || 'x:')) return realFetch(url, o); throw new Error('no network'); }
  const op = `${o.method} ${u.pathname}`; const body = o.body ? JSON.parse(o.body) : Object.fromEntries(u.searchParams); calls.push({ op, body, token: o.headers.token });
  let a = answer[op] ?? DEFAULT[op]; if (typeof a === 'function') a = a(body);
  if (a instanceof Error) throw a;
  return { ok: true, status: 200, text: async () => (typeof a === 'string' ? a : JSON.stringify(a ?? { error_code: 10005, msg: 'Resource not found' })) };
};
const ops = () => calls.map((c) => c.op).filter((x) => !x.endsWith('/token'));
const info = (id, extra) => ok({ order: { order_id: id, sys_order_id: 'S9', status: 0, status_name: 'Approving', track_status_name: '', tracking_number: '', freight: '', order_deduction_status: '0', ...extra } });
const product = (extra = {}) => db.listings.insert({ seller_id: seller.id, source: 'manual', fulfillment: 'warehouse', status: 'active', title: `Mug ${n += 1}`, category: 'home', currency: 'usd', images: ['https://img.example/a.jpg'], last_synced_at: Date.now(),
  weight_kg: 0.3, length_cm: 10, width_cm: 9, height_cm: 8, skus: [{ mp_sku_id: 'a', props: 'Blue', price: 20, stock: 9 }], ...extra });
const line = (l, extra = {}) => ({ line_no: '1', listing_id: l.id, seller_id: l.seller_id, mp_sku_id: 'a', title: l.title, props: 'Blue', price: 20, cost_cny: 0, qty: 2, manual: true, own_stock: true, ...extra });
const UK = { name: 'Test Buyer', phone: '+442012345678', line1: 'Test 1', city: 'London', country: 'United Kingdom', country_code: 'GB', postal_code: 'E1 1AA' };
const paid = async (lines, extra = {}) => {
  const buyer = db.users.insert({ email: `b${n += 1}@x.com`, role: 'buyer', name: 'Test', status: 'active' });
  const o = db.orders.insert({ buyer_id: buyer.id, lines, currency: 'usd', subtotal: 40, shipping_fee: 0, total: 40, status: 'pending_payment', sub_orders: [], timeline: [], shipping_address: UK, payment: { provider: 'wallet' }, ...extra });
  return orders.markPaid(o.id, { provider: extra.payment?.provider || 'wallet', intent_id: null });
};
const connect = () => Object.assign(process.env, ON);
const disconnect = () => { for (const k of Object.keys(ON)) delete process.env[k]; };
const BASIC = { category_id: '164', brand: 'Unbranded' }; const EU = { ...BASIC, s_pid: 'NULL', ns_pid: 'MUG01', supplier_id: '12026000055', m_pid: 'KN1' };
const live = async (details = BASIC) => { connect(); const l = product(); F.add(l.id); await F.setDetails(l.id, 'a', details); await F.register(l.id); F.setLive(l.id, true); calls = []; return l; };
const get = (o) => db.orders.get(o.id);
const http = (path, token, method = 'GET', body) => realFetch(`${base}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  boss = (await (await http('/api/auth/login', null, 'POST', { email: 'boss@x.com', password: 'adminpass1' })).json()).token;
  staff = auth.createSession(db.users.insert({ email: 'wh@x.com', role: 'warehouse', name: 'W', status: 'active' })).token;
});
test.beforeEach(() => { calls = []; answer = {}; C._reset(); });
test.after(() => server.close());

test('keys pasted with spaces or a line end still sign in', async () => {
  let sent; const send = async (url, o) => { if (url.endsWith('/token')) sent = JSON.parse(o.body); return { ok: true, status: 200, text: async () => JSON.stringify(url.endsWith('/token') ? ok({ accessToken: 't', expiresIn: 7200 }) : ok([])) }; };
  await C.check({ env: { CHINADIVISION_APP_ID: ' app-1\n', CHINADIVISION_APP_SECRET: 'very-secret ' }, send });
  assert.deepEqual(sent, { app_id: 'app-1', app_secret: 'very-secret' });
});

test('without keys nothing is sent and orders follow the usual steps', async () => {
  disconnect(); const l = product(); F.add(l.id);
  assert.deepEqual(F.overview().connection, { missing: ['CHINADIVISION_APP_ID', 'CHINADIVISION_APP_SECRET'], writes: false, ready: false });
  await assert.rejects(F.register(l.id), /not connected/); assert.throws(() => F.setLive(l.id, true), /not connected/);
  const o = await paid([line(l)]);
  assert.equal(o.cd, undefined); assert.equal(o.sub_orders[0].status, 'MANUAL_TO_BUY'); await F.tick(); assert.equal(calls.length, 0);
});

test('keys alone can read; the write switch blocks everything else before the network', async () => {
  connect(); delete process.env.CHINADIVISION_WRITES; answer['GET /v1/product/attribute'] = ok([]);
  assert.deepEqual(await F.test(), { ok: true });
  for (const f of [() => C.createSku({ sku: 'x' }), () => C.createOrder({ order_id: 'x' }), () => C.cancelOrder('x'), () => C.updatePids('1', {})]) await assert.rejects(f(), /CHINADIVISION_WRITES/);
  assert.deepEqual(ops(), ['GET /v1/product/attribute']);
});

test('the token is reused, renewed once when refused, and secrets never reach an error', async () => {
  connect(); let first = true;
  answer['GET /v1/product/attribute'] = () => { if (first) { first = false; return { error_code: 10002, msg: 'expired' }; } return ok([]); };
  await C.check(); await C.check();
  assert.equal(calls.filter((c) => c.op.endsWith('/token')).length, 2); assert.equal(calls.at(-1).token, 'tok-1');
  answer['GET /v1/product/attribute'] = { error_code: 10003, msg: 'very-secret tok-1 forbidden' };
  await assert.rejects(C.check(), (e) => !/very-secret|tok-1/.test(e.message) && /forbidden/.test(e.message));
});

test('a product needs its details, is registered once, and can only be live after that', async () => {
  connect(); const l = product(); F.add(l.id);
  assert.match(F.overview().products.find((p) => p.listing_id === l.id).options[0].problems.join(), /category.*brand/);
  await assert.rejects(F.register(l.id), /Complete the product/); assert.throws(() => F.setLive(l.id, true), /Register every option/);
  await assert.rejects(F.setDetails(l.id, 'a', { ...BASIC, s_pid: 'has space' }), /letters and digits/); await assert.rejects(F.setDetails(l.id, 'a', { ...BASIC, ns_pid: 'A1' }), /go together/);
  await F.setDetails(l.id, 'a', BASIC); await F.register(l.id); await F.register(l.id);
  const sent = calls.filter((c) => c.op === 'POST /v1/product/sku'); assert.equal(sent.length, 1);
  assert.deepEqual([sent[0].body.weight, sent[0].body.category_id, sent[0].body.attribute, 's_pid' in sent[0].body], [300, 164, 1, false]);
  F.setLive(l.id, true); assert.throws(() => F.remove(l.id), /Stop its/);
  assert.match(F.labels(l.id, 'a', 2), /<svg/);
});

test('registering again after a lost answer finds the product instead of adding a second one', async () => {
  connect(); const l = product(); F.add(l.id); await F.setDetails(l.id, 'a', BASIC); const sku = F.overview().products.find((p) => p.listing_id === l.id).options[0].sku;
  answer['POST /v1/product/sku'] = new Error('socket'); await assert.rejects(F.register(l.id), /may have been accepted/);
  answer = { 'GET /v1/product/sku/list': ok({ list: [{ product_id: '5', sku }] }) }; calls = []; await F.register(l.id);
  assert.deepEqual(ops(), ['GET /v1/product/sku/list']); assert.equal(F.overview().products.find((p) => p.listing_id === l.id).ready, true);
});

test('a paid order is reserved, waits for a person, and no other warehouse can take it', async () => {
  const l = await live(); const o = await paid([line(l)]);
  assert.equal(o.cd.status, 'to_send'); assert.equal(o.sub_orders[0].status, 'SFC_STOCK'); assert.equal(calls.length, 0, 'nothing is sent by itself');
  db.orders.update(o.id, { status: 'ready_to_ship' }); assert.throws(() => shippingGroup(o.id), /being shipped by ChinaDivision/, 'our own dock cannot send it too'); db.orders.update(o.id, { status: o.status }); await assert.rejects(nss.createOrder(o.id), /ChinaDivision/);
  await F.send(o.id, 'boss');
  const b = calls.find((c) => c.op === 'POST /v1/order/create').body;
  assert.deepEqual([b.order_id, b.first_name, b.last_name, b.ship_state, b.ship_country, b.info.length, b.info[0].quantity, b.info[0].unit_price], [o.id, 'Test', 'Buyer', 'London', 'GB', 1, 2, 20]);
  assert.deepEqual([get(o).cd.status, get(o).cd.sys_order_id], ['sent', 'S9']);
  await assert.rejects(F.send(o.id), /already sent/); await assert.rejects(F.release(o.id), /already sent/);
  assert.equal(calls.filter((c) => c.op === 'POST /v1/order/create').length, 1);
});

test('mixed, inspected and test-paid orders are not reserved', async () => {
  const l = await live(); const other = product();
  assert.equal((await paid([line(l), line(other, { line_no: '2' })])).cd, undefined);
  assert.equal((await paid([line(l)], { qc_requested: true })).cd, undefined);
  assert.equal((await paid([line(l)], { payment: { provider: 'demo' } })).cd, undefined);
  assert.equal(ops().length, 0);
});

test('an EU order needs the three identifiers; they can be added after registration and are sent to ChinaDivision', async () => {
  const l = await live(); const o = await paid([line(l)], { shipping_address: { ...UK, city: 'Naxxar', country: 'Malta', country_code: 'MT', postal_code: 'NXR 6015' } });
  await assert.rejects(F.send(o.id), /S-PID.*NS-PID.*M-PID/); assert.equal(ops().length, 0);
  await assert.rejects(F.setDetails(l.id, 'a', { ...EU, brand: 'Other' }), /portal/); await assert.rejects(F.setDetails(l.id, 'a', { ...BASIC, s_pid: 'NULL' }), /all three/);
  const sku = F.overview().products.find((p) => p.listing_id === l.id).options[0].sku; answer['GET /v1/product/sku/list'] = ok({ list: [{ product_id: '5', sku }] });
  answer['POST /v1/product/sku/pid'] = ok({ success_count: 0, failed_list: [{ errors: [{ msg: 'unknown supplier' }] }] });
  await assert.rejects(F.setDetails(l.id, 'a', EU), /unknown supplier/); await assert.rejects(F.send(o.id), /S-PID/, 'a refused identifier is not kept');
  answer['POST /v1/product/sku/pid'] = ok({ success_count: 1 }); await F.setDetails(l.id, 'a', EU);
  assert.deepEqual(calls.at(-1).body, { list: [{ product_id: '5', s_pid: 'NULL', ns_pids: [{ supplier_id: 12026000055, ns_pid: 'MUG01' }], m_pids: [{ sales_platform_id: 1, m_pid: 'KN1' }] }] });
  await F.send(o.id); assert.equal(get(o).cd.status, 'sent');
});

test('the IOSS number goes out as the sender tax number, only for EU orders it covers', async () => {
  const l = await live(EU); const MT = { ...UK, city: 'Naxxar', country: 'Malta', country_code: 'MT', postal_code: 'NXR 6015' };
  const sent = async (extra) => { calls = []; const o = await paid([line(l)], extra); await F.send(o.id); return calls.find((c) => c.op === 'POST /v1/order/create').body; };
  try {
    assert.equal('sender_vat' in await sent({ shipping_address: MT }), false, 'no number, nothing sent');
    process.env.EU_IOSS_NUMBER = ' im1234567890\n';
    const eu = await sent({ shipping_address: MT, currency: 'eur', subtotal: 150 }); assert.equal(eu.sender_vat, 'IM1234567890'); assert.equal('ship_vat' in eu, false);
    assert.equal('sender_vat' in await sent({ shipping_address: MT, currency: 'eur', subtotal: 150.01 }), false, 'above the limit');
    assert.equal('sender_vat' in await sent({}), false, 'not for the UK');
    process.env.EU_IOSS_NUMBER = 'IM12'; calls = []; const o = await paid([line(l)], { shipping_address: MT });
    await assert.rejects(F.send(o.id), /EU_IOSS_NUMBER/); assert.equal(get(o).cd.status, 'to_send'); assert.equal(ops().length, 0);
    process.env.EU_IOSS_NUMBER = 'IM1234567890'; const x = await paid([line(l)], { shipping_address: MT, currency: 'zzz' });
    await assert.rejects(F.send(x.id), /exchange rate/); assert.ok(F.overview().orders.some((r) => r.id === x.id), 'the page still opens');
  } finally { delete process.env.EU_IOSS_NUMBER; }
});

test('a refused address can be corrected and sent again; a doubtful one is checked first', async () => {
  const l = await live();
  for (const code of [40100, 40329, 40502, 40531, 40701, 40726]) { const o = await paid([line(l)]); answer['POST /v1/order/create'] = { error_code: code, msg: 'address' }; await assert.rejects(F.send(o.id)); assert.equal(get(o).cd.status, 'to_send', String(code)); }
  for (const code of [40605, 41002, 99999]) { const o = await paid([line(l)]); answer['POST /v1/order/create'] = { error_code: code, msg: 'address' }; await assert.rejects(F.send(o.id), /check before/); assert.equal(get(o).cd.status, 'unconfirmed', String(code)); }
});

test('names their system refuses are stopped here', async () => {
  const l = await live();
  for (const name of ['سارة أحمد', 'Single', 'Test 123']) { const o = await paid([line(l)], { shipping_address: { ...UK, name } }); await assert.rejects(F.send(o.id), /Latin letters/); }
  assert.equal(ops().length, 0);
});

test('a clear refusal can be sent again; an unclear answer cannot until it is checked', async () => {
  const l = await live(); const a = await paid([line(l)]); const b = await paid([line(l)]);
  answer['POST /v1/order/create'] = { error_code: 20203, msg: 'phone' }; await assert.rejects(F.send(a.id)); assert.equal(get(a).cd.status, 'to_send');
  for (const bad of [new Error('socket'), '<html>', { error_code: 20003, msg: 'system error' }, { error_code: 20006, msg: 'Duplicate order' }]) {
    db.orders.update(b.id, (x) => ({ ...x, cd: { ...x.cd, status: 'to_send' } })); answer['POST /v1/order/create'] = bad;
    await assert.rejects(F.send(b.id), /check before trying again/); assert.equal(get(b).cd.status, 'unconfirmed'); await assert.rejects(F.send(b.id), /checked first/);
  }
  await F.tick(); assert.equal(get(b).cd.status, 'unconfirmed', 'not found is not proof that it is absent');
  answer['GET /v1/order/info'] = (q) => info(q.order_id); await F.tick(); assert.equal(get(b).cd.status, 'sent');
});

test('an interrupted attempt becomes something to check, never "not sent"', async () => {
  const l = await live(); const o = await paid([line(l)]);
  db.orders.update(o.id, (x) => ({ ...x, cd: { status: 'sending', updated_at: Date.now() - 3600e3 } })); await F.tick(); assert.equal(get(o).cd.status, 'unconfirmed');
  await F.absent(o.id); assert.equal(get(o).cd.status, 'to_send');
});

test('shipped needs a tracking number and a status that clearly says so, or a person', async () => {
  const l = await live(); const [a, b] = [await paid([line(l)]), await paid([line(l)])]; await F.send(a.id); await F.send(b.id);
  for (const s of ['Approving', 'To be shipped', 'Not shipped', 'Pending dispatched', 'Unshipped']) { answer['GET /v1/order/info'] = (q) => info(q.order_id, { status_name: s, tracking_number: 'TN1' }); await F.sync(a.id); assert.equal(get(a).status === 'shipped', false, s); }
  answer['GET /v1/order/info'] = (q) => info(q.order_id, { status_name: 'Shipped' }); await F.sync(a.id); assert.notEqual(get(a).status, 'shipped'); await assert.rejects(F.confirmShipped(a.id), /tracking number/);
  answer['GET /v1/order/info'] = (q) => info(q.order_id, { status_name: 'Shipped', tracking_number: 'TN1', freight: '5.20', order_deduction_status: '1' }); await F.tick(); await F.tick();
  assert.equal(get(a).status, 'shipped'); const sh = db.shipments.all((s) => s.order_id === a.id); assert.equal(sh.length, 1); assert.deepEqual([sh[0].tracking, sh[0].cost, get(a).cd.fee, get(a).cd.charged], ['TN1', null, 5.2, true]);
  assert.equal(get(b).status, 'shipped');
  const c = await paid([line(l)]); await F.send(c.id); answer['GET /v1/order/info'] = (q) => info(q.order_id, { status_name: 'Handed over', tracking_number: 'TN2' }); await F.confirmShipped(c.id, 'boss'); assert.equal(get(c).status, 'shipped');
});

test('a refund waits until ChinaDivision confirms the cancellation', async () => {
  const l = await live(); const o = await paid([line(l)]); await F.send(o.id);
  answer['POST /v1/order/cancel'] = { error_code: 20032, msg: 'already packed' }; await assert.rejects(orders.cancelOrder(o.id), /Could not cancel at ChinaDivision/); assert.notEqual(get(o).status, 'refunded'); assert.equal(get(o).cd.status, 'sent');
  answer['POST /v1/order/cancel'] = ok(); await orders.cancelOrder(o.id); assert.equal(get(o).cd.status, 'cancelled'); assert.ok(['refunded', 'cancelled'].includes(get(o).status));
  const p = await paid([line(l)]); calls = []; await orders.cancelOrder(p.id); assert.equal(ops().length, 0, 'an order that was never sent needs no call');
});

test('release returns an unsent order to the usual steps', async () => {
  const l = await live(); const o = await paid([line(l)]); await F.release(o.id);
  assert.equal(get(o).cd, undefined); assert.equal(get(o).sub_orders[0].status, 'MANUAL_TO_BUY');
});

const push = (event, { token = 'wh-token', aes = 'wh-aes', app = 'app-1', kind = 'sha1', ts = Math.floor(Date.now() / 1000) } = {}) => {
  const iv = crypto.randomBytes(16); const c = crypto.createCipheriv('aes-256-cbc', crypto.createHash('sha256').update(aes).digest(), iv);
  const encrypt = Buffer.concat([iv, c.update(JSON.stringify(event)), c.final()]).toString('base64'); const nonce = 'a82ks91k';
  const signature = kind === 'sha1' ? crypto.createHash('sha1').update([token, String(ts), nonce, encrypt].sort().join('')).digest('hex') : crypto.createHmac('sha256', token).update(token + ts + nonce + encrypt).digest('hex');
  return { app_id: app, timestamp: ts, nonce, signature, encrypt };
};
test('webhooks: both documented signatures open; anything else is refused', () => {
  const env = { ...ON, CHINADIVISION_WEBHOOK_TOKEN: 'wh-token', CHINADIVISION_WEBHOOK_AES_KEY: 'wh-aes' }; const e = { event_id: 'evt_1', event: 'order.track.updated', data: {} }; const open = (b, x = env) => C.openWebhook(JSON.stringify(b), x);
  assert.deepEqual(open(push(e)), e); assert.deepEqual(open(push(e, { kind: 'hmac' })), e);
  for (const bad of [push(e, { token: 'other' }), push(e, { app: 'app-2' }), push(e, { aes: 'other' }), push(e, { ts: 1700000000 }), { ...push(e), signature: '' }, { ...push(e), encrypt: 'AAAA' }, [], null]) assert.equal(open(bad), null);
  assert.equal(open(push(e, { token: '' }), ON), null, 'closed until its settings exist');
});
test('a webhook only makes us look: its contents never change an order', async () => {
  const l = await live(); const o = await paid([line(l)]); await F.send(o.id); Object.assign(process.env, { CHINADIVISION_WEBHOOK_TOKEN: 'wh-token', CHINADIVISION_WEBHOOK_AES_KEY: 'wh-aes' });
  answer['GET /v1/order/info'] = (q) => info(q.order_id, { status_name: 'Packed' });
  await F.onWebhook({ event_id: 'e1', event: 'order.status.updated', data: { order_id: o.id, status: 'shipped', tracking_number: 'FAKE' } });
  assert.deepEqual([get(o).status === 'shipped', get(o).cd.tracking, get(o).cd.warehouse_status], [false, null, 'Packed']);
  assert.equal(await F.onWebhook({ event_id: 'e2', event: 'x', data: { info: { sys_order_id: 'nobody' } } }), false);
  const r = await http('/webhooks/chinadivision', null, 'POST', push({ event_id: 'e3', event: 'order.track.updated', data: {} })); assert.deepEqual([r.status, (await r.json()).error_code], [200, 0]);
  assert.equal((await http('/webhooks/chinadivision', null, 'POST', push({ event_id: 'e4', event: 'x' }, { token: 'no' }))).status, 401);
});

test('SFC and ChinaDivision cannot both ship one product', async () => {
  const l = await live(); assert.equal(F.isLiveListing(l.id), true);
  const other = product(); db.settings.insert({ id: 'set_sfc_products', products: { [other.id]: { live: true } } }); assert.throws(() => F.add(other.id), /SFC ships/);
});

test('admin only, and settings are named but never shown', async () => {
  connect();
  assert.equal((await http('/api/admin/chinadivision', null)).status, 401); assert.equal((await http('/api/admin/chinadivision', staff)).status, 403);
  const r = await http('/api/admin/chinadivision', boss); assert.equal(r.status, 200); assert.doesNotMatch(await r.text(), /very-secret|app-1/);
  assert.equal((await http('/api/admin/chinadivision/orders/none', boss, 'POST', { action: 'send' })).status, 404); assert.equal((await http('/api/admin/chinadivision/orders/none', boss, 'POST', { action: 'nope' })).status, 400);
});
