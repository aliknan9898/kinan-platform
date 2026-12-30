// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary — see LICENSE.
'use strict';
/* Who pays the import duty of a box: said by warehouse staff, never guessed, and shown to the customer. Temporary data, DHL is stubbed. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os'); const fs = require('node:fs'); const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'duty-payer-'));
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|STRIPE_|BREVO_|TELEGRAM_|TRACK17_|ARAMEX_|EASYPOST_|SFC_|NSS_)/.test(k)) delete process.env[k];
Object.assign(process.env, { DHL_API_KEY: 'fake', DHL_API_SECRET: 'fake', DHL_ACCOUNT: '1', DHL_TEST: '1', ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1' });
const db = require('../src/db'); const auth = require('../src/auth');
const { server } = require('../src/server');
const orders = require('../src/services/orders');
const kinan = require('../src/services/buyforme').systemSeller().id;

const realFetch = global.fetch; let base; let staff; let buyer; let asked = 0; let n = 0;
const call = async (token, p, body) => { const r = await realFetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body || {}) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${server.address().port}`;
  staff = (await call(null, '/api/auth/login', { email: 'boss@x.com', password: 'adminpass1' })).body.token;
  await call(null, '/api/auth/register', { role: 'buyer', name: 'B', email: 'b@x.com', password: 'buyerpass1' });
  buyer = (await call(null, '/api/auth/login', { email: 'b@x.com', password: 'buyerpass1' })).body.token;
  global.fetch = async () => { asked += 1; const t = JSON.stringify({ shipmentTrackingNumber: '1234567890', documents: [{ typeCode: 'label', content: 'JVBERi0=' }] }); return { ok: true, status: 200, text: async () => t }; };
});
test.after(() => { global.fetch = realFetch; server.close(); });
const stock = { line_no: '1', title: 'Sofa', qty: 1, price: 10 };
const own = { line_no: '2', listing_id: 'k', title: 'Cap', seller_id: kinan, direct: true, cost_sale: 5, qty: 1, price: 20 };
function order(patch = {}) {
  const o = db.orders.insert({ buyer_id: 'usr_same', status: 'ready_to_ship', currency: 'eur', subtotal: 10, total: 60, shipping_fee: 8, shipping_address: { name: 'T', phone: '1', country: 'United Arab Emirates', country_code: 'AE', city: 'Dubai', line1: 'S 1' }, sub_orders: [], timeline: [], lines: [stock], payment: { provider: 'wallet' }, ...patch });
  db.parcels.insert({ order_id: o.id, tracking: `TR${++n}`, status: 'received', weight_g: 500 });
  return o.id;
}
const ship = (id, extra = {}) => call(staff, `/api/warehouse/orders/${id}/ship`, { carrier: 'DHL Express', tracking: `T${++n}`, weight_g: 500, ...extra });
const customs = (id) => orders.buyerView(db.orders.get(id)).customs;

test('nobody said: nothing is promised', async () => {
  const id = order(); assert.equal(customs(id).cover, 'none');
  const s = await ship(id); assert.equal(s.status, 200); assert.equal(s.body.duties_paid_by, null);
  assert.deepEqual([customs(id).cover, customs(id).payer], ['none', null]);
});

test('Kinan pays: covered, also for every order in the same box', async () => {
  const id = order(); const two = order(); await ship(id, { duties_paid_by: 'kinan', with: [two] });
  for (const x of [id, two]) { const c = customs(x); assert.deepEqual([c.cover, c.payer], ['all', 'kinan']); assert.deepEqual(c.lines, [{ line_no: '1', covered: true, payer: 'kinan' }]); }
});

test('the customer pays: said for the warehouse items only', async () => {
  const id = order({ lines: [stock, own], consolidation: { extra: 0, tax_status: 'verified', parcels: [{ duty: 3, tax: 4, handling: 2 }] } });
  await ship(id, { duties_paid_by: 'customer' }); const c = customs(id);
  assert.deepEqual([c.cover, c.payer], ['part', 'customer']);
  assert.deepEqual(c.lines, [{ line_no: '1', covered: false, payer: 'customer' }, { line_no: '2', covered: true }]);
});

test('Kinan paying the courier does not cover an item without a record', async () => {
  const id = order({ lines: [stock, own] }); await ship(id, { duties_paid_by: 'kinan' });
  assert.equal(customs(id).cover, 'unknown');
});

test('a wrong choice can be corrected, the change is kept, and only staff can do it', async () => {
  const id = order(); const s = (await ship(id, { duties_paid_by: 'kinan' })).body; const p = `/api/warehouse/shipments/${s.id}/duties`;
  assert.equal((await call(buyer, p, { duties_paid_by: 'customer' })).status, 403);
  assert.equal((await call(null, p, { duties_paid_by: 'customer' })).status, 401);
  assert.equal((await call(staff, p, { duties_paid_by: 'someone' })).status, 400);
  assert.equal(customs(id).payer, 'kinan');
  assert.equal((await call(staff, p, { duties_paid_by: 'customer' })).status, 200); assert.equal(customs(id).payer, 'customer');
  await call(staff, p, { duties_paid_by: '' }); assert.equal(customs(id).payer, null);
  assert.deepEqual(db.shipments.get(s.id).duties_log.map((x) => [x.from, x.to]), [['kinan', 'customer'], ['customer', null]]);
  assert.equal((await call(staff, '/api/warehouse/shipments/none/duties', {})).status, 404);
});

test('a bad choice ships nothing and buys no label; a good one is kept with the label', async () => {
  const id = order(); asked = 0; const label = { carrier: 'dhl', code: 'P', price: 20, weight_g: 500 };
  assert.equal((await ship(id, { duties_paid_by: 'x' })).status, 400);
  assert.equal((await call(staff, `/api/warehouse/orders/${id}/label`, { ...label, duties_paid_by: 'x' })).status, 400);
  assert.equal(asked, 0); assert.equal(db.orders.get(id).status, 'ready_to_ship');
  assert.equal((await call(staff, `/api/warehouse/orders/${id}/label`, { ...label, duties_paid_by: 'kinan' })).status, 200);
  assert.equal(customs(id).payer, 'kinan');
});
