// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* KINAN global core without a database: availability decisions, the Roamify adapter, money, and the switch being off. */
const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'); const os = require('os'); const path = require('path'); const crypto = require('crypto');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kg-'));
for (const k of Object.keys(process.env)) if (/^(ROAMIFY|KINAN_GLOBAL)/.test(k)) delete process.env[k];

const { decide, STATUS } = require('../src/global/availability/engine');
const roamify = require('../src/global/providers/roamify/adapter');
const client = require('../src/global/providers/roamify/client');
const { check } = require('../src/global/providers/contract');
const { toMicros, format } = require('../src/global/money');
const { iso, CODES } = require('../src/global/countries');
const { RESTRICTED } = require('../src/countries');
const { APPS } = require('../src/global/apps/registry');

const NOW = new Date('2027-01-10T12:00:00Z'); const ago = (days) => new Date(NOW - days * 86400e3);
const provider = (o = {}) => ({ id: 'roamify', model: 'affiliate', status: 'active', version: 2, contract_confirmed_at: ago(3), last_refresh_ok_at: ago(0.1), consecutive_failures: 0, ...o });
const facts = (o = {}) => ({ provider: provider(o.provider), rules: o.rules || [{ id: 1, kind: 'legal', country: '*', effect: 'allow' }], coverage: 'coverage' in o ? o.coverage : { offered: true, confirmed_at: ago(1) } });
const ask = (req, f) => { const d = decide({ customerCountry: 'MT', useCountry: 'TR', ...req }, f || facts(), NOW); assert.ok(STATUS.includes(d.status)); return d; };
const is = (d, status, reason) => { assert.strictEqual(`${d.status}/${d.reason}`, `${status}/${reason}`); assert.strictEqual(d.offer, ['AVAILABLE', 'AFFILIATE_ONLY', 'RESELLER_ONLY'].includes(status)); };

test('an offer needs every step to pass, and each step is written down', () => {
  const d = ask(); is(d, 'AFFILIATE_ONLY', 'all_steps_passed');
  assert.deepStrictEqual(d.steps.map((s) => s.step), ['restricted_market', 'contract', 'legal', 'legal', 'payment_and_tax', 'provider_country', 'health']);
  assert.strictEqual(d.steps[1].provider_version, 2); assert.strictEqual(d.steps[2].rule, '1');
});

test('every restricted country is refused as home, destination or network, before anything else', () => {
  for (const [c] of RESTRICTED) for (const req of [{ customerCountry: c }, { useCountry: c }, { networkCountry: c }]) is(ask(req), 'RESTRICTED', 'restricted_market');
  is(ask({ customerCountry: 'sy' }, { provider: null }), 'RESTRICTED', 'restricted_market');
  is(ask({ networkCountry: 'T1' }), 'AFFILIATE_ONLY', 'all_steps_passed'); // unknown network: no refusal, and it grants nothing either
});

test('a missing or old fact never becomes an offer', () => {
  is(ask({ customerCountry: '' }), 'MANUAL_REVIEW', 'customer_country_unknown');
  is(ask({ useCountry: 'Turkey' }), 'MANUAL_REVIEW', 'use_country_unknown');
  is(ask({}, { provider: null }), 'MANUAL_REVIEW', 'provider_unknown');
  is(ask({}, facts({ provider: { contract_confirmed_at: null } })), 'MANUAL_REVIEW', 'contract_unconfirmed');
  is(ask({}, facts({ provider: { model: 'other' } })), 'MANUAL_REVIEW', 'model_unknown');
  is(ask({}, facts({ rules: [] })), 'MANUAL_REVIEW', 'legal_rule_missing');
  is(ask({}, facts({ coverage: null })), 'MANUAL_REVIEW', 'provider_country_unknown');
  is(ask({}, facts({ coverage: { offered: true, confirmed_at: ago(8) } })), 'MANUAL_REVIEW', 'provider_country_outdated');
  is(ask({}, facts({ coverage: { offered: true, confirmed_at: 'x' } })), 'MANUAL_REVIEW', 'provider_country_outdated');
  is(ask({}, facts({ provider: { last_refresh_ok_at: null } })), 'MANUAL_REVIEW', 'provider_never_reached');
});

test('provider switched off, suspended, down or not selling there', () => {
  is(ask({}, facts({ provider: { status: 'disabled' } })), 'TEMPORARILY_UNAVAILABLE', 'provider_disabled');
  is(ask({}, facts({ provider: { status: 'suspended' } })), 'TEMPORARILY_UNAVAILABLE', 'provider_suspended');
  is(ask({}, facts({ provider: { consecutive_failures: 3 } })), 'TEMPORARILY_UNAVAILABLE', 'provider_down');
  is(ask({}, facts({ coverage: { offered: false, confirmed_at: ago(1) } })), 'TEMPORARILY_UNAVAILABLE', 'provider_does_not_offer');
});

test('a country rule beats the worldwide one, at home and at the destination; Ukraine needs its own', () => {
  const all = { id: 1, kind: 'legal', country: '*', effect: 'allow' };
  const deny = facts({ rules: [all, { id: 2, kind: 'legal', country: 'TR', effect: 'deny' }] });
  is(ask({}, deny), 'RESTRICTED', 'legal_rule_denies'); is(ask({ customerCountry: 'TR', useCountry: 'MT' }, deny), 'RESTRICTED', 'legal_rule_denies');
  is(ask({}, facts({ rules: [all, { id: 3, kind: 'legal', country: 'MT', effect: 'review' }] })), 'MANUAL_REVIEW', 'legal_rule_review');
  is(ask({ useCountry: 'UA' }), 'MANUAL_REVIEW', 'legal_rule_missing');
  is(ask({ useCountry: 'UA' }, facts({ rules: [all, { id: 4, kind: 'legal', country: 'UA', effect: 'allow' }] })), 'AFFILIATE_ONLY', 'all_steps_passed');
});

test('when KINAN is the seller, payment and tax rules are needed too', () => {
  const rule = (kind, id) => ({ id, kind, country: '*', effect: 'allow' });
  is(ask({}, facts({ provider: { model: 'reseller' } })), 'MANUAL_REVIEW', 'payment_rule_missing');
  is(ask({}, facts({ provider: { model: 'reseller' }, rules: [rule('legal', 1), rule('payment', 2)] })), 'MANUAL_REVIEW', 'tax_rule_missing');
  is(ask({}, facts({ provider: { model: 'reseller' }, rules: [rule('legal', 1), rule('payment', 2), rule('tax', 3)] })), 'RESELLER_ONLY', 'all_steps_passed');
  is(ask({}, facts({ provider: { model: 'direct' }, rules: [rule('legal', 1), rule('payment', 2), rule('tax', 3)] })), 'AVAILABLE', 'all_steps_passed');
});

test('country codes and amounts', () => {
  assert.strictEqual(CODES.size, 249); for (const [c] of RESTRICTED) assert.ok(CODES.has(c), c);
  assert.strictEqual(iso(' mt '), 'MT'); for (const v of ['UK', 'XK', 'ZZ', 'Malta', '', null, {}]) assert.strictEqual(iso(v), null);
  assert.strictEqual(toMicros(1.9), 1900000); assert.strictEqual(toMicros(19.99 * 0.1), 1999000); assert.strictEqual(toMicros(0), 0);
  for (const v of ['1.9', -1, NaN, Infinity, null, 2e9]) assert.strictEqual(toMicros(v), null);
  assert.deepStrictEqual([format(1900000), format('1999000'), format(-1234567), format(0), format(5000000)], ['1.90', '1.999', '-1.234567', '0.00', '5.00']);
});

const LINK = 'https://www.getroamify.com/esim/turkey/?referrer=ACC1&utm_source=kinan&discount_code=K5';
const pkg = (o = {}) => ({ id: 'tr-1', name: 'Turkey 5GB', price: 9.5, validity: 30, dataAmount: 5, dataUnit: 'GB', isUnlimited: false, withKyc: false, withTopUp: true, withHotspot: true, networks: ['Turkcell'], link: LINK, ...o });
const group = (packages, o = {}) => ({ id: 1, countryName: 'Turkey', countryCode: 'TR', region: 'local', packages, ...o });

test('Roamify packages: only complete local plans with KINAN’s own Roamify link become offers', () => {
  const bad = ['http://www.getroamify.com/?referrer=A', 'https://evil.example/?referrer=A', 'https://www.getroamify.com.evil.example/?referrer=A', 'https://www.getroamify.com@evil.example/?referrer=A', 'https://www.getroamify.com/esim/', `${LINK}\r\nX: 1`, 'javascript:alert(1)', null];
  const { offers, skipped } = roamify.toOffers([
    group([pkg(), pkg({ id: 7, isUnlimited: true, dataAmount: -1 }), pkg({ price: '9' }), pkg({ validity: 0 }), pkg({ name: ' ' }), ...bad.map((link, i) => pkg({ id: `x${i}`, link }))]),
    group([pkg()], { region: 'global', countryCode: 'GLOBAL' }), group([pkg()], { countryCode: 'XX' }), null
  ]);
  assert.deepStrictEqual(offers.map((o) => [o.provider_ref, o.country, o.price_micros, o.link]), [['tr-1', 'TR', 9500000, LINK], ['7', 'TR', 9500000, LINK]]);
  assert.deepStrictEqual(skipped, { not_local: 1, bad_country: 1, bad_package: 3 + bad.length });
  assert.strictEqual(offers[1].details.data_amount, null); assert.strictEqual(offers[1].details.unlimited, true);
  assert.strictEqual(roamify.toOffers([group([pkg()])]).offers[0].id, offers[0].id, 'the id stays the same on every refresh');
});

test('Roamify client: documented hosts only, no token no call, and no secret in an error', async () => {
  await assert.rejects(client.packages({ fetchFn: () => assert.fail('must not call') }), /not configured/);
  process.env.ROAMIFY_AFFILIATE_TOKEN = 'test-token-value';
  try {
    const calls = []; const answer = (body, status = 200) => async (u, o) => { calls.push([u, o]); return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }); };
    await client.packages({ fetchFn: answer({ status: 'success', data: { packages: [] } }) });
    assert.strictEqual(calls[0][0], 'https://api-dev.getroamify.com/api/esim/affiliate/packages'); assert.strictEqual(calls[0][1].redirect, 'error');
    process.env.ROAMIFY_ENV = 'live'; await client.packages({ fetchFn: answer({ status: 'success', data: { packages: [] } }) });
    assert.strictEqual(calls[1][0], 'https://api.getroamify.com/api/esim/affiliate/packages');
    for (const fetchFn of [answer({ status: 'failed', message: 'x' }, 401), answer('oops', 500), answer('<html>'), answer({ status: 'success', data: {} }), async () => { throw new Error('test-token-value'); }]) {
      await assert.rejects(client.packages({ fetchFn }), (e) => e.status === 502 && !e.message.includes('test-token-value'));
    }
  } finally { delete process.env.ROAMIFY_AFFILIATE_TOKEN; delete process.env.ROAMIFY_ENV; }
});

test('Roamify webhook: signature and payload checks', () => {
  const body = JSON.stringify({ event_category: 'affiliate', event_type: 'order' }); const sig = (s) => crypto.createHmac('sha256', s).update(body).digest('hex');
  assert.strictEqual(roamify.verifyEvent(body, { 'x-roamify-signature': sig('') }), false, 'no secret: nothing is accepted');
  process.env.ROAMIFY_WEBHOOK_SECRET = 'whk';
  try {
    assert.strictEqual(roamify.verifyEvent(body, { 'x-roamify-signature': sig('whk') }), true);
    for (const s of [sig('other'), '', 'zz', undefined]) assert.strictEqual(roamify.verifyEvent(body, { 'x-roamify-signature': s }), false);
    assert.strictEqual(roamify.verifyEvent(`${body} `, { 'x-roamify-signature': sig('whk') }), false);
  } finally { delete process.env.ROAMIFY_WEBHOOK_SECRET; }
  const event = (d = {}, o = {}) => ({ event_category: 'affiliate', event_type: 'order', data: { timestamp: 1800000000, commission_rate: 10, commission_amount: 1.9, ...d, order_data: { order_id: 'R1', order_total: 19, order_currency: 'USD', order_status: 'completed', ...o } } });
  assert.strictEqual(roamify.parseConversion(event()).conversion.commission_micros, 1900000);
  for (const [e, invalid] of [[event({}, { order_id: '' }), 'order_id'], [event({}, { order_status: 'paid' }), 'order_status'], [event({}, { order_currency: '$' }), 'order_currency'], [event({ commission_amount: '1.9' }), 'commission_amount'], [event({ timestamp: 'x' }), 'timestamp']]) assert.strictEqual(roamify.parseConversion(e).invalid, invalid);
  assert.deepStrictEqual(roamify.parseConversion({ event_category: 'esim', event_type: 'usage' }), { type: 'esim/usage', conversion: null });
  assert.strictEqual(roamify.parseConversion(null).conversion, null);
});

test('adapters state how sure each capability is, and the registry claims nothing as live', () => {
  assert.throws(() => check({ ...roamify, verifyEvent: null }), /verifyEvent/); assert.throws(() => check({ ...roamify, capabilities: { x: { certainty: 'sure', note: 'y' } } }), /certainty/);
  assert.strictEqual(roamify.capabilities.click_matching.certainty, 'unconfirmed'); assert.strictEqual(roamify.priceCurrency(), null);
  assert.strictEqual(new Set(APPS.map((a) => a.id)).size, 12); assert.deepStrictEqual(APPS.filter((a) => a.status !== 'planned').map((a) => a.id), ['esim']); assert.ok(!APPS.some((a) => a.status === 'live'));
});

test('switched off: every address answers 404 and the database is never touched', async (t) => {
  const pg = require('../src/global/pg'); pg.setPool({ connect: () => assert.fail('no connection'), query: () => assert.fail('no query') });
  const { server } = require('../src/server'); const { routes } = require('../src/http/router');
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => { server.close(); pg.setPool(null); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const paths = routes.filter((x) => x.roles === null && x.pattern.startsWith('/api/global/')).map((x) => [x.method, x.pattern.replace(':id', 'x')]); assert.strictEqual(paths.length, 4);
  for (const [method, p] of [...paths, ['GET', '/esim'], ['POST', '/webhooks/roamify']]) assert.strictEqual((await fetch(base + p, { method, redirect: 'manual' })).status, 404, p);
  const admin = routes.filter((x) => x.pattern.startsWith('/api/admin/global/')); assert.strictEqual(admin.length, 6);
  for (const a of admin) assert.strictEqual((await fetch(base + a.pattern.replace(':id', 'roamify'), { method: a.method })).status, 401, a.pattern);
});

test('the eSIM page: Arabic for every label, the seller and the commission named, no secrets', () => {
  const html = fs.readFileSync(path.join(__dirname, '../public/esim.html'), 'utf8');
  const arabic = html.slice(html.indexOf('const AR = {'), html.indexOf('const UI = {'));
  for (const [, k] of html.matchAll(/data-t="(\w+)"/g)) assert.match(arabic, new RegExp(`\\b${k}: '[^']*[\\u0600-\\u06ff]`), k);
  const block = (l) => [...html.slice(html.indexOf(`    ${l}: {\n      choose`)).split('\n    }')[0].matchAll(/(\w+): (?='|\()/g)].map((m) => m[1]);
  assert.deepStrictEqual(block('ar'), block('en')); assert.ok(block('en').length > 15);
  assert.match(html, /KINAN earns a commission/); assert.match(html, /rel="sponsored nofollow noopener"/);
});
