'use strict';
// kinan.shop/ly: the independent Libya shop. Temporary data, no network, no payment.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ly-shop-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY', 'TELEGRAM_BOT_TOKEN']) delete process.env[k];
Object.assign(process.env, { LIBYA_OPERATIONS_ENABLED: '1', PUBLIC_BASE_URL: 'https://kinan.example' });
const db = require('../src/db');
const auth = require('../src/auth');
const L = require('../src/services/libya/libya');
const { server } = require('../src/server');
const owner = { id: 'own', role: 'admin', owner: true };
let base; let offer; let city; let store; const T = {};
test.before(async () => {
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}`;
  for (const [k, role] of [['a', 'buyer'], ['b', 'buyer'], ['staff', 'admin']]) T[k] = auth.createSession(db.users.insert({ email: `${k}@kinan.test`, name: k, role, status: 'active', pass: null })).token;
  const c = L.saveCarrier(owner, { name_ar: 'شركة سرية', kind: 'local' });
  city = L.saveCity(owner, { name_ar: 'طرابلس', name_en: 'Tripoli', areas: [{ name_ar: 'جنزور', name_en: 'Janzour' }], routes: { local: { enabled: true, fee_lyd: 10, min_days: 1, max_days: 3, cod: true, carrier_id: c.id } } });
  store = L.saveLocation(owner, { name: 'م', city_id: city.id, address: 'عنوان المستودع السري' });
  offer = L.saveOffer(owner, { title_ar: 'مصباح "مميز" <b>', route: 'local', category: 'home', images: ['https://img.example/a.jpg'], variants: [{ price_lyd: 40, cost_lyd: 21.5 }] });
  L.adjustStock(owner, { offer_id: offer.id, variant_id: offer.variants[0].id, location_id: store.id, delta: 5, reason: 'received' });
  L.reviewOffer(owner, offer.id, { approve_content: true }); L.setStatus(owner, offer.id, 'published');
});
test.after(() => { server.closeAllConnections(); server.close(); });
const call = async (method, p, body, token) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) }); const t = await r.text(); let data = t; try { data = JSON.parse(t); } catch { /* page */ } return { status: r.status, data, text: t }; };
const items = (qty = 1) => [{ offer_id: offer.id, variant_id: offer.variants[0].id, qty }];
const order = (key, more = {}) => ({ key, items: items(), expected_total_lyd: 50, recipient: { name: 'سالم', phone: '0912345678', city_id: city.id, area_id: city.areas[0].id, address: 'شارع' }, ...more });
const free = () => L.free(L.stockOf(offer.id, offer.variants[0].id, store.id));

test('closed: visitors see nothing, staff see a preview that cannot order', async () => {
  const page = await call('GET', '/ly');
  assert.equal(page.status, 200); assert.match(page.text, /lang="ar" dir="rtl"/); assert.match(page.text, /noindex/);
  assert.deepEqual([(await call('GET', '/api/ly/info')).data.open, (await call('GET', '/api/ly/info')).data.cities], [false, []]);
  assert.equal((await call('GET', '/api/ly/products')).data.total, 0);
  assert.equal((await call('GET', `/api/ly/products/${offer.id}`)).status, 404);
  assert.equal((await call('GET', `/ly/p/${offer.id}`)).text.includes('مصباح'), false);
  assert.equal((await call('POST', '/api/ly/quote', { items: items(), city_id: city.id, area_id: city.areas[0].id })).data.code, 'MARKET_CLOSED');
  assert.equal((await call('POST', '/api/ly/checkout', order('closed-key'), T.a)).data.code, 'MARKET_CLOSED');
  assert.equal((await call('GET', '/api/ly/info', null, T.a)).data.preview, false, 'customers get no preview');
  assert.equal((await call('GET', '/api/ly/info', null, T.staff)).data.preview, true);
  assert.equal((await call('GET', '/api/ly/products', null, T.staff)).data.total, 1);
  assert.doesNotMatch((await call('GET', '/sitemap.xml')).text, /\/ly/);
  assert.equal(db.ly_orders.all().length, 0);
});

test('open: products, share page and quote show customers no internal data', async () => {
  L.saveConfig({ enabled: true });
  const info = (await call('GET', '/api/ly/info')).data;
  assert.deepEqual([info.open, info.categories], [true, [{ id: 'home', name: 'المنزل والمطبخ', count: 1 }]]);
  const list = await call('GET', '/api/ly/products'); const one = await call('GET', `/api/ly/products/${offer.id}?city=${city.id}`);
  const quote = await call('POST', '/api/ly/quote', { items: items(2), city_id: city.id, area_id: city.areas[0].id });
  assert.equal(quote.data.totals.total_lyd, 90);
  for (const r of [list, one, quote]) { assert.equal(r.status, 200); assert.doesNotMatch(r.text, /cost|21\.5|location_id|seller_id|carrier|شركة سرية|المستودع السري/); }
  const share = (await call('GET', `/ly/p/${offer.id}`)).text;
  assert.match(share, /og:title" content="مصباح &quot;مميز&quot; &lt;b&gt; — 40 د\.ل"/); assert.match(share, /https:\/\/img\.example\/a\.jpg/); assert.doesNotMatch(share, /noindex/);
  assert.match((await call('GET', '/sitemap.xml')).text, new RegExp(`/ly/p/${offer.id}`));
  assert.equal((await call('GET', '/api/catalog?q=مصباح')).text.includes(offer.id), false, 'not in Kinan Shop');
});

test('an order is placed once per key, belongs to its customer and can be cancelled until confirmed', async () => {
  assert.equal((await call('POST', '/api/ly/checkout', order('first-key-1'))).status, 401);
  assert.equal((await call('POST', '/api/ly/checkout', order('x'), T.a)).status, 400, 'a key is required');
  assert.equal((await call('POST', '/api/ly/checkout', order('first-key-0', { expected_total_lyd: 1 }), T.a)).data.code, 'TOTAL_CHANGED');
  const made = await Promise.all([1, 2].map(() => call('POST', '/api/ly/checkout', order('first-key-1'), T.a)));
  assert.deepEqual(made.map((r) => r.status), [201, 201]);
  const { id } = made[0].data;
  assert.equal(made[1].data.id, id); assert.equal(free(), 4);
  assert.equal(made[0].data.tracking_history[0].stage, 'order_received');
  assert.doesNotMatch(JSON.stringify(made[0].data), /carrier|location_id|شركة سرية/);
  assert.equal(db.orders.all().length + db.shipments.all().length, 0, 'nothing in the international shop');
  assert.deepEqual((await call('GET', '/api/ly/orders', null, T.b)).data, []);
  assert.equal((await call('POST', `/api/ly/orders/${id}/cancel`, {}, T.b)).status, 404);
  assert.equal((await call('POST', `/api/ly/orders/${id}/cancel`, {}, T.a)).data.delivery_status, 'cancelled');
  assert.equal((await call('POST', `/api/ly/orders/${id}/cancel`, {}, T.a)).status, 200);
  assert.equal(free(), 5, 'the stock came back once');
});

test('one account cannot hold all the stock, and a confirmed order is not cancelled by the customer', async () => {
  const ids = [];
  for (const n of [1, 2, 3]) ids.push((await call('POST', '/api/ly/checkout', order(`hold-key-${n}`), T.a)).data.id);
  assert.equal((await call('POST', '/api/ly/checkout', order('hold-key-4'), T.a)).data.code, 'TOO_MANY_UNCONFIRMED');
  L.orderEvent(owner, ids[0], { type: 'confirm', key: 'confirm-1' });
  assert.equal((await call('POST', `/api/ly/orders/${ids[0]}/cancel`, {}, T.a)).data.code, 'ALREADY_CONFIRMED');
  assert.equal((await call('GET', '/api/buyer/account/delete', null, T.a)).data.can_delete, false);
  assert.equal((await call('POST', '/api/buyer/account/delete', { confirm: 'DELETE' }, T.a)).status, 409);
  assert.ok(db.users.find((u) => u.email === 'a@kinan.test'));
});

test('Kinan Shop maintenance does not close the Libya shop', async () => {
  const control = require('../src/services/admin/appControl');
  control.set({ shop: 'maintenance' }, { id: 'own', email: 'o@kinan.test' });
  try {
    assert.equal((await call('GET', '/shop')).status, 503);
    assert.equal((await call('GET', '/ly')).status, 200);
    assert.equal((await call('GET', '/api/ly/products')).data.total, 1);
  } finally { control.set({ shop: 'open' }, { id: 'own', email: 'o@kinan.test' }); }
});

test('the page uses only Libya endpoints and escapes what it shows', () => {
  const js = fs.readFileSync(path.join(__dirname, '../public/assets/ly.js'), 'utf8');
  const used = [...js.matchAll(/['"`](\/api\/[a-z-]+)/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(used)].sort(), ['/api/auth', '/api/ly', '/api/me']);
  for (const x of js.replace(/^.*textContent = .*$/gm, '').match(/\$\{[^{}]*\.(?:title|title_ar|name_ar|props|description_ar|tracking|image)\}/g) || []) assert.fail(`unescaped: ${x}`);
});
