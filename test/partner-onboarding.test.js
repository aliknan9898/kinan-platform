'use strict';
/* Partner self-service: apply on /partners → admin approves → one-time key link by email → pick KINAN products by link
   or id → CSV for Shopify / WooCommerce / any platform. Temporary database, mail not configured (logged only), no
   network. */
const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'partner-onb-'));
process.env.PARTNER_RATE_PER_MIN = '1000';
delete process.env.PARTNER_LIVE_ENABLED; delete process.env.BREVO_API_KEY;
const db = require('../src/db');
const O = require('../src/partner/onboarding');
const S = require('../src/partner/store');
const { server } = require('../src/server');

const SPEC = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'partner-api', 'openapi.json'), 'utf8'));
const admin = { id: 'usr_admin_test', role: 'admin' };
const form = (over = {}) => ({ business_name: 'Souq Lina', website: 'https://souq-lina.example', platform: 'shopify', contact_name: 'Lina', email: 'lina@souq-lina.example', country: 'MT', markets: ['DE', 'GB'], accept: true, ...over });

let base;
test.before(async () => { await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());
const call = (p, { method = 'GET', key, body } = {}) => fetch(base + p, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: body ? JSON.stringify(body) : undefined });

test('apply: checks the form, refuses a second pending application, emails the applicant and KINAN', async () => {
  assert.throws(() => O.apply(form({ website: 'not a url' })), /shop or app address/);
  assert.throws(() => O.apply(form({ markets: ['XX'] })), /Choose where you sell/);
  assert.throws(() => O.apply(form({ accept: false })), /partner terms/);
  assert.throws(() => O.apply(form({ website_confirm: 'bot' })), /Invalid form/);
  const r = await call('/api/partner/apply', { method: 'POST', body: form() });
  assert.equal(r.status, 200);
  const a = db.partner_applications.get((await r.json()).id);
  assert.equal(a.status, 'pending'); assert.deepEqual(a.markets, ['DE', 'GB']); assert.equal(a.website, 'https://souq-lina.example');
  assert.throws(() => O.apply(form()), /already have your application/);
  assert.ok(db.mail.find((m) => m.to === 'lina@souq-lina.example' && /application received/.test(m.subject)));
  const info = await (await call('/api/partner/info')).json();
  assert.ok(info.platforms.includes('woocommerce') && info.markets.includes('DE'));
});

let key;
test('approve: store and sandbox key created, a one-time link emailed; the link shows the key once', async () => {
  const a = db.partner_applications.find((x) => x.email === 'lina@souq-lina.example');
  const out = O.approve(a.id, {}, admin);
  assert.equal(out.application.status, 'approved');
  assert.deepEqual(out.keys.map((k) => k.env), ['sandbox'], 'no live key while production is off');
  const st = db.partner_stores.get(out.store_id); assert.equal(st.platform, 'shopify'); assert.deepEqual(st.entitlements.markets, ['DE', 'GB']);
  const mail = db.mail.find((m) => m.to === a.email && /approved/.test(m.subject));
  assert.ok(mail, 'approval email');
  assert.ok(!JSON.stringify(db.partner_reveals.all()).includes('knp_test_'), 'the key is stored encrypted, never in clear');
  assert.throws(() => O.approve(a.id, {}, admin), /already approved/);
  const token = out.reveal_url.split('#/keys/')[1];
  const r1 = await call('/api/partner/keys/reveal', { method: 'POST', body: { token } });
  assert.equal(r1.status, 200);
  const shown = await r1.json(); key = shown.keys[0].key;
  assert.match(key, /^knp_test_[0-9A-Za-z]{32}$/);
  assert.ok(S.resolve(key), 'the key works');
  const r2 = await call('/api/partner/keys/reveal', { method: 'POST', body: { token } });
  assert.equal(r2.status, 410, 'shown once');
  assert.equal((await call('/api/partner/keys/reveal', { method: 'POST', body: { token: 'x'.repeat(30) } })).status, 404);
});

test('reject: the applicant is told, nothing is created', () => {
  const b = O.apply(form({ email: 'other@shop.example', business_name: 'Other shop' }));
  const stores = db.partner_stores.all().length;
  const r = O.reject(b.id, 'Website not reachable', admin);
  assert.equal(r.status, 'rejected'); assert.equal(db.partner_stores.all().length, stores);
  assert.ok(db.mail.find((m) => m.to === 'other@shop.example' && /your application/.test(m.subject)));
});

test('my products: pick by id, list, CSV for Shopify / WooCommerce / any platform, remove — checked against the contract', async () => {
  assert.ok(SPEC.paths['/selections'].post && SPEC.paths['/selections/export'].get && SPEC.paths['/selections/{product_id}'].delete);
  let r = await call('/api/partner/v1/selections', { method: 'POST', key, body: { product: 'kp_sbx_lamp' } });
  assert.equal(r.status, 201);
  const sel = await r.json();
  assert.equal(sel.product_id, 'kp_sbx_lamp'); assert.equal(sel.state, 'available'); assert.ok(sel.product.variants[0].wholesale_unit_price_ex_tax.amount_minor > 0);
  assert.equal((await call('/api/partner/v1/selections', { method: 'POST', key, body: { product: 'kp_sbx_lamp' } })).status, 200, 'picking twice is harmless');
  r = await call('/api/partner/v1/selections', { method: 'POST', key, body: { product: 'https://kinan.shop/p/lst_abcdef12' } });
  assert.equal(r.status, 400);
  assert.match((await r.json()).detail, /Sandbox keys only see the test products/);
  assert.equal((await call('/api/partner/v1/selections', { method: 'POST', key, body: { product: 'kp_sbx_nothing' } })).status, 404);
  await call('/api/partner/v1/selections', { method: 'POST', key, body: { product: 'kp_sbx_mug' } });
  const list = await (await call('/api/partner/v1/selections?market=GB', { key })).json();
  assert.equal(list.market, 'GB'); assert.deepEqual(list.data.map((x) => x.product_id).sort(), ['kp_sbx_lamp', 'kp_sbx_mug']);
  assert.equal((await call('/api/partner/v1/selections?market=FR', { key })).status, 422, 'only the store\'s markets');

  for (const [format, head] of [['shopify', /^"Handle","Title","Body \(HTML\)"/], ['woocommerce', /^"Type","SKU","Name"/], ['generic', /^"product_id","variant_id","sku"/]]) {
    const c = await call(`/api/partner/v1/selections/export?format=${format}&market=DE&markup=50`, { key });
    assert.equal(c.status, 200); assert.match(c.headers.get('content-type'), /text\/csv/);
    assert.match(c.headers.get('content-disposition'), new RegExp(`kinan-products-${format}-DE\\.csv`));
    const text = await c.text(); assert.match(text, head, format);
    assert.ok(text.split('\r\n').length > 2, `${format} has product rows`);
    assert.ok(!/(^|,)"[=+@]/.test(text), 'no spreadsheet formulas');
  }
  // suggested retail = wholesale × 1.5, ending in .99
  const gen = await (await call('/api/partner/v1/selections/export?format=generic&market=DE&markup=50', { key })).text();
  const row = gen.split('\r\n')[1].split('","');
  const wholesale = Number(row[5]); const retail = Number(row[6]);
  assert.ok(retail >= wholesale * 1.5 && retail < wholesale * 1.5 + 1 && /\.99$/.test(row[6]));

  // another store never sees these picks
  const org = S.createOrg({ name: 'Second' }, admin); const st2 = S.createStore(org.id, { name: 'Second store', markets: ['DE'] }, admin);
  const k2 = S.issueKey(st2.id, { env: 'sandbox' }, admin).key;
  assert.equal((await (await call('/api/partner/v1/selections?market=DE', { key: k2 })).json()).total, 0);
  assert.equal((await call('/api/partner/v1/selections/kp_sbx_mug', { method: 'DELETE', key: k2 })).status, 404);

  r = await call('/api/partner/v1/selections/kp_sbx_mug', { method: 'DELETE', key });
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { product_id: 'kp_sbx_mug', removed: true });
  assert.equal((await call('/api/partner/v1/selections', { key })).status, 200);
  assert.equal((await call('/api/partner/v1/selections')).status, 401, 'a key is required');
});

test('live: a KINAN product offered by the admin can be picked by pasting its shop link', async () => {
  process.env.PARTNER_LIVE_ENABLED = '1';
  try {
    const kinan = require('../src/services/orders/buyforme').systemSeller();
    const l = db.listings.insert({ seller_id: kinan.id, status: 'active', source: 'aliexpress', fulfillment: 'direct', title: 'Desk lamp', currency: 'usd', images: ['https://ae01.alicdn.com/l.jpg'], sourcing: { gb_fee: 2, eu_fee: 2 }, skus: [{ mp_sku_id: 'AE1', props: 'White', price: 20, cost_sale: 8, stock: 40 }] });
    const org = S.createOrg({ name: 'Live shop' }, admin); const st = S.createStore(org.id, { name: 'Live shop', markets: ['DE'] }, admin);
    const live = S.issueKey(st.id, { env: 'live' }, admin).key;
    const link = `https://kinan.shop/p/${l.id}`;
    assert.equal((await call('/api/partner/v1/selections', { method: 'POST', key: live, body: { product: link } })).status, 404, 'not offered yet');
    db.listings.update(l.id, { partner_publication: 'eligible' }); require('../src/partner/catalog').sync('live', { force: true });
    const r = await call('/api/partner/v1/selections', { method: 'POST', key: live, body: { product: link } });
    assert.equal(r.status, 201);
    const j = await r.json();
    assert.equal(j.product_id, `kp_${l.id.replace(/^lst_/, '')}`);
    assert.ok(!JSON.stringify(j).includes('aliexpress'), 'no supplier in the partner view');
  } finally { delete process.env.PARTNER_LIVE_ENABLED; }
});

test('the partner page is served', async () => {
  const r = await call('/partners');
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /id="apply"/); assert.match(html, /\/api\/partner\/v1\/selections\/export/); assert.match(html, /#\/keys/);
});

test('public Seller pages connect both languages to the partner portal and downloadable guides', async () => {
  for (const [locale, seller] of [['ar', '/about/seller/'], ['en', '/about/en/seller/']]) {
    const page = await call(seller);
    assert.equal(page.status, 200);
    const html = await page.text();
    const guidePath = `/assets/kinan-partner-guide-${locale}.pdf`;
    assert.ok(html.includes(`href="/partners?lang=${locale}"`));
    assert.ok(html.includes(`href="${guidePath}" download`));

    const guide = await call(guidePath);
    assert.equal(guide.status, 200);
    assert.equal(guide.headers.get('content-type'), 'application/pdf');
    assert.equal(Buffer.from(await guide.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
  }

  const portal = await (await call('/partners')).text();
  assert.match(portal, /id="pkey" type="password"/);
  assert.match(portal, /id="pdf-guide"/);
  const sitemap = await (await call('/sitemap.xml')).text();
  assert.match(sitemap, /\/partners<\/loc>/);
});

test('public pages open light: no page follows the system dark-mode setting', () => {
  // Owner decision: the first appearance is always light; dark is only the user's own choice in Preferences.
  const fs = require('fs');
  const path = require('path');
  const dir = path.join(__dirname, '..', 'public');
  const pages = fs.readdirSync(dir).filter((f) => f.endsWith('.html'));
  for (const f of pages) assert.doesNotMatch(fs.readFileSync(path.join(dir, f), 'utf8'), /prefers-color-scheme:\s*dark/, f);
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'assets', 'theme.js'), 'utf8'), /prefers-color-scheme/);
});
