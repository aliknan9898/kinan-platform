// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Global carrier directory (/carriers), tracking-number detection and the EasyPost multi-carrier adapter.
   No network: fetch is stubbed for EasyPost; every key below is fake test data. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'carriers-dir-'));
for (const k of ['EASYPOST_API_KEY', 'EASYPOST_LABELS', 'TRACK17_API_KEY', 'DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT', 'ARAMEX_USERNAME', 'ARAMEX_PASSWORD', 'ARAMEX_ACCOUNT', 'ARAMEX_PIN', 'CARRIER_MOCK_MODE']) delete process.env[k];
Object.assign(process.env, { ADMIN_EMAIL: 'boss@x.com', ADMIN_PASSWORD: 'adminpass1', WAREHOUSE_NAME: 'WH', WAREHOUSE_CITY: 'Guangzhou', WAREHOUSE_DETAIL: 'road 1', WAREHOUSE_MOBILE: '138' });

const C = require('../src/services/carriers/catalog');
const EP = require('../src/services/carriers/easypost');
const couriers = require('../src/services/couriers');

const withEnv = async (vars, fn) => {
  const prev = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  try { return await fn(); } finally { for (const [k, v] of Object.entries(prev)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};
const realFetch = global.fetch;
const withFetch = async (impl, fn) => { global.fetch = impl; try { return await fn(); } finally { global.fetch = realFetch; } };
const reply = (j, status = 200) => ({ ok: status < 300, status, text: async () => JSON.stringify(j) });

const ORDER = {
  id: 'ord_test_0001abcd', currency: 'usd', subtotal: 40,
  shipping_address: { name: 'Test Buyer', line1: '1 Test Road', city: 'New York', state: 'NY', postal_code: '10001', country_code: 'US', phone: '+1 555 0100' },
  lines: [{ title: 'Lamp', qty: 2, price: 20, hs_code: '9405.40' }]
};

test('directory: unique keys, every carrier has a name in both languages, a website and an https tracking template', () => {
  assert.ok(C.CARRIERS.length >= 70, `only ${C.CARRIERS.length} carriers`);
  const keys = new Set();
  const regions = new Set(C.REGIONS.map((r) => r.key));
  for (const c of C.CARRIERS) {
    assert.ok(!keys.has(c.key), `duplicate ${c.key}`); keys.add(c.key);
    assert.ok(c.name && c.name_ar, c.key);
    assert.ok(regions.has(c.region), `${c.key} region ${c.region}`);
    assert.ok(C.TYPES[c.type], `${c.key} type ${c.type}`);
    assert.match(c.website, /^https:\/\//, c.key);
    assert.match(c.track, /^https:\/\/.*\{n\}/, c.key);
  }
  for (const k of ['dhl', 'fedex', 'ups', 'aramex', 'smsa', 'naqel', 'royal_mail', 'usps', 'china_post', 'cainiao', 'sfc', '4px', 'libya_post']) assert.ok(C.get(k), k);
});

test('detection: carrier formats and UPU S10 postal numbers', () => {
  const top = (n) => C.detect(n).candidates[0].key;
  assert.strictEqual(top('1Z999AA10123456784'), 'ups');
  assert.strictEqual(top('1z 999 aa1 0123456784'), 'ups', 'spaces and case are normalised');
  assert.strictEqual(top('SF1234567890123'), 'sf_express');
  assert.strictEqual(top('YT2412345678901234'), 'yunexpress');
  assert.strictEqual(top('LP00123456789012'), 'cainiao');
  // RR473124829GB: a valid S10 check digit → Royal Mail; same number with a wrong check digit is not treated as postal.
  assert.ok(C.s10Valid('47312482', 9));
  assert.strictEqual(top('RR473124829GB'), 'royal_mail');
  assert.strictEqual(top('RR473124829CN'), 'china_post');
  assert.strictEqual(top('RR473124829SA'), 'spl');
  assert.notStrictEqual(top('RR473124828GB'), 'royal_mail');
  // Ambiguous numeric numbers are never "high" confidence; the last candidate is always 17TRACK auto-detection.
  const num = C.detect('123456789012');
  assert.ok(num.candidates.filter((c) => c.reason === 'pattern').every((c) => c.confidence !== 'high'));
  assert.strictEqual(num.candidates.at(-1).key, 'auto');
  for (const c of num.candidates) assert.match(c.url, /^https:\/\//);
  // Junk input is refused, and the number is URL-encoded in links.
  assert.deepStrictEqual(C.detect('<script>'), { number: null, candidates: [] });
  assert.deepStrictEqual(C.detect('ab'), { number: null, candidates: [] });
  assert.strictEqual(C.trackingUrl('usps', '9400 1000 0000 0000 0000 00'), 'https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000');
  assert.strictEqual(C.trackingUrl('nope', 'AB12345'), 'https://t.17track.net/en#nums=AB12345');
});

test('existing courier links keep working and now reach the wider directory', () => {
  assert.match(couriers.trackingUrl('DHL', '1234567890'), /dhl\.com.*tracking-id=1234567890$/);
  assert.match(couriers.trackingUrl('Royal Mail', 'RR473124829GB'), /^https:\/\/www\.royalmail\.com\//);
  assert.match(couriers.trackingUrl('usps', '9400100000000000000000'), /usps\.com/);
  assert.match(couriers.trackingUrl('Unknown Co', 'X1234'), /17track/);
});

test('public list: filters, no regexes or internal flags, services reflect configured integrations', async () => {
  const all = C.list();
  assert.strictEqual(all.total, C.CARRIERS.length);
  const sample = all.carriers[0];
  assert.deepStrictEqual(Object.keys(sample).sort(), ['countries', 'key', 'name', 'name_ar', 'region', 'services', 'type', 'website']);
  assert.ok(all.carriers.every((c) => c.services.includes('tracking')));
  assert.ok(C.list({ region: 'mena' }).carriers.every((c) => c.region === 'mena'));
  assert.ok(C.list({ type: 'postal' }).carriers.every((c) => c.type === 'postal'));
  assert.deepStrictEqual(C.list({ q: 'سمسا' }).carriers.map((c) => c.key), ['smsa']);
  assert.ok(C.list({ q: 'LY' }).carriers.some((c) => c.key === 'libya_post'));
  assert.ok(!C.list().carriers.find((c) => c.key === 'fedex').services.includes('rates'), 'no EasyPost key → no FedEx rates');
  await withEnv({ EASYPOST_API_KEY: 'EZTK_fake_test_key' }, async () => {
    const fedex = C.list().carriers.find((c) => c.key === 'fedex');
    assert.deepStrictEqual(fedex.services, ['tracking', 'rates'], 'labels stay off without EASYPOST_LABELS=1');
    const ov = C.adminOverview();
    assert.ok(!JSON.stringify(ov).includes('EZTK_fake_test_key'), 'the overview never shows key values');
    assert.strictEqual(ov.integrations.find((i) => i.key === 'easypost').connected, true);
    assert.deepStrictEqual(ov.integrations.find((i) => i.key === 'dhl').missing, ['DHL_API_KEY', 'DHL_API_SECRET', 'DHL_ACCOUNT']);
  });
});

test('EasyPost: rates through couriers.rates, auth header, units, customs; no addresses in errors', async () => {
  const seen = [];
  await withEnv({ EASYPOST_API_KEY: 'EZTK_fake_test_key' }, () => withFetch(async (url, opts) => {
    const u = new URL(url); seen.push([u.pathname, opts.method]);
    assert.strictEqual(u.hostname, 'api.easypost.com');
    assert.strictEqual(opts.headers.Authorization, 'Basic ' + Buffer.from('EZTK_fake_test_key:').toString('base64'));
    const b = JSON.parse(opts.body).shipment;
    assert.strictEqual(b.to_address.country, 'US'); assert.strictEqual(b.from_address.country, 'CN');
    assert.strictEqual(b.parcel.weight, 70.55, '2 kg in ounces'); assert.strictEqual(b.parcel.length, 15.75, '40 cm in inches');
    assert.deepStrictEqual(b.options, { incoterm: 'DDP' });
    assert.deepStrictEqual(b.customs_info.customs_items.map((i) => [i.description, i.quantity, i.value, i.hs_tariff_number]), [['Lamp', 2, 40, '940540']]);
    return reply({ id: 'shp_abc123456', rates: [
      { id: 'rate_fedex000001', carrier: 'FedEx', service: 'INTERNATIONAL_ECONOMY', rate: '52.10', currency: 'USD', delivery_days: 5 },
      { id: 'rate_usps0000001', carrier: 'USPS', service: 'PriorityMailInternational', rate: '31.40', currency: 'USD', delivery_days: 8 },
      { id: 'bad id', carrier: 'X', service: 'Y', rate: '1', currency: 'USD' }
    ] });
  }, async () => {
    assert.strictEqual(couriers.status().easypost, true);
    const out = await couriers.rates(ORDER, { weight_g: 2000, length_cm: 40, width_cm: 30, height_cm: 15 });
    // USPS does not bill duties to the sender: on a customs route without a prepaid scheme it is left out (DDP only)
    assert.deepStrictEqual(out.rates.map((r) => [r.carrier, r.carrier_label, r.price, r.code, r.ddp]), [
      ['easypost', 'FedEx', 52.1, 'shp_abc123456|rate_fedex000001', true]
    ], 'DDP carriers only, malformed rate ids dropped');
    assert.deepStrictEqual(out.errors, ['USPS: left out — duties would be charged to the customer on delivery (not DDP)']);
    assert.strictEqual(out.incoterm, 'DDP');
  }));
  assert.deepStrictEqual(seen, [['/v2/shipments', 'POST']]);

  await withEnv({ EASYPOST_API_KEY: 'EZTK_fake_test_key' }, () => withFetch(async () => reply({ error: { message: 'Invalid address' } }, 422), async () => {
    const out = await couriers.rates(ORDER, { weight_g: 500 });
    assert.deepStrictEqual(out.rates, []);
    assert.deepStrictEqual(out.errors, ['EasyPost: Invalid address']);
  }));
});

test('EasyPost labels are off by default and buy only a well-formed rate', async () => {
  const buys = [];
  const fake = async (url, opts) => { buys.push([new URL(url).pathname, JSON.parse(opts.body)]); return reply({ tracking_code: '9400100000000000000000', selected_rate: { carrier: 'USPS', rate: '31.40' }, postage_label: { label_url: 'https://easypost-files.example/label.png' } }); };
  await withEnv({ EASYPOST_API_KEY: 'EZTK_fake_test_key', EASYPOST_LABELS: undefined }, () => withFetch(fake, async () => {
    await assert.rejects(couriers.label(ORDER, { carrier: 'easypost', code: 'shp_abc123456|rate_usps0000001' }, {}), (e) => e.status === 403);
  }));
  assert.deepStrictEqual(buys, [], 'nothing bought while labels are off');
  await withEnv({ EASYPOST_API_KEY: 'EZTK_fake_test_key', EASYPOST_LABELS: '1' }, () => withFetch(fake, async () => {
    await assert.rejects(couriers.label(ORDER, { carrier: 'easypost', code: '../shp_x|rate_y' }, {}), (e) => e.status === 400);
    const out = await couriers.label(ORDER, { carrier: 'easypost', code: 'shp_abc123456|rate_usps0000001', price: 31.4 }, {});
    assert.deepStrictEqual(out, { carrier: 'USPS', tracking: '9400100000000000000000', cost: 31.4, label: { type: 'url', url: 'https://easypost-files.example/label.png' } });
  }));
  assert.deepStrictEqual(buys, [['/v2/shipments/shp_abc123456/buy', { rate: { id: 'rate_usps0000001' } }]]);
  await assert.rejects(couriers.label(ORDER, { carrier: 'easypost', code: 'shp_abc123456|rate_usps0000001' }, {}), (e) => e.status === 400, 'no key → not connected');
});

test('HTTP: /carriers page, public directory and detection, admin-only overview', async () => {
  const auth = require('../src/auth');
  const { server } = require('../src/server');
  auth.bootstrapAdmin();
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await realFetch(`${base}/carriers`);
    assert.strictEqual(page.status, 200);
    const html = await page.text();
    assert.match(html, /<html lang="ar" dir="rtl">/);
    assert.match(html, /شركات الشحن/);
    assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);

    const list = await (await realFetch(`${base}/api/carriers?region=europe`)).json();
    assert.ok(list.carriers.length > 10 && list.carriers.every((c) => c.region === 'europe'));
    const det = await realFetch(`${base}/api/carriers/detect?number=1Z999AA10123456784`);
    assert.strictEqual(det.status, 200);
    assert.strictEqual((await det.json()).candidates[0].key, 'ups');
    assert.strictEqual((await realFetch(`${base}/api/carriers/detect?number=%3Cx%3E`)).status, 400);

    assert.strictEqual((await realFetch(`${base}/api/admin/carriers`)).status, 401);
    const login = await (await realFetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'boss@x.com', password: 'adminpass1' }) })).json();
    const ov = await realFetch(`${base}/api/admin/carriers`, { headers: { Authorization: `Bearer ${login.token}` } });
    assert.strictEqual(ov.status, 200);
    const body = await ov.json();
    assert.deepStrictEqual(body.integrations.map((i) => i.key), ['track17', 'easypost', 'dhl', 'aramex', 'consolidation']);
    assert.strictEqual(body.integrations.find((i) => i.key === 'consolidation').mode, 'MOCK');
  } finally { server.close(); }
});
