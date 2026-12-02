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
const B = require('../src/services/brandShops');

test('company shops: create, PDF, first sign-in, fill', async (t) => {
  auth.bootstrapAdmin();
  const kinan = require('../src/services/buyforme').systemSeller();
  for (let i = 0; i < 6; i++) db.listings.insert({ id: `lst_src${i}`, seller_id: kinan.id, status: 'active', source: 'cj', category: 'home', collections: [i < 4 ? 'home-kitchen' : 'pets'], title: `Item ${i}`, currency: 'USD', images: ['a', 'b', 'c'], skus: [{ mp_sku_id: `v${i}`, price: 20, cost_sale: 8, stock: 10 }], fulfillment: 'direct', created_at: Date.now() - i });
  await new Promise((r) => server.listen(0, r)); t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = async (method, p, body, token) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };
  const owner = (await api('POST', '/api/auth/login', { email: 'owner@x.com', password: 'adminpass1' })).body.token;

  const made = await api('POST', '/api/admin/brand-shops', {}, owner);
  assert.strictEqual(made.status, 200, JSON.stringify(made.body));
  assert.strictEqual(made.body.created, 10); assert.ok(made.body.pdf);
  assert.ok(!JSON.stringify(made.body.shops).includes('password'), 'passwords only inside the PDF');
  // the PDF holds the ten usernames and passwords
  const pdfFile = path.join(process.env.DATA_DIR, 'logins.pdf'); fs.writeFileSync(pdfFile, Buffer.from(made.body.pdf, 'base64'));
  let text = null; try { text = execFileSync('pdftotext', ['-layout', pdfFile, '-'], { encoding: 'utf8' }); } catch { /* no pdftotext */ }
  if (text) { assert.ok(text.includes('casanova@kinan.shop') && text.includes('urbanthread@kinan.shop')); }
  const pw = text ? text.match(/casanova@kinan\.shop\s+(\S+)/)[1] : null;
  // only hashes are stored; a second call creates nothing and shows no PDF
  const u = db.users.find((x) => x.email === 'casanova@kinan.shop');
  assert.ok(u.pass.startsWith('scrypt$') && u.must_change_password === true);
  const again = await api('POST', '/api/admin/brand-shops', {}, owner);
  assert.strictEqual(again.body.created, 0); assert.ok(!again.body.pdf);
  assert.strictEqual(db.sellers.all((s) => s.brand_slug).length, 10);

  // shop page: own name, logo, cover, description, operator
  const shop = db.sellers.find((s) => s.brand_slug === 'casanova');
  const page = await api('GET', `/api/shops/${shop.id}`);
  assert.strictEqual(page.body.name, 'Casa Nova'); assert.strictEqual(page.body.logo, '/assets/shop-casanova-logo.png');
  assert.strictEqual(page.body.cover, '/assets/shop-casanova-cover.jpg'); assert.strictEqual(page.body.operator, 'KINAN COMMERCE LTD');
  for (const s of B.SHOPS) for (const f of [`${s.slug}-logo.png`, `${s.slug}-cover.jpg`]) assert.ok(fs.existsSync(path.join(__dirname, '..', 'public', 'assets', 'shop-' + f)), f);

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

  // reset: new temporary passwords for all, old sessions closed
  const reset = await api('POST', '/api/admin/brand-shops', { reset: true }, owner);
  assert.ok(reset.body.pdf); assert.strictEqual(db.users.find((x) => x.email === 'casanova@kinan.shop').must_change_password, true);
  // not for anyone but the owner
  const buyer = await api('POST', '/api/auth/register', { role: 'buyer', email: 'b@x.com', password: 'buyerpass1', name: 'B' });
  const bt = (await api('POST', '/api/auth/login', { email: 'b@x.com', password: 'buyerpass1' })).body.token;
  assert.ok(buyer.status === 201 && (await api('POST', '/api/admin/brand-shops', {}, bt)).status >= 401);
});
