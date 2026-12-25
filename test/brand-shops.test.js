'use strict';
/* Company shops: created once by the owner, one PDF with temporary passwords (only hashes stored), forced new
   password at the first sign-in, filled from the Kinan catalogue by department, operator named on the shop page. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
const { execFileSync } = require('child_process');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-shops-'));
Object.assign(process.env, { ADMIN_EMAIL: 'owner@x.com', ADMIN_PASSWORD: 'adminpass1', AI_AUTO_REVIEW: 'off' });
delete process.env.TELEGRAM_BOT_TOKEN;
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');
const B = require('../src/services/catalog/brandShops');

test('company shops: create, PDF, first sign-in, fill', async (t) => {
  auth.bootstrapAdmin();
  const kinan = require('../src/services/orders/buyforme').systemSeller();
  for (let i = 0; i < 6; i++) db.listings.insert({ id: `lst_src${i}`, seller_id: kinan.id, status: 'active', source: 'cj', category: 'home', collections: [i < 4 ? 'home-kitchen' : 'pets'], title: `Item ${i}`, currency: 'USD', images: ['a', 'b', 'c'], skus: [{ mp_sku_id: `v${i}`, price: 20, cost_sale: 8, stock: 10 }], fulfillment: 'direct', created_at: Date.now() - i });
  await new Promise((r) => server.listen(0, r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, p, body, token, lang) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(lang ? { 'X-Kinan-Lang': lang } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const owner = (await api('POST', '/api/auth/login', { email: 'owner@x.com', password: 'adminpass1' })).body.token;

  const made = await api('POST', '/api/admin/brand-shops', {}, owner);
  assert.strictEqual(made.status, 200, JSON.stringify(made.body));
  assert.strictEqual(made.body.created, B.SHOPS.length); assert.ok(made.body.pdf);
  assert.ok(!JSON.stringify(made.body.shops).includes('password'), 'passwords only inside the PDF');
  // the PDF holds the usernames and passwords
  const pdfFile = path.join(process.env.DATA_DIR, 'logins.pdf'); fs.writeFileSync(pdfFile, Buffer.from(made.body.pdf, 'base64'));
  let text = null; try { text = execFileSync('pdftotext', ['-layout', pdfFile, '-'], { encoding: 'utf8' }); } catch { /* no pdftotext */ }
  if (text) { assert.ok(text.includes('casanova@kinan.shop') && text.includes('urbanthread@kinan.shop')); }
  const pw = text ? text.match(/casanova@kinan\.shop\s+(\S+)/)[1] : null;
  // only hashes are stored; a second call creates nothing and shows no PDF
  const u = db.users.find((x) => x.email === 'casanova@kinan.shop');
  assert.ok(u.pass.startsWith('scrypt$') && u.must_change_password === true);
  const again = await api('POST', '/api/admin/brand-shops', {}, owner);
  assert.strictEqual(again.body.created, 0); assert.ok(!again.body.pdf);
  assert.strictEqual(db.sellers.all((s) => s.brand_slug).length, B.SHOPS.length);

  const exactMatch = await api('GET', '/api/shops?q=LiTTLe%20nEST');
  assert.deepStrictEqual(exactMatch.body, [{
    id: made.body.shops.find((x) => x.slug === 'littlenest').id,
    name: 'Little Nest', logo: '/assets/shop-littlenest-logo.png'
  }]);
  assert.strictEqual((await api('GET', '/api/shops?q=Lumen%20Lo')).body[0].name, 'Lumen & Loft');
  assert.deepStrictEqual((await api('GET', '/api/shops?q=nonexistent')).body, []);
  const littleShop = exactMatch.body[0];
  db.sellers.update(littleShop.id, { status: 'paused' });
  assert.deepStrictEqual((await api('GET', '/api/shops?q=Little')).body, []);
  db.sellers.update(littleShop.id, { status: 'active' });

  // shop page: own name, logo, cover, description, operator
  const shop = db.sellers.find((s) => s.brand_slug === 'casanova');
  const page = await api('GET', `/api/shops/${shop.id}`);
  assert.strictEqual(page.body.name, 'Casa Nova'); assert.strictEqual(page.body.logo, '/assets/shop-casanova-logo.png');
  assert.strictEqual(page.body.cover, '/assets/shop-casanova-cover.jpg'); assert.strictEqual(page.body.operator, 'KINAN COMMERCE LTD');
  for (const s of B.SHOPS) for (const f of [`${s.slug}-logo.png`, `${s.slug}-cover.jpg`]) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'assets', 'shop-' + f)), f);

  for (const lang of ['en', 'ar']) {
    for (const brand of B.SHOPS) {
      const companyShop = made.body.shops.find((x) => x.slug === brand.slug);
      const detail = await api('GET', `/api/shops/${companyShop.id}`, null, null, lang);
      assert.strictEqual(detail.body.description, brand[lang]);
    }
    const shops = await api('GET', '/api/shops', null, null, lang);
    assert.strictEqual(shops.body.find((x) => x.id === shop.id).description, B.SHOPS[0][lang]);
  }
  const savedDescription = shop.description;
  db.sellers.update(shop.id, { description: 'Owner-authored description' });
  assert.strictEqual((await api('GET', `/api/shops/${shop.id}`, null, null, 'ar')).body.description, 'Owner-authored description');
  db.sellers.update(shop.id, { description: savedDescription });

  // first sign-in: nothing but the password change until it is done
  if (pw) {
    const tok = (await api('POST', '/api/auth/login', { email: 'casanova@kinan.shop', password: pw, app: 'seller' })).body.token;
    assert.ok(tok);
    const meNow = await api('GET', '/api/me', null, tok); assert.strictEqual(meNow.body.must_change_password, true, JSON.stringify(meNow));
    assert.strictEqual((await api('GET', '/api/seller/orders', null, tok)).status, 403);
    assert.strictEqual((await api('POST', '/api/seller/password', { current: pw, password: 'short' }, tok)).status, 400);
    assert.strictEqual((await api('POST', '/api/seller/password', { current: pw, password: 'my-own-pass-123' }, tok)).status, 200);
    assert.strictEqual((await api('GET', '/api/seller/orders', null, tok)).status, 200);
    assert.ok(!(await api('GET', '/api/me', null, tok)).body.must_change_password);
  }

  // fill: each shop gets the catalogue products of its departments, at least at Kinan's retail price
  await B.fill({ max: 10 }); // (creating the shops already started a fill in the background)
  const count = (slug) => { const x = db.sellers.find((y) => y.brand_slug === slug); return db.listings.peek((l) => l.seller_id === x.id && l.from_kinan).length; };
  assert.strictEqual(count('casanova'), 4); assert.strictEqual(count('pawhaven'), 2); assert.strictEqual(count('glowtheory'), 0);
  const copy = db.listings.find((l) => l.seller_id === shop.id && l.from_kinan === 'lst_src0');
  assert.ok(copy && copy.skus[0].price >= 20);
  assert.deepStrictEqual(await B.fill({ max: 10 }).then((x) => x.casanova), 0, 'never twice');

  // Existing shops moved to pending by older deployments stay open after owner approval.
  const outsider = db.sellers.insert({ shop_name: 'Independent seller', status: 'pending', operated_by_company: false });
  B.SHOPS.forEach(({ slug }) => {
    const seller = db.sellers.find((entry) => entry.brand_slug === slug);
    db.sellers.update(seller.id, { status: 'pending', company_approval: null });
  });
  const activation = await api('POST', '/api/admin/brand-shops', { activate: true }, owner);
  assert.strictEqual(activation.body.activated, B.SHOPS.length);
  assert.strictEqual((await api('POST', '/api/admin/brand-shops', { activate: true }, owner)).body.activated, 0);
  require('../src/services/accounts/kyc').enforce();
  assert.strictEqual(db.sellers.get(shop.id).status, 'active');
  assert.strictEqual(db.sellers.get(outsider.id).status, 'pending');

  // Reset the company logins to one generated password, forcing each account to change it.
  const reset = await api('POST', '/api/admin/brand-shops', { reset: true, shared: true }, owner);
  assert.ok(reset.body.pdf);
  fs.writeFileSync(pdfFile, Buffer.from(reset.body.pdf, 'base64'));
  if (text) {
    const sharedPdf = execFileSync('pdftotext', ['-layout', pdfFile, '-'], { encoding: 'utf8' });
    const sharedPassword = sharedPdf.match(/casanova@kinan\.shop\s+(\S+)/)[1];
    for (const { slug } of B.SHOPS) {
      const row = sharedPdf.split('\n').find((line) => line.includes(slug + '@kinan.shop'));
      assert.strictEqual(row.trim().split(/\s+/).at(-1), sharedPassword);
      const account = db.users.find((entry) => entry.email === slug + '@kinan.shop');
      assert.ok(auth.checkPassword(sharedPassword, account.pass));
      assert.strictEqual(account.must_change_password, true);
    }
  }
  // not for anyone but the owner
  const buyer = await api('POST', '/api/auth/register', { role: 'buyer', email: 'b@x.com', password: 'buyerpass1', name: 'B' });
  const bt = (await api('POST', '/api/auth/login', { email: 'b@x.com', password: 'buyerpass1' })).body.token;
  assert.ok(buyer.status === 201 && (await api('POST', '/api/admin/brand-shops', {}, bt)).status >= 401);
});
