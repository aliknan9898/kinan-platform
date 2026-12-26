// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Paid services on stored parcels and the KINAN repacking rule. Stripe is a stub, the database is temporary and all people are fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto'); const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'care-'));
for (const k of ['DATABASE_URL', 'BREVO_API_KEY', 'TELEGRAM_BOT_TOKEN', 'EASYPOST_API_KEY', 'DHL_API_KEY']) delete process.env[k];
Object.assign(process.env, { PUBLIC_BASE_URL: 'https://kinan.example', STRIPE_SECRET_KEY: 'sk_test_fake', STRIPE_WEBHOOK_SECRET: 'whsec_fake', KINAN_SHIP_MODE: 'demo',
  MALTA_WAREHOUSE: JSON.stringify({ recipient: 'Test Person', line1: '1 Test Street', city: 'Valletta', postal_code: 'VLT 1000', phone: '+356 2100 0000' }) });
const db = require('../src/db');
const auth = require('../src/auth');
const care = require('../src/services/parcelCare');
const S = require('../src/services/storedShip');
const W = require('../src/services/warehouse');
const webhooks = require('../src/webhooks');
const { server } = require('../src/server');

const realFetch = global.fetch; let calls = []; let intents = {}; let sessionFails = false; let refundFails = false; let base; let n = 0;
global.fetch = async (url, o = {}) => {
  const u = new URL(url);
  if (String(url).startsWith(base || 'x:')) return realFetch(url, o);
  assert.equal(u.hostname, 'api.stripe.com', `unexpected call to ${u.hostname}`);
  const body = o.body ? Object.fromEntries(new URLSearchParams(String(o.body))) : {}; calls.push({ path: u.pathname, method: o.method, body, key: o.headers['Idempotency-Key'] });
  const ok = (j) => ({ ok: true, status: 200, json: async () => j }); const no = () => ({ ok: false, status: 400, json: async () => ({ error: { type: 'invalid_request_error', message: 'refused' } }) });
  if (u.pathname === '/v1/checkout/sessions' && o.method === 'POST') { if (sessionFails) return no(); const id = `cs_test_${body['metadata[parcel_job_id]'].replace(/\W/g, '')}`; return ok({ id, url: `https://checkout.stripe.com/${id}` }); }
  if (u.pathname.startsWith('/v1/checkout/sessions/')) { const pi = intents[u.pathname.split('/').pop()]; return ok({ payment_status: pi ? 'paid' : 'unpaid', payment_intent: pi?.id }); }
  if (u.pathname.startsWith('/v1/payment_intents/')) return ok(Object.values(intents).find((x) => u.pathname.endsWith(x.id)));
  if (u.pathname === '/v1/refunds') return refundFails ? no() : ok({ id: 're_1', status: 'succeeded' });
  throw new Error(`unstubbed ${u.pathname}`);
};
const refunds = () => calls.filter((c) => c.path === '/v1/refunds').map((c) => c.body.payment_intent);
const boss = { id: 'u1', email: 'boss@example.test' };
const person = (x) => db.users.insert({ name: x, role: 'buyer', email: `${x}@example.test`, status: 'active', kinan_id: `KN0000000${x}` });
const A = person('A'); const C = person('C');
const SIZE = { weight_g: 1200, length_cm: 20, width_cm: 15, height_cm: 10 };
const put = (user = A, more = {}) => db.parcels.insert({ tracking: `IN${++n}`, order_id: null, status: 'received', customer_id: user.id, kinan_id: user.kinan_id, warehouse_key: 'malta', warehouse_name: 'KINAN Malta', location: 'SHELF-9', ...SIZE, ...more });
const ask = (service, ps, user = A, more = {}) => care.create({ service, parcel_ids: ps.map((p) => p.id), price_minor: { inspection: 300, combine: 200 }[service] * ps.length, ...more }, user);
const pi = (id, more = {}) => ({ id: `pi_${id.replace(/\W/g, '')}`, status: 'succeeded', amount_received: db.parcel_jobs.get(id).price_minor, currency: 'eur', livemode: false, metadata: { parcel_job_id: id }, ...more });
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const code = (s) => (e) => e.status === s;
const open = (more = {}) => care.saveSettings({ open: true, inspection_minor: 300, combine_minor: 200, repack_required: false, ...more }, boss);

test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => { global.fetch = realFetch; server.close(); });
test.beforeEach(() => { calls = []; intents = {}; sessionFails = false; refundFails = false; open(); });

test('closed until the admin sets a price and opens it; prices are checked', async () => {
  db.settings.remove('set_parcel_care'); const p = put();
  assert.deepEqual(care.forCustomer(A).prices, { inspection: null, combine: null }); assert.equal(care.forCustomer(A).open, false);
  await assert.rejects(ask('inspection', [p]), code(409)); assert.throws(() => care.saveSettings({ open: true }, boss), code(400));
  for (const bad of [-1, 30, 1.5, '300', 100001]) assert.throws(() => care.saveSettings({ inspection_minor: bad }, boss), code(400), String(bad));
  care.saveSettings({ open: true, inspection_minor: 300 }, boss); await assert.rejects(ask('combine', [p, put()]), code(409), 'a service without a price is not offered');
});

test('only the owner’s own parcels, at the price shown, and in one warehouse', async () => {
  const p = put(); const q = put(C);
  await assert.rejects(ask('inspection', [p], C), code(404)); await assert.rejects(ask('inspection', [p], null), code(401)); await assert.rejects(ask('combine', [p, q]), code(404));
  await assert.rejects(ask('inspection', [p], A, { price_minor: 1 }), /price has changed/); await assert.rejects(ask('constructor', [p]), code(400));
  await assert.rejects(ask('combine', [p]), code(400)); await assert.rejects(ask('combine', [p, p]), code(400)); await assert.rejects(ask('inspection', [p, put()]), code(400));
  await assert.rejects(ask('combine', [p, put(A, { warehouse_key: 'nss' })]), code(400));
  assert.equal(care.jobOf(db.parcels.get(p.id)), null); assert.equal(calls.length, 0, 'Stripe was never asked');
});

test('two requests together: one wins, and the parcel is held for it', async () => {
  const p = put(); const other = put();
  const r = await Promise.allSettled([ask('inspection', [p]), ask('inspection', [p]), ask('combine', [p, other])]);
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1); assert.equal(db.parcel_jobs.all((j) => j.parcels.some((x) => x.id === p.id)).length, 1);
  assert.equal(care.jobOf(db.parcels.get(other.id)), null, 'the refused request held nothing');
  for (const f of [() => W.combine({ parcel_ids: [p.id, other.id], weight_g: 9 }, boss), () => W.sendStored(p.id, { carrier: 'X', tracking: 'Y' }, boss), () => S.measure(p.id, SIZE, boss), () => W.receive({ tracking: p.tracking, weight_g: 5, update: true }, boss), () => W.receive({ tracking: p.tracking, kinan_id: C.kinan_id, update: true }, boss), () => S.claim(p.id, 'x')]) assert.throws(f, code(409));
  await assert.rejects(S.shipmentFor({ stored_parcel: p.id }, A), /service in progress/);
  assert.equal((await S.forCustomer(A)).find((x) => x.id === p.id).waiting, 'service');
});

test('inspection: Stripe page for the exact price → signed webhook → photos → approved → the parcel is free', async () => {
  const p = put(); const j = await ask('inspection', [p], A, { note: 'Check the colour' });
  const cs = calls[0]; assert.equal(cs.body['line_items[0][price_data][unit_amount]'], '300'); assert.equal(cs.body['line_items[0][price_data][currency]'], 'eur');
  assert.equal(cs.body['payment_intent_data[metadata][parcel_job_id]'], j.id); assert.equal(cs.body['payment_intent_data[metadata][order_id]'], undefined); assert.ok(cs.key.startsWith('kc_'));
  assert.ok(j.pay_url.startsWith('https://checkout.stripe.com/')); await assert.rejects(care.addPhotos(j.id, [PNG], boss), code(409), 'no work before payment'); assert.ok(!care.staffList().some((x) => x.id === j.id));
  const raw = JSON.stringify({ id: 'evt_care_1', type: 'payment_intent.succeeded', data: { object: pi(j.id) } }); const t = Math.floor(Date.now() / 1000);
  const headers = { 'stripe-signature': `t=${t},v1=${crypto.createHmac('sha256', 'whsec_fake').update(`${t}.${raw}`).digest('hex')}` };
  assert.equal((await webhooks.stripeHook(raw, headers)).status, 200); await new Promise((r) => setTimeout(r, 50));
  assert.equal(db.parcel_jobs.get(j.id).status, 'paid'); await care.paid(pi(j.id)); assert.equal(refunds().length, 0, 'the same payment again changes nothing');
  const seen = care.staffList().find((x) => x.id === j.id); assert.equal(seen.note, 'Check the colour'); assert.doesNotMatch(JSON.stringify(seen), /price|payment|pi_|@example/);
  for (const bad of [[], ['x'], ['data:image/svg+xml;base64,AAAA'], Array(7).fill(PNG), [{}]]) await assert.rejects(care.addPhotos(j.id, bad, boss), code(400));
  await care.addPhotos(j.id, [PNG, PNG], boss); const v = await care.view(j.id, A); assert.equal(v.status, 'review'); assert.equal(v.photos, 2);
  assert.equal(care.customerPhoto(j.id, 1, A).type, 'image/png'); assert.throws(() => care.customerPhoto(j.id, 0, C), code(404)); assert.equal(care.customerPhoto(j.id, 9, A), null);
  await assert.rejects(care.decide(j.id, { ok: true, revision: 1 }, C), code(404));
  await care.addPhotos(j.id, [PNG], boss); await assert.rejects(care.decide(j.id, { ok: true, revision: 1 }, A), code(409), 'an answer to older photos does not count');
  await care.decide(j.id, { ok: true, revision: 2 }, A); assert.equal(care.jobOf(db.parcels.get(p.id)), null); await assert.rejects(care.refund(j.id, boss), code(409));
});

test('a reported problem keeps the parcel until new photos or the office settle it', async () => {
  const p = put(); const j = await ask('inspection', [p]); await care.paid(pi(j.id)); await care.addPhotos(j.id, [PNG], boss);
  await assert.rejects(care.decide(j.id, { ok: false, revision: 1 }, A), code(400)); await care.decide(j.id, { ok: false, revision: 1, note: 'Broken' }, A);
  assert.equal(care.staffList().find((x) => x.id === j.id).problem, 'Broken'); assert.ok(care.jobOf(db.parcels.get(p.id)));
  await care.settle(j.id, 'close', boss); assert.equal(care.jobOf(db.parcels.get(p.id)), null); await assert.rejects(care.settle(j.id, 'close', boss), code(409));
});

test('combining: paid, then one box in storage; done twice makes one box', async () => {
  const ps = [put(), put(), put()]; const j = await ask('combine', ps); assert.equal(j.price_minor, 600); await care.paid(pi(j.id));
  await assert.rejects(care.combine(j.id, { weight_g: 0 }, boss), code(400)); assert.equal(db.parcel_jobs.get(j.id).status, 'paid');
  const r = await Promise.allSettled([care.combine(j.id, { weight_g: 3500 }, boss), care.combine(j.id, { weight_g: 3500 }, boss)]); assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  const box = db.parcels.get(db.parcel_jobs.get(j.id).box_id); assert.deepEqual(box.combined_from, ps.map((p) => p.id)); assert.equal(box.customer_id, A.id); assert.equal((await S.forCustomer(A)).find((x) => x.id === box.id).waiting, 'measure');
});

test('money that must go back goes back: wrong amount, late payment, admin refund, failed refund', async () => {
  const p = put(); const j = await ask('inspection', [p]);
  await care.paid(pi(j.id, { id: 'pi_low', amount_received: 1 })); assert.deepEqual(refunds(), ['pi_low']); assert.equal(db.parcel_jobs.get(j.id).status, 'pending_payment');
  await care.requestCancel(j.id, A); assert.equal(care.jobOf(db.parcels.get(p.id)), null); await care.paid(pi(j.id)); assert.equal(refunds().length, 2, 'paid after cancelling'); assert.equal(db.parcel_jobs.get(j.id).status, 'cancelled');
  const k = await ask('inspection', [p]); await care.paid(pi(k.id)); const asked = await care.requestCancel(k.id, A); assert.equal(asked.cancel_requested, true); assert.equal(asked.status, 'paid');
  await assert.rejects(care.addPhotos(k.id, [PNG], boss), /asked to cancel/); refundFails = true;
  await assert.rejects(care.refund(k.id, boss), code(502)); assert.equal(db.parcel_jobs.get(k.id).status, 'attention'); assert.ok(care.jobOf(db.parcels.get(p.id)));
  refundFails = false; calls = []; const two = await Promise.allSettled([care.refund(k.id, boss), care.refund(k.id, boss)]); assert.equal(two.filter((x) => x.status === 'fulfilled').length, 1);
  assert.equal(refunds().length, 1); assert.equal(db.parcel_jobs.get(k.id).status, 'refunded'); assert.equal(care.jobOf(db.parcels.get(p.id)), null);
  await assert.rejects(care.paid({ id: 'pi_x', metadata: { parcel_job_id: 'pjb_none' } }), /unknown/);
});

test('a missed webhook is found on return and before cancelling; unpaid requests end after a day', async () => {
  const cs = (j) => db.parcel_jobs.get(j.id).payment.checkout_id;
  const a = await ask('inspection', [put()]); intents[cs(a)] = pi(a.id); assert.equal((await care.view(a.id, A)).status, 'paid');
  const b = await ask('inspection', [put()]); intents[cs(b)] = pi(b.id); await assert.rejects(care.requestCancel(b.id, A), /just paid/); assert.equal(db.parcel_jobs.get(b.id).status, 'paid');
  const p = put(); const c = await ask('inspection', [p]); await care.tidy(); assert.equal(db.parcel_jobs.get(c.id).status, 'pending_payment');
  await care.tidy(Date.now() + 25 * 3600e3); assert.equal(db.parcel_jobs.get(c.id).status, 'cancelled'); assert.equal(care.jobOf(db.parcels.get(p.id)), null);
});

test('no payment page: nothing is held; a free service needs no payment; photos are deleted later', async () => {
  const p = put(); sessionFails = true; await assert.rejects(ask('inspection', [p]), code(502)); assert.equal(care.jobOf(db.parcels.get(p.id)), null);
  open({ inspection_minor: 0 }); calls = []; const j = await care.create({ service: 'inspection', parcel_ids: [p.id], price_minor: 0 }, A); assert.equal(j.status, 'paid'); assert.equal(calls.length, 0);
  await care.addPhotos(j.id, [PNG], boss); await care.decide(j.id, { ok: true, revision: 1 }, A);
  await care.tidy(Date.now() + 59 * 86400e3); assert.ok(care.customerPhoto(j.id, 0, A)); await care.tidy(Date.now() + 61 * 86400e3); assert.equal(care.customerPhoto(j.id, 0, A), null);
});

test('repacking rule: off changes nothing; on, a parcel is sent only in KINAN packaging', async () => {
  const p = put(); assert.equal((await S.forCustomer(A)).find((x) => x.id === p.id).can_ship, true);
  open({ repack_required: true }); const mine = async () => (await S.forCustomer(A)).find((x) => x.id === p.id);
  assert.equal((await mine()).waiting, 'repack'); await assert.rejects(S.shipmentFor({ stored_parcel: p.id }, A), /not repacked/); assert.throws(() => W.sendStored(p.id, { carrier: 'X', tracking: 'Y' }, boss), /Repack/);
  assert.throws(() => S.measure(p.id, SIZE, boss), /Repack/); assert.throws(() => S.measure(p.id, { ...SIZE, packaging: 'toString' }, boss), code(400));
  S.measure(p.id, { weight_g: 1300, length_cm: 30, width_cm: 20, height_cm: 10, packaging: 'box_s' }, boss); assert.equal((await mine()).can_ship, true);
  W.receive({ tracking: p.tracking, weight_g: 2000, update: true }, boss); assert.equal(db.parcels.get(p.id).packaging, null, 'weighed again: packed and measured again');
});

test('over HTTP: customers need an account, staff see no prices, only admins change them', async () => {
  const go = (p, token, body) => realFetch(`${base}${p}`, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const [a, c] = [A, C].map((u) => auth.createSession(u).token); const wh = auth.createSession(db.users.insert({ email: 'wh@example.test', role: 'warehouse', name: 'W', status: 'active' })).token;
  assert.equal((await go('/api/ship/services', null)).status, 401); assert.equal((await go('/api/ship/services', a)).status, 200);
  assert.equal((await go('/api/admin/ship/services', wh)).status, 403); assert.equal((await go('/api/admin/ship/services', a, { open: false })).status, 403);
  const j = await ask('inspection', [put()]); await care.paid(pi(j.id));
  assert.equal((await go(`/api/warehouse/services/${j.id}/photos`, a, { images: [PNG] })).status, 403); assert.equal((await go(`/api/warehouse/services/${j.id}/photos`, wh, { images: [PNG] })).status, 200);
  const img = await go(`/api/ship/services/${j.id}/photos/0`, a); assert.equal(img.headers.get('content-type'), 'image/png'); assert.equal((await go(`/api/ship/services/${j.id}/photos/0`, c)).status, 404); assert.equal((await go(`/api/ship/services/${j.id}/photos/0`, null)).status, 401);
  assert.equal((await go(`/api/ship/services/${j.id}`, c)).status, 404); assert.ok((await (await go('/api/warehouse/overview', wh)).json()).services.some((x) => x.id === j.id));
});

test('an account with paid work in progress cannot be deleted', async () => {
  const u = person('D'); const j = await ask('inspection', [put(u)], u); const { deletionCheck } = require('../src/services/account');
  assert.equal(deletionCheck(u).can_delete, true); await care.paid(pi(j.id)); assert.equal(deletionCheck(u).can_delete, false);
});
