'use strict';
// SFC warehouse: announcing goods, inspection results and add-on work such as repacking. SFC is stubbed.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-jobs-'));
for (const k of Object.keys(process.env)) if (/^(SFC_|NSS_|STRIPE_|TELEGRAM_|BREVO_|DATABASE_URL)/.test(k)) delete process.env[k];
const ON = { SFC_WMS_URL: 'https://sfc.invalid/svc', SFC_WMS_CUSTOMER_ID: 'Y0000', SFC_WMS_APP_TOKEN: 'tok-secret', SFC_WMS_APP_KEY: 'key-secret', SFC_WMS_WAREHOUSE_ID: '4', SFC_WMS_WRITES: 'true' };
Object.assign(process.env, ON, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', CNY_PER_SALE_UNIT: '8' });
const db = require('../src/db');
const auth = require('../src/auth');
const F = require('../src/services/shipping/sfcFulfil');
const { server } = require('../src/server');

const seller = require('../src/services/orders/buyforme').systemSeller();
const realFetch = global.fetch;
let calls = []; let answer = {}; let base;
const ok = (x = '') => `<ask>Success</ask>${x}`;
global.fetch = async (url, o) => {
  if (!String(url).startsWith('https://sfc.invalid')) { if (String(url).startsWith(base || 'x:')) return realFetch(url, o); throw new Error('no network'); }
  const op = /CffSvc\/(\w+)"$/.exec(o.headers.SOAPAction)[1]; calls.push({ op, body: o.body });
  const a = typeof answer[op] === 'function' ? answer[op](o.body) : answer[op];
  if (a instanceof Error) throw a;
  return { ok: true, status: 200, text: async () => `<E:Envelope><E:Body><n:${op}Response>${a || ok()}</n:${op}Response></E:Body></E:Envelope>` };
};
const count = (op) => calls.filter((c) => c.op === op).length;
const lost = () => new DOMException('x', 'TimeoutError');
const alerts = (id) => db.admin_notifications.all((n) => n.key === `sfc_job:${id}`);
let mug; let bare;
const goods = (x = {}) => ({ listing_id: mug.id, items: [{ option: 'a', qty: 10 }, { option: 'b', qty: 0 }], tracking: 'YT 100', inspect: true, ...x });
const work = (x = {}) => ({ listing_id: mug.id, items: [{ option: 'a', qty: 5 }], service_id: 7, note: 'Remove supplier box', ...x });

test.before(async () => {
  auth.bootstrapAdmin(); await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`;
  const make = (title) => db.listings.insert({ seller_id: seller.id, source: 'manual', fulfillment: 'warehouse', status: 'active', title, category: 'home', currency: 'usd', images: [], last_synced_at: Date.now(),
    weight_kg: 0.3, length_cm: 10, width_cm: 9, height_cm: 8, skus: [{ mp_sku_id: 'a', props: 'Blue', price: 20 }, { mp_sku_id: 'b', props: 'Red', price: 20 }] });
  mug = make('Ceramic mug'); bare = make('Glass vase'); F.add(mug.id); F.add(bare.id); await F.register(mug.id);
});
test.beforeEach(() => { calls = []; answer = { createASN: ok('<ASNCode>ASN1</ASNCode>'), createSpecialProject: ok('<SPCode>SP1</SPCode>'), listSpecialProject: ok('<data><pocId>7</pocId><pocValue>Repacking</pocValue></data>') }; });
test.after(() => server.close());

test('goods are announced once, with their labels, tracking and inspection', async () => {
  for (const [bad, re] of [[{ items: [] }, /at least one option/], [{ items: [{ option: 'a', qty: 1.5 }] }, /whole numbers/], [{ items: [{ option: 'z', qty: 1 }] }, /not found/], [{ note: 'x'.repeat(33) }, /32/], [{ listing_id: bare.id }, /Register this product/]]) {
    await assert.rejects(F.announce(goods(bad)), re);
  }
  assert.equal(calls.length, 0);
  const [j] = (await F.announce(goods())).inbound;
  assert.deepEqual([j.state, j.code, j.tracking, j.items.length], ['sent', 'ASN1', 'YT100', 1]);
  assert.match(calls[0].body, new RegExp(`<referenceNo>${j.reference}</referenceNo><trackingNumber>YT100<.*<sku>${j.items[0].sku}</sku><quantity>10</quantity>.*<asnIsQualityControl>1<`));
  assert.ok(j.reference.length <= 32);
  await assert.rejects(F.announce(goods()), /already announced/);
  assert.equal(count('createASN'), 1);
});

test('the inspection result arrives by itself, faulty units are reported once and a finished parcel is left alone', async () => {
  const j = F.overview().inbound[0];
  const status = (n, failed) => ok(`<data><AsnCode>ASN1</AsnCode><refCode>${j.reference}</refCode><AsnStatu>${n}</AsnStatu><QCDetail><statu>4</statu><sku>S</sku><QCCode>Q</QCCode><quantity>10</quantity><problemQuantity>${failed}</problemQuantity><putawayQuantity>${10 - failed}</putawayQuantity></QCDetail></data>`);
  answer.getAsnInfo = status(4, 2); await F.tick(); await F.tick();
  let x = F.overview().inbound[0];
  assert.deepEqual([x.warehouse_status, x.closed, x.inspections[0].received, x.inspections[0].failed, x.inspections[0].passed], ['processing', false, 10, 2, 8]);
  assert.equal(alerts(j.id)[0].count, 1);
  answer.getAsnInfo = status(6, 2); await F.tick(); calls = []; await F.tick();
  x = F.overview().inbound[0]; assert.equal(x.closed, true); assert.equal(count('getAsnInfo'), 0);
});

test('repacking is requested with a listed service and the fee appears later', async () => {
  await assert.rejects(F.requestWork(work({ note: ' ' })), /Write what/); await assert.rejects(F.requestWork(work({ service_id: 9 })), /Choose a service/);
  const [j] = (await F.requestWork(work())).services;
  assert.deepEqual([j.state, j.code, j.service, j.fee ?? null], ['sent', 'SP1', 'Repacking', null]);
  assert.match(calls.find((c) => c.op === 'createSpecialProject').body, /<pocId>7<\/pocId><note>Remove supplier box<\/note><quantity>5</);
  answer.getSpecialProjectByCode = ok(`<data><SPCode>SP1</SPCode><RefCode>${j.reference}</RefCode><statu>2</statu><serviceFee>32.5</serviceFee><currencyCode>RMB</currencyCode></data>`);
  await F.syncJob(j.id); await F.syncJob(j.id);
  const x = F.overview().services[0]; assert.deepEqual([x.warehouse_status, x.fee, x.currency], ['pending_review', 32.5, 'RMB']);
  assert.equal(alerts(j.id)[0].count, 1);
});

test('a refusal leaves nothing behind; an unclear answer must be checked by a person', async () => {
  const before = F.overview().inbound.length;
  answer.createASN = '<ask>Error</ask><message>unknown SKU tok-secret</message>';
  await assert.rejects(F.announce(goods({ tracking: 'T2' })), (e) => /unknown SKU/.test(e.message) && !/tok-secret/.test(e.message));
  assert.equal(F.overview().inbound.length, before);
  answer.createASN = lost();
  await assert.rejects(F.announce(goods({ tracking: 'T2' })), /may have been accepted/);
  const j = F.overview().inbound[0]; assert.equal(j.state, 'unconfirmed');
  await assert.rejects(F.announce(goods({ tracking: 'T2' })), /already announced/, 'the same parcel cannot be sent again meanwhile');
  answer.getAsnInfo = ok('<data><AsnCode>ASN9</AsnCode><refCode>other</refCode><AsnStatu>2</AsnStatu></data>');
  await assert.rejects(F.resolveJob(j.id, 'ASN9'), /another reference/);
  answer.getAsnInfo = ok(`<data><AsnCode>ASN2</AsnCode><refCode>${j.reference}</refCode><AsnStatu>2</AsnStatu></data>`);
  await F.resolveJob(j.id, 'ASN2');
  assert.deepEqual([F.overview().inbound[0].state, F.overview().inbound[0].warehouse_status], ['sent', 'awaiting_arrival']);
  answer.createSpecialProject = lost(); await assert.rejects(F.requestWork(work()));
  const n = F.overview().services.length; await F.resolveJob(F.overview().services[0].id, null); assert.equal(F.overview().services.length, n - 1);
});

test('an interrupted attempt is not taken for "never sent"', async () => {
  const s = db.settings.get('set_sfc_jobs'); const id = s.list[0].id;
  db.settings.update('set_sfc_jobs', { list: s.list.map((j) => (j.id === id ? { ...j, state: 'sending', updated_at: Date.now() - 3600e3 } : j)) });
  await F.tick(); assert.equal(F.overview().inbound.find((j) => j.id === id).state, 'unconfirmed');
});

test('nothing is sent while SFC is not connected, and only admins may ask', async () => {
  delete process.env.SFC_WMS_WRITES;
  await assert.rejects(F.announce(goods({ tracking: 'T3' })), /not connected/); await assert.rejects(F.requestWork(work()), /not connected/); await assert.rejects(F.serviceList(), /not connected/);
  assert.equal(calls.length, 0); process.env.SFC_WMS_WRITES = 'true';
  const staff = auth.createSession(db.users.insert({ email: 'wh@x.com', role: 'warehouse', name: 'W', status: 'active' })).token;
  const boss = (await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json()).token;
  const go = (p, token, body) => realFetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
  for (const [p, b] of [['inbound', goods()], ['work', work()], ['jobs/x', { action: 'sync' }], ['services']]) assert.equal((await go(`/api/admin/sfc/${p}`, staff, b)).status, 403);
  assert.deepEqual((await (await go('/api/admin/sfc/services', boss)).json()).services.map((x) => x.id), [7]);
  const r = await go('/api/admin/sfc/inbound', boss, goods({ tracking: 'T4' })); assert.equal(r.status, 200); assert.doesNotMatch(await r.text(), /secret|sent_by/);
  assert.equal((await go('/api/admin/sfc/jobs/nope', boss, { action: 'sync' })).status, 404);
});
