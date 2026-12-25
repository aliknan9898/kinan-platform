'use strict';
// Loss guard for warehouse items, visible SFC failures, combined-box settlement and the read-only SFC check. No network.
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.DATA_DIR = require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'sfc-safe-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN', 'SFC_APP_KEY', 'SFC_API_TOKEN', 'SFC_CUSTOMER_CODE', 'SFC_RATE_SERVICE']) delete process.env[k];
Object.assign(process.env, { CNY_PER_SALE_UNIT: '5', CHARM_PRICES: '0', SFC_RATES_ENABLED: 'true' });
const db = require('../src/db');
const shipping = require('../src/services/shipping/shipping');
const warehouse = require('../src/services/shipping/warehouse');
const orders = require('../src/services/orders/orders');
const landed = require('../src/services/money/landed');
const { liveQuote } = require('../src/services/shipping/carriers/sfcRates');
const check = require('../scripts/sfc-check');

const seller = require('../src/services/orders/buyforme').systemSeller();
const address = { name: 'Test Buyer', phone: '+442071234567', line1: 'Test Road', city: 'London', country_code: 'GB', postal_code: 'SW1A 1AA' };
const SFC = { SFC_APP_KEY: 'key+secret', SFC_API_TOKEN: 'token&secret', SFC_CUSTOMER_CODE: 'CUST9', SFC_RATE_SERVICE: 'TEST', SFC_HANDLING_CNY: '0,0,0' };
const product = (price, cost_cny, extra = {}) => db.listings.insert({ seller_id: seller.id, source: 'manual', fulfillment: 'warehouse', status: 'active', title: 'Mug',
  currency: 'usd', last_synced_at: Date.now(), images: [], skus: [{ mp_sku_id: 'a', props: '', price, stock: 9, cost_cny }], ...extra });
const line = (l, qty = 1) => ({ listing_id: l.id, mp_sku_id: 'a', qty });
const buy = (l, qty) => orders.checkout({ id: 'b1' }, { items: [line(l, qty)], shipping_address: address, currency: 'USD' });
const alerts = (reason) => db.admin_notifications.all((n) => n.key === `sfc_rates:${reason}`);

test('a warehouse item bought by Kinan is never sold below its cost', async () => {
  const before = db.orders.all().length;
  await assert.rejects(buy(product(2, 300)), (e) => e.status === 409);
  assert.equal(db.orders.all().length, before, 'no order is stored');
  assert.equal((await buy(product(80, 300))).status, 'pending_payment');
  assert.equal((await buy(product(12, null))).status, 'pending_payment', 'an unknown cost keeps the previous behaviour');
});

test('the warehouse floor covers card fees and shares the fixed fee between units', () => {
  const l = product(1, 50); // cost 10
  const ln = (price, qty) => ({ ...line(l, qty), price, cost_cny: 50, manual: true });
  assert.equal(landed.guard([ln(10.78, 1)], 'GB')[0].need, 10.79); // (10 + 0.35) / 0.96
  assert.equal(landed.guard([ln(10.79, 1)], 'GB').length, 0);
  assert.equal(landed.guard([ln(10.46, 10)], 'GB').length, 0); // (10 + 0.035) / 0.96
  // a seller who pays Taobao from their own account sets their own price
  assert.equal(landed.guard([{ ...ln(1, 1), manual: false }], 'GB').length, 0);
});

test('missing SFC settings are named to the team once, and the customer keeps the zone price', async () => {
  const items = [line(product(20, 50))];
  const q = await shipping.checkoutQuote(items, address);
  await shipping.checkoutQuote(items, address);
  assert.equal(q.carrier, undefined);
  assert.equal(q.fee, shipping.quote(items, 'GB').fee);
  const [a, ...more] = alerts('not_configured');
  assert.equal(more.length, 0);
  assert.equal(a.count, 1, 'repeated quotes do not repeat the alert');
  assert.match(a.message, /SFC_APP_KEY, SFC_API_TOKEN/);
  assert.ok(require('../src/config').configProblems().some((p) => /SFC_APP_KEY \+ SFC_API_TOKEN/.test(p)), 'also reported at start-up');
});

test('an SFC refusal is reported without its text, and closes when SFC answers again', async (t) => {
  Object.assign(process.env, SFC);
  t.after(() => { for (const k of Object.keys(SFC)) delete process.env[k]; });
  const items = [line(product(20, 50, { weight_kg: 0.4, length_cm: 10, width_cm: 10, height_cm: 10 }))];
  let body = { code: 500, msg: `bad token ${SFC.SFC_API_TOKEN}` };
  t.mock.method(global, 'fetch', async () => ({ ok: true, json: async () => body }));
  const warn = t.mock.method(console, 'warn', () => {});
  assert.equal((await shipping.checkoutQuote(items, address)).carrier, undefined);
  assert.equal(alerts('api_error').length, 1);
  assert.doesNotMatch(JSON.stringify([alerts('api_error'), warn.mock.calls.map((c) => c.arguments)]), /secret|SW1A/);
  body = { rates: [{ shiptypecode: 'TEST', currency: 'RMB', totalfee: '70' }] };
  assert.equal((await shipping.checkoutQuote(items, address)).carrier, 'SFC');
  assert.ok(alerts('api_error')[0].resolved_at);
  assert.ok(alerts('not_configured')[0].resolved_at);
});

test('every reason for not using SFC is told apart', async () => {
  const sku = { mp_sku_id: 'a', weight_kg: 1, length_cm: 8, width_cm: 4, height_cm: 3 };
  const why = async (send, over = {}) => {
    const seen = [];
    await liveQuote([{ listing_id: 'p', mp_sku_id: 'a', qty: 1 }], over.address || address, { country_code: 'GB', mode: 'weight', fee: 9 },
      { env: { ...SFC, SFC_RATES_ENABLED: 'true', ...over.env }, lookup: () => ({ status: 'active', skus: [over.sku || sku] }), cnyRate: 5, send, onResult: (r) => seen.push(r.reason || 'ok') });
    return seen.join();
  };
  const answer = (rates) => async () => ({ ok: true, json: async () => ({ rates }) });
  const good = { shiptypecode: 'TEST', currency: 'RMB', totalfee: '7' };
  assert.equal(await why(answer([good])), 'ok');
  assert.equal(await why(answer([{ ...good, shiptypecode: 'X' }])), 'service_unavailable');
  assert.equal(await why(answer([{ ...good, currency: 'USD' }])), 'bad_rate');
  assert.equal(await why(async () => ({ ok: false })), 'http_error');
  assert.equal(await why(async () => { throw new DOMException('x', 'TimeoutError'); }), 'timeout');
  assert.equal(await why(async () => { throw new Error('x'); }), 'network_error');
  assert.equal(await why(answer([good]), { sku: { ...sku, height_cm: undefined } }), 'missing_dimensions');
  assert.equal(await why(answer([good]), { address: {} }), '', 'an incomplete address is not a failure');
  assert.equal(await why(answer([good]), { env: { SFC_RATES_ENABLED: 'false' } }), '', 'switched off is not a failure');
});

test('a combined box with an SFC order never moves money by zone prices', () => {
  const order = (extra) => db.orders.insert({ buyer_id: 'b2', shipping_fee: 40, shipping_address: { country_code: 'GB' }, status: 'shipped', timeline: [], ...extra });
  const s1 = order({ shipping_carrier: 'SFC' }); const s2 = order({ shipping_carrier: 'SFC' }); const z1 = order(); const z2 = order();
  const reviews = () => db.admin_notifications.all((n) => String(n.key).startsWith('settle:')).length;
  for (const grams of [500, 60000]) assert.equal(warehouse.settleGroup([s1, s2], grams), null);
  assert.equal(reviews(), 0);
  assert.equal(warehouse.settleGroup([z1, s1], 500), null);
  assert.equal(reviews(), 1, 'a mixed box is handed to a person');
  assert.equal(db.wallet.all((w) => w.buyer_id === 'b2').length, 0);
  for (const o of [s1, s2, z1]) assert.equal(db.orders.get(o.id).shipping_due, undefined);
  assert.ok(warehouse.settleGroup([z1, z2], 500).diff < 0, 'zone orders still get the saving');
});

test('the SFC check only reads and never prints credentials', async () => {
  const out = []; const names = new Set();
  const env = { ...SFC };
  const send = async (url, o) => {
    assert.equal(url, 'https://www.sfcservice.com/ishipsvc/http-api');
    const name = o.body.get('apiName'); names.add(name);
    const rates = [{ shiptypecode: 'TEST', currency: 'RMB', totalfee: '31.5', deliverytime: '5-7', is_VAT: 'Y' }];
    return { ok: true, status: 200, text: async () => JSON.stringify(name === 'getRates' ? { rates } : [{ method_code: 'TEST' }]) };
  };
  assert.equal(await check.run({ env, send, print: (s) => out.push(s), only: ['GB', 'LY'] }), 0);
  assert.deepEqual([...names].sort(), ['getRates', 'getShipTypes', 'getShiptypesByCountry']);
  assert.match(out.join('\n'), /TEST 31\.50 RMB.*VAT Y/);
  const refused = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ code: 500, msg: `no ${env.SFC_API_TOKEN} ${encodeURIComponent(env.SFC_APP_KEY)} ${env.SFC_CUSTOMER_CODE}` }) });
  assert.equal(await check.run({ env, send: refused, print: (s) => out.push(s) }), 1);
  assert.doesNotMatch(out.join('\n'), /secret|CUST9/);
  await assert.rejects(check.call('addOrder', {}, { env, send }), /not a read-only/);
  assert.equal(await check.run({ env: {}, send, print: () => {} }), 1);
});
