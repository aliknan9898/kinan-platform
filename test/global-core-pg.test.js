// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* KINAN global core on a real, isolated PostgreSQL (KINAN_TEST_PG=1, database and role "kinan_test"). Roamify is a local fake. */
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');

const RUN = process.env.KINAN_TEST_PG === '1';
Object.assign(process.env, { DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'kgpg-')), NODE_ENV: 'test', KINAN_GLOBAL_ENABLED: '1', ROAMIFY_AFFILIATE_TOKEN: 'fake', ROAMIFY_WEBHOOK_SECRET: 'whk', ADMIN_GOOGLE_EMAILS: 'admin-owner@kinan.test' });
delete process.env.ROAMIFY_PRICE_CURRENCY; delete process.env.ROAMIFY_ENV;

test('global core (PostgreSQL)', { skip: !RUN && 'set KINAN_TEST_PG=1 with a local kinan_test database' }, async (t) => {
  const pool = new (require('pg').Pool)({ user: 'kinan_test', database: 'kinan_test', host: process.env.KINAN_TEST_PG_HOST || '127.0.0.1' });
  const pg = require('../src/global/pg'); const down = fs.readFileSync(path.join(pg.DIR, '001_core.down.sql'), 'utf8');
  await pool.query(down); pg.setPool(pool);
  const db = require('../src/db'); const auth = require('../src/auth'); const offers = require('../src/global/catalog/offers');
  const { server } = require('../src/server');
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await pool.query(down); await pool.end(); });
  const n = async (sql, v) => Number((await pool.query(sql, v)).rows[0].n);

  const user = (role, owner) => { const u = db.users.insert({ email: `${role}${owner ? '-owner' : ''}@kinan.test`, role, status: 'active' }); return auth.createSession(u).token; };
  const owner = user('admin', true); const staff = user('admin', false); const buyer = user('buyer', false);
  const api = async (p, { method = 'GET', token, body, headers = {}, raw } = {}) => {
    const r = await fetch(base + p, { method, redirect: 'manual', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body || raw ? { 'content-type': 'application/json' } : {}), ...headers }, body: raw ?? (body ? JSON.stringify(body) : undefined) });
    const text = await r.text(); let json; try { json = JSON.parse(text); } catch { json = null; } return { status: r.status, body: json, headers: r.headers };
  };
  const LINK = 'https://www.getroamify.com/esim/x/?referrer=ACC1';
  const pk = (id, price, o) => ({ id, name: `Plan ${id}`, price, validity: 30, dataAmount: 5, dataUnit: 'GB', networks: ['Net'], link: LINK, ...o });
  const list = (countries) => async () => new Response(JSON.stringify({ status: 'success', data: { packages: countries.map(([countryCode, ...packages]) => ({ countryCode, region: 'local', packages })) } }));
  const FULL = [['TR', pk('a', 9.5), pk('b', 4)], ['IT', pk('c', 5)], ['SY', pk('d', 5)], ['EG', pk('e', 5)]];
  const search = async (from, to, headers) => (await api(`/api/global/v1/esim/offers?from=${from}&to=${to}`, { headers })).body;

  await t.test('the migration runs once, also when two processes start together, and refuses a changed file', async () => {
    const a = pg.ensureSchema(); pg.setPool(pool); await Promise.all([a, pg.ensureSchema()]); // two separate runs
    pg.setPool(pool); await pg.ensureSchema();
    assert.strictEqual(await n('SELECT count(*) AS n FROM kg_schema_migrations'), 1); assert.strictEqual(await n('SELECT count(*) AS n FROM kg_provider'), 1);
    const sum = (await pool.query('SELECT checksum FROM kg_schema_migrations')).rows[0].checksum;
    await pool.query("UPDATE kg_schema_migrations SET checksum = 'x'"); pg.setPool(pool); await assert.rejects(pg.ensureSchema(), /changed after it was applied/);
    await pool.query('UPDATE kg_schema_migrations SET checksum = $1', [sum]); pg.setPool(pool); await pg.ensureSchema();
  });

  await t.test('closed by default: only the owner opens it, with the agreement written down', async () => {
    assert.strictEqual((await search('MT', 'TR')).availability.reason, 'provider_disabled');
    const on = { status: 'active', contract_note: 'Roamify affiliate terms accepted by the owner (test)' };
    for (const [token, status] of [[undefined, 401], [buyer, 403], [staff, 403]]) assert.strictEqual((await api('/api/admin/global/providers/roamify', { method: 'POST', token, body: on })).status, status);
    assert.strictEqual((await api('/api/admin/global/providers/roamify', { method: 'POST', token: owner, body: { status: 'active' } })).status, 422);
    const r = await api('/api/admin/global/providers/roamify', { method: 'POST', token: owner, body: on }); assert.strictEqual(r.status, 200, JSON.stringify(r.body)); assert.ok(r.body.contract_confirmed_at); assert.strictEqual(r.body.version, 2);
    assert.strictEqual((await search('MT', 'TR')).availability.reason, 'legal_rule_missing');
  });

  await t.test('rules: owner only, checked, and a new version keeps the old one', async () => {
    const rule = { kind: 'legal', product_type: 'esim_data', country: '*', effect: 'review', reason: 'Not checked yet' };
    assert.strictEqual((await api('/api/admin/global/rules', { method: 'POST', token: staff, body: rule })).status, 403);
    for (const bad of [{ country: 'XX' }, { effect: 'yes' }, { reason: '' }, { product_type: 'flights' }, { kind: 'x' }]) assert.strictEqual((await api('/api/admin/global/rules', { method: 'POST', token: owner, body: { ...rule, ...bad } })).status, 422);
    assert.strictEqual((await api('/api/admin/global/rules', { method: 'POST', token: owner, body: rule })).status, 200);
    assert.strictEqual((await search('MT', 'TR')).availability.reason, 'legal_rule_review');
    await Promise.all([1, 2].map(() => api('/api/admin/global/rules', { method: 'POST', token: owner, body: { ...rule, effect: 'allow', reason: 'Checked for the test' } })));
    await api('/api/admin/global/rules', { method: 'POST', token: owner, body: { ...rule, country: 'EG', effect: 'deny', reason: 'Denied for the test' } });
    assert.strictEqual(await n('SELECT count(*) AS n FROM kg_rule'), 4); assert.strictEqual(await n("SELECT count(*) AS n FROM kg_rule WHERE superseded_at IS NULL AND country = '*'"), 1);
    assert.strictEqual((await search('MT', 'TR')).availability.reason, 'provider_country_unknown');
  });

  await t.test('offers: whole list or nothing, one refresh at a time', async () => {
    const both = await Promise.all([offers.refresh('roamify', { fetchFn: list(FULL) }), offers.refresh('roamify', { fetchFn: list(FULL) })]);
    assert.deepStrictEqual(both.map((x) => x.refreshed).sort(), [false, true]); const { rows: [first] } = await pool.query("SELECT id FROM kg_offer WHERE provider_ref = 'a'");
    await assert.rejects(offers.refresh('roamify', { force: true, fetchFn: list([]) }), /shrank/);
    await pool.query('UPDATE kg_provider SET last_refresh_started_at = NULL'); await assert.rejects(offers.refresh('roamify', { fetchFn: list([FULL[1]]) }), /from 5 to 1/);
    assert.strictEqual(await n('SELECT count(*) AS n FROM kg_offer WHERE active'), 5); assert.strictEqual(await n('SELECT consecutive_failures AS n FROM kg_provider'), 2);
    await offers.refresh('roamify', { force: true, fetchFn: list([['TR', pk('a', 8), pk('b', 4)], FULL[2], FULL[3]]) });
    assert.strictEqual(await n('SELECT consecutive_failures AS n FROM kg_provider'), 0);
    const { rows: [again] } = await pool.query("SELECT id, price_micros FROM kg_offer WHERE provider_ref = 'a'"); assert.strictEqual(again.id, first.id); assert.strictEqual(Number(again.price_micros), 8000000);
    assert.strictEqual((await search('MT', 'IT')).availability.reason, 'provider_does_not_offer');
  });

  await t.test('what a visitor sees', async () => {
    const d = await api('/api/global/v1/esim/destinations'); assert.deepStrictEqual(d.body.countries, ['EG', 'TR'], 'Syria is left out'); assert.strictEqual(d.body.home.length, 249);
    const s = await search('MT', 'TR'); assert.strictEqual(s.availability.status, 'AFFILIATE_ONLY'); assert.deepStrictEqual(s.offers.map((o) => o.name), ['Plan b', 'Plan a']);
    assert.strictEqual(s.offers[0].price, null, 'no price while its currency is unconfirmed'); assert.ok(!JSON.stringify(s).includes('referrer='));
    process.env.ROAMIFY_PRICE_CURRENCY = 'USD'; try { assert.deepStrictEqual((await search('MT', 'TR')).offers[1].price, { amount: '8.00', currency: 'USD' }); } finally { delete process.env.ROAMIFY_PRICE_CURRENCY; }
    for (const [from, to, h, status] of [['MT', 'SY', {}, 'RESTRICTED'], ['RU', 'TR', {}, 'RESTRICTED'], ['MT', 'EG', {}, 'RESTRICTED'], ['MT', 'TR', { 'cf-ipcountry': 'IR' }, 'RESTRICTED'], ['', 'TR', {}, 'MANUAL_REVIEW']]) { const x = await search(from, to, h); assert.strictEqual(x.availability.status, status); assert.deepStrictEqual(x.offers, []); }
    const page = await fetch(`${base}/esim`); assert.strictEqual(page.status, 200); assert.match(await page.text(), /KINAN eSIM/);
  });

  await t.test('decisions are recorded once a day with a counter and the rules used', async () => {
    const before = await n('SELECT count(*) AS n FROM kg_decision'); await search('DE', 'TR'); await search('DE', 'TR');
    assert.strictEqual(await n('SELECT count(*) AS n FROM kg_decision'), before + 1);
    const { decisions } = (await api('/api/admin/global/decisions?status=AFFILIATE_ONLY', { token: staff })).body; const x = decisions.find((y) => y.customer_country === 'DE');
    assert.strictEqual(x.hits, 2); assert.ok(x.steps.some((s) => s.step === 'legal' && s.rule)); assert.strictEqual((await api('/api/admin/global/decisions', { token: buyer })).status, 403);
  });

  await t.test('the buy button decides again, counts a click without personal data and uses the exact link', async () => {
    const [{ id }] = (await search('MT', 'TR')).offers; const go = (q, headers) => api(`/api/global/v1/esim/go/${id}${q}`, { headers });
    const r = await go('?from=MT'); assert.strictEqual(r.status, 302); assert.strictEqual(r.headers.get('location'), LINK); assert.strictEqual(r.headers.get('cache-control'), 'no-store');
    assert.strictEqual((await go('?from=SY')).headers.get('location'), '/esim?notice=unavailable'); assert.strictEqual((await go('')).headers.get('location'), '/esim?notice=unavailable');
    assert.strictEqual((await api('/api/global/v1/esim/go/eo_none?from=MT')).headers.get('location'), '/esim?notice=changed');
    assert.strictEqual(await n('SELECT count(*) AS n FROM kg_click'), 1);
    const cols = (await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'kg_click' ORDER BY ordinal_position")).rows.map((x) => x.column_name);
    assert.deepStrictEqual(cols, ['id', 'app', 'provider', 'offer_id', 'customer_country', 'use_country', 'decision_id', 'created_at']);
  });

  const T0 = 1800000000;
  const order = (id, status, commission, at = T0, o = {}) => JSON.stringify({ event_category: 'affiliate', event_type: 'order', data: { timestamp: at, commission_rate: 10, commission_amount: commission, order_data: { order_id: id, order_total: 19, order_currency: 'USD', order_status: status, ...o } } });
  const hook = (raw, secret = 'whk') => api('/webhooks/roamify', { method: 'POST', raw, headers: { 'x-roamify-signature': crypto.createHmac('sha256', secret).update(raw).digest('hex') } });
  const owed = (id) => n('SELECT coalesce(sum(e.amount_micros), 0) AS n FROM kg_commission_entry e JOIN kg_conversion v ON v.id = e.conversion_id WHERE v.provider_order_id = $1', [id]);
  const outcome = async (raw) => { const r = await hook(raw); assert.strictEqual(r.status, 200); return r.body.outcome; };

  await t.test('commission: repeats and late events never count twice', async () => {
    assert.strictEqual((await hook(order('R1', 'completed', 1.9), 'wrong')).status, 401); assert.strictEqual(await n('SELECT count(*) AS n FROM kg_provider_event'), 0);
    assert.strictEqual(await outcome(order('R1', 'pending', 1.9)), 'applied'); assert.strictEqual(await owed('R1'), 0);
    const done = order('R1', 'completed', 1.9, T0 + 10); const all = await Promise.all(Array.from({ length: 8 }, () => outcome(done)));
    assert.deepStrictEqual(all.sort(), ['applied', ...Array(7).fill('duplicate')]); assert.strictEqual(await owed('R1'), 1900000);
    assert.strictEqual(await outcome(order('R1', 'completed', 1.9, T0 + 20)), 'applied'); assert.strictEqual(await owed('R1'), 1900000, 'same facts, new event: no new entry');
    assert.strictEqual(await outcome(order('R1', 'pending', 1.9, T0 + 5)), 'out_of_order'); assert.strictEqual(await outcome(order('R1', 'pending', 1.9, T0 + 30)), 'out_of_order'); assert.strictEqual(await owed('R1'), 1900000);
    assert.strictEqual(await outcome(order('R1', 'completed', 1.5, T0 + 40)), 'applied'); assert.strictEqual(await owed('R1'), 1500000);
    assert.strictEqual(await outcome(order('R1', 'refunded', 1.5, T0 + 50)), 'applied'); assert.strictEqual(await owed('R1'), 0);
    assert.strictEqual(await outcome(order('R1', 'completed', 1.5, T0 + 60)), 'out_of_order'); assert.strictEqual(await owed('R1'), 0);
    assert.deepStrictEqual((await pool.query('SELECT kind, amount_micros::int AS a FROM kg_commission_entry ORDER BY id')).rows.map((x) => [x.kind, x.a]), [['accrual', 1900000], ['adjustment', -400000], ['reversal', -1500000]]);
  });

  await t.test('commission: two different first events for one order at the same moment', async () => {
    await Promise.all([outcome(order('R2', 'completed', 2, T0)), outcome(order('R2', 'completed', 2, T0 + 1))]);
    assert.strictEqual(await owed('R2'), 2000000); assert.strictEqual(await n("SELECT count(*) AS n FROM kg_conversion WHERE provider_order_id = 'R2'"), 1);
  });

  await t.test('commission: a failure in the middle saves nothing, and the retry counts once', async () => {
    const raw = order('R3', 'completed', 3); await pool.query("ALTER TABLE kg_commission_entry ADD CONSTRAINT kg_break CHECK (amount_micros <> 3000000)");
    assert.strictEqual((await hook(raw)).status, 500); assert.strictEqual(await n("SELECT count(*) AS n FROM kg_conversion WHERE provider_order_id = 'R3'"), 0); assert.strictEqual(await n("SELECT count(*) AS n FROM kg_provider_event WHERE provider_order_id = 'R3'"), 0);
    await pool.query('ALTER TABLE kg_commission_entry DROP CONSTRAINT kg_break'); assert.strictEqual(await outcome(raw), 'applied'); assert.strictEqual(await owed('R3'), 3000000);
  });

  await t.test('events that cannot be used are kept for the owner; other events are ignored', async () => {
    assert.strictEqual(await outcome(order('R3', 'completed', 3, T0 + 9, { order_currency: 'EUR' })), 'currency_changed'); assert.strictEqual(await owed('R3'), 3000000);
    assert.strictEqual(await outcome(order('R4', 'shipped', 3)), 'invalid_order_status'); assert.strictEqual(await outcome(JSON.stringify({ event_category: 'esim', event_type: 'usage', data: { iccid: '1' } })), 'ignored');
    const r = (await api('/api/admin/global/commission', { token: owner })).body;
    assert.deepStrictEqual(r.expected_commission, [{ provider: 'roamify', currency: 'USD', amount: '5.00' }]); assert.deepStrictEqual(r.clicks, [{ provider: 'roamify', country: 'TR', clicks: 1 }]);
    assert.deepStrictEqual(new Set(r.events_to_check.map((e) => e.outcome)), new Set(['currency_changed', 'invalid_order_status', 'out_of_order']));
    assert.strictEqual((await api('/api/admin/global/commission', { token: buyer })).status, 403);
  });

  await t.test('commission entries cannot be changed or removed', async () => {
    for (const sql of ['UPDATE kg_commission_entry SET amount_micros = 1', 'DELETE FROM kg_commission_entry', 'TRUNCATE kg_commission_entry']) await assert.rejects(pool.query(sql), /append-only/);
  });

  await t.test('suspending stops offers and sales at once; the rollback file removes every table', async () => {
    const [{ id }] = (await search('MT', 'TR')).offers; await api('/api/admin/global/providers/roamify', { method: 'POST', token: owner, body: { status: 'suspended' } });
    assert.strictEqual((await search('MT', 'TR')).availability.reason, 'provider_suspended'); assert.strictEqual((await api(`/api/global/v1/esim/go/${id}?from=MT`)).headers.get('location'), '/esim?notice=unavailable');
    const o = (await api('/api/admin/global/overview', { token: staff })).body; assert.strictEqual(o.providers[0].status, 'suspended'); assert.ok(!JSON.stringify(o).includes('whk'));
    await pool.query(down); assert.strictEqual(await n("SELECT count(*) AS n FROM information_schema.tables WHERE table_name LIKE 'kg\\_%'"), 0);
  });
});
