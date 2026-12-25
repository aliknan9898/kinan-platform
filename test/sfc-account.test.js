'use strict';
// SFC account setup: distribution center, services per country, the public API provider and refused bookings. No network.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-account-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'SFC_DIVISION_ID', 'SFC_RATE_SERVICES']) delete process.env[k];
const SFC = { SFC_RATES_ENABLED: 'true', SFC_APP_KEY: 'k', SFC_API_TOKEN: 't', SFC_CUSTOMER_CODE: 'c', SFC_RATE_SERVICE: 'STEXPTH', SFC_HANDLING_CNY: '0,0,0', SFC_RATES_EU: 'true' };
Object.assign(process.env, SFC, { CNY_PER_SALE_UNIT: '8', CHARM_PRICES: '0' });
const { liveQuote, missingSettings } = require('../src/services/shipping/carriers/sfcRates');
const { probe } = require('../src/services/shipping/carriers/sfcCheck');
const script = require('../scripts/sfc-check');
const db = require('../src/db');
const shipping = require('../src/services/shipping/shipping');

const rate = (shiptypecode, totalfee, extra = {}) => ({ shiptypecode, totalfee, currency: 'RMB', deliverytime: '7-13', ...extra });
const answer = (...rates) => ({ ok: true, json: async () => ({ rates }) });
const infoOf = (o) => JSON.parse(o.body.get('parameter')).ratesRequestInfo;
const sku = { mp_sku_id: 'a', weight_kg: 0.5, length_cm: 20, width_cm: 15, height_cm: 10 };
const quote = async (country, over, rates) => {
  const seen = []; let info;
  const q = await liveQuote([{ listing_id: 'p', mp_sku_id: 'a', qty: 1 }], { postal_code: '10115' }, { country_code: country, mode: 'weight', fee: 9 }, {
    env: { ...SFC, ...over }, lookup: () => ({ status: 'active', skus: [sku] }), cnyRate: 8, onResult: (r) => seen.push(r),
    send: async (_, o) => { info = infoOf(o); return answer(...rates); }
  });
  return { q, info, result: seen[0] };
};

test('rates are asked at the distribution center of the account unless another one is set', async () => {
  assert.equal((await quote('DE', {}, [rate('STEXPTH', '82')])).info.divisionId, '17');
  assert.equal((await quote('DE', { SFC_DIVISION_ID: '1' }, [rate('STEXPTH', '82')])).info.divisionId, '1');
});

test('a country uses its own services in order, then the default service', async () => {
  const over = { SFC_RATE_SERVICES: 'DE:WWMGR|STXB, FR:WWMGR' };
  const all = [rate('STEXPTH', '80'), rate('STXB', '64'), rate('WWMGR', '56')];
  const chosen = async (cc, rates) => { const { q } = await quote(cc, over, rates); return [q.sfc_service, q.fee]; };
  assert.deepEqual(await chosen('DE', all), ['WWMGR', 7]);
  assert.deepEqual(await chosen('DE', all.slice(0, 2)), ['STXB', 8]);
  assert.deepEqual(await chosen('DE', [rate('WWMGR', '0'), rate('STEXPTH', '80')]), ['STEXPTH', 10], 'an unusable price is skipped');
  assert.deepEqual(await chosen('GB', all), ['STEXPTH', 10], 'other countries keep the default');
  assert.equal((await quote('DE', over, [rate('OTHER', '1')])).result.reason, 'service_unavailable');
});

test('a malformed country list keeps the zone price and is named to the team', async () => {
  for (const bad of ['DE=WWMGR', 'de:WWMGR', 'DE:', 'DE:A,DE:B', 'DE:A||B']) {
    assert.deepEqual(missingSettings({ ...SFC, SFC_RATE_SERVICES: bad }), ['SFC_RATE_SERVICES'], bad);
    const { q, info, result } = await quote('GB', { SFC_RATE_SERVICES: bad }, [rate('STEXPTH', '80')]);
    assert.equal(q.fee, 9); assert.equal(info, undefined); assert.equal(result.reason, 'not_configured');
  }
  assert.deepEqual(missingSettings({ ...SFC, SFC_RATE_SERVICES: ' ' }), []);
});

test('the order keeps the service it was priced with; the public quote does not show it', async (t) => {
  process.env.SFC_RATE_SERVICES = 'DE:WWMGR';
  t.after(() => { delete process.env.SFC_RATE_SERVICES; });
  t.mock.method(global, 'fetch', async () => answer(rate('STEXPTH', '80'), rate('WWMGR', '56')));
  const listing = db.listings.insert({ seller_id: require('../src/services/orders/buyforme').systemSeller().id, source: 'manual', fulfillment: 'warehouse',
    status: 'active', title: 'Mug', currency: 'usd', last_synced_at: Date.now(), images: [], skus: [{ ...sku, props: '', price: 30, stock: 9 }] });
  const items = [{ listing_id: listing.id, mp_sku_id: 'a', qty: 1 }];
  const address = { name: 'Test Buyer', phone: '+4930123456', line1: 'Test 1', city: 'Berlin', country_code: 'DE', postal_code: '10115' };
  assert.equal((await shipping.checkoutQuote(items, address)).sfc_service, 'WWMGR');
  const shown = await require('../src/services/shipping/shippingQuote').shippingQuote({ items, ...address });
  assert.equal(shown.carrier, 'SFC');
  assert.doesNotMatch(JSON.stringify(shown), /WWMGR|sfc_service/);
  const order = await require('../src/services/orders/orders').checkout({ id: 'b1' }, { items, shipping_address: address, currency: 'USD' });
  assert.equal(order.shipping_carrier, 'SFC');
  assert.equal(order.shipping_service, 'WWMGR');
});

test('the public API provider returns an SFC price', async (t) => {
  t.mock.method(global, 'fetch', async () => answer(rate('STEXPTH', '80')));
  const sfc = require('../src/publicApi/providers/shipping/shipAdapter').find((p) => p.id === 'sfc');
  assert.equal(sfc.ready(), true);
  const { mp_sku_id: _, ...parcel } = sku;
  const [row] = await sfc.quote({ from: { country: 'CN' }, to: { country: 'DE', postal_code: '10115', region: 'Berlin' }, parcels: [parcel] });
  assert.equal(row.carrier, 'SFC');
  assert.ok(row.cost_minor > 0);
  assert.deepEqual([row.days_min, row.days_max], [7, 13]);
});

test('both checks cover every configured service', async () => {
  const env = { ...SFC, SFC_RATE_SERVICES: 'DE:WWMGR' };
  const types = (codes) => codes.map((method_code) => ({ method_code }));
  const send = (codes) => async (_, o) => {
    const name = o.body.get('apiName');
    const body = name === 'getRates' ? { rates: [rate('STEXPTH', '80'), rate('WWMGR', '56')] } : types(codes);
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  };
  assert.equal((await probe(env, send(['STEXPTH']))).status, 'Configured service missing');
  assert.equal((await probe(env, send(['STEXPTH', 'WWMGR']))).status, 'Service listed');
  assert.deepEqual((await probe({ ...env, SFC_RATE_SERVICES: 'x' }, send([]))).missing, ['SFC_RATE_SERVICES']);
  const run = async (codes, over = {}) => { const out = []; const code = await script.run({ env: { ...env, ...over }, send: send(codes), print: (s) => out.push(s), only: ['DE'] }); return [code, out.join('\n')]; };
  const [ok, text] = await run(['STEXPTH', 'WWMGR']);
  assert.equal(ok, 0); assert.match(text, /division 17/); assert.match(text, /configured: WWMGR 56\.00/);
  const [bad, why] = await run(['STEXPTH']);
  assert.equal(bad, 1); assert.match(why, /WWMGR NOT in/);
  assert.equal((await run(['STEXPTH', 'WWMGR'], { SFC_RATE_SERVICES: 'x' }))[0], 1);
});

test('an SFC error sent with HTTP 200 is a refusal with its reason, not an accepted request', async (t) => {
  const { sfc } = require('../src/services/shipping/carriers/adapters');
  process.env.SFC_API_BASE_URL = 'https://sfc.invalid';
  t.after(() => { delete process.env.SFC_API_BASE_URL; });
  let body = { code: 500, msg: 'bad shipping method' };
  t.mock.method(global, 'fetch', async () => ({ ok: true, status: 200, text: async () => JSON.stringify(body) }));
  await assert.rejects(sfc.submitAsn({ items: [] }), (e) => e.code === 'CARRIER_REJECTED' && !e.retryable && /bad shipping method/.test(e.message));
  body = { code: 200, data: { asnCode: 'A1' } };
  assert.equal((await sfc.submitAsn({ items: [] })).reference, 'A1');
});

test('the price covers handling per unit and one box, rounded up', async () => {
  const price = async (qty, over) => (await liveQuote([{ listing_id: 'p', mp_sku_id: 'a', qty }], { postal_code: 'SW1A 1AA' }, { country_code: 'GB', mode: 'weight', fee: 9 }, {
    env: { ...SFC, SFC_HANDLING_CNY: '2, 0.5, 1', ...over }, lookup: () => ({ status: 'active', skus: [sku] }), cnyRate: 8, send: async () => answer(rate('STEXPTH', '80')) }));
  assert.equal((await price(1)).fee, 10.38); // (80 + 2 + 1) / 8 = 10.375
  assert.equal((await price(3)).fee, 10.5); // (80 + 2 + 2 × 0.5 + 1) / 8
  assert.equal((await price(1, { SFC_HANDLING_CNY: '0,0,0' })).fee, 10);
});

test('without handling costs live rates stay off and the team is told', async () => {
  for (const bad of [undefined, '', '2', '2,1', '2,-1,1', 'a,b,c']) {
    assert.deepEqual(missingSettings({ ...SFC, SFC_HANDLING_CNY: bad }), ['SFC_HANDLING_CNY']);
    const { q, info, result } = await quote('GB', { SFC_HANDLING_CNY: bad }, [rate('STEXPTH', '80')]);
    assert.equal(q.fee, 9); assert.equal(info, undefined); assert.equal(result.reason, 'not_configured');
  }
  assert.deepEqual((await probe({ ...SFC, SFC_HANDLING_CNY: '' }, async () => { throw new Error('no call'); })).missing, ['SFC_HANDLING_CNY']);
});

test('EU orders keep the own price until the VAT question is settled; it is not reported as a failure', async () => {
  for (const cc of ['DE', 'FR', 'IT', 'ES', 'MT', 'CY', 'GR']) {
    const { q, info, result } = await quote(cc, { SFC_RATES_EU: undefined }, [rate('STEXPTH', '80')]);
    assert.equal(q.fee, 9, cc); assert.equal(info, undefined); assert.equal(result, undefined);
  }
  assert.equal((await quote('GB', { SFC_RATES_EU: undefined }, [rate('STEXPTH', '80')])).q.carrier, 'SFC');
  assert.equal((await quote('DE', { SFC_RATES_EU: 'true' }, [rate('STEXPTH', '80')])).q.carrier, 'SFC');
});
