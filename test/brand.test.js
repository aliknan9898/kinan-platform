// Brand assets: every app links the KINAN bag artwork, the seller apps use the purple version,
// and each web manifest points at icons that exist with the sizes it declares.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const PUB = path.join(__dirname, '..', 'public');
const read = (p) => fs.readFileSync(path.join(PUB, p), 'utf8');

function pngSize(file) {
  const b = fs.readFileSync(path.join(PUB, file));
  assert.strictEqual(b.toString('ascii', 1, 4), 'PNG', `${file} is a PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

test('logo artwork exists for the main and seller apps', () => {
  for (const f of ['assets/logo-main.png', 'assets/logo-seller.png', 'assets/logo-admin.png', 'assets/favicon-48.png', 'assets/favicon-seller-48.png', 'assets/favicon-admin-48.png']) {
    const [w, h] = pngSize(f);
    assert.strictEqual(w, h, `${f} is square`);
  }
});

test('web manifests reference icons that exist with the declared size', () => {
  for (const app of ['shop', 'seller', 'admin', 'warehouse', 'ship']) {
    const m = JSON.parse(read(`assets/${app}.webmanifest`));
    assert.match(m.theme_color, /^#[0-9a-f]{6}$/i);
    for (const ic of m.icons) {
      const [w, h] = pngSize(ic.src.replace(/^\//, ''));
      assert.strictEqual(`${w}x${h}`, ic.sizes, `${app}: ${ic.src}`);
    }
    const own = { seller: 'seller', admin: 'admin', warehouse: 'warehouse' }[app];
    assert.ok(m.icons.every((ic) => (own ? ic.src.includes(own) : !/seller|admin|warehouse/.test(ic.src))), `${app} uses the ${own || 'emerald'} icons`);
  }
});

test('pages use the new artwork and no longer link the retired SVG mark', () => {
  for (const page of ['shop.html', 'seller.html', 'admin.html', 'warehouse.html', 'download.html', 'reset.html', 'legal/_shell.html']) {
    const html = read(page);
    assert.ok(!html.includes('/assets/icon.svg'), `${page} links the retired icon`);
    assert.ok(!html.includes('M20 15h8v14l13-14h10'), `${page} still draws the old K`);
  }
  assert.match(read('seller.html'), /rel="icon" href="\/assets\/(favicon-seller-48|icon-seller-192)\.png"/);
  assert.match(read('admin.html'), /logo-admin\.png/, 'Admin uses its own graphite bag');
  assert.match(read('admin.html'), /rel="icon" href="\/assets\/favicon-admin-48\.png"/);
  assert.match(read('warehouse.html'), /logo-warehouse\.png/, 'the warehouse has its own royal blue bag');
  assert.doesNotMatch(read('warehouse.html'), /(logo|favicon|icon)-admin/);
  for (const f of ['logo-warehouse', 'favicon-warehouse-48', 'apple-touch-icon-warehouse']) pngSize(`assets/${f}.png`);
});

test('brand helper picks the seller artwork only for the seller apps', () => {
  const src = read('assets/common.js');
  // Any browser global the helpers touch at load time resolves to an inert stub.
  const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : stub), apply: () => stub, construct: () => stub });
  const ctx = new Proxy({ console, URL, URLSearchParams, Promise, setTimeout, clearTimeout }, { has: () => true, get: (t, k) => (k === Symbol.unscopables ? undefined : k in t ? t[k] : k in globalThis ? globalThis[k] : stub) });
  // eslint-disable-next-line no-new-func
  const K = new Function('ctx', `with (ctx) { ${src}; return K; }`)(ctx);
  assert.match(K.brand('Seller Center'), /logo-seller\.png/);
  assert.match(K.brand('Seller'), /logo-seller\.png/);
  for (const sub of ['Shop', 'Admin', 'Warehouse', undefined]) assert.match(K.brand(sub), /logo-main\.png/);
  assert.match(K.brand('Shop'), /Kinan <span class="brand-tld">Shop<\/span>/);
  assert.match(K.brand('Shop'), /dir="ltr"/, 'the name stays upright in Arabic');
});

test('invoices and statements carry the bag logo as an image, not the old K mark', () => {
  const os = require('os');
  process.env.DATA_DIR = process.env.DATA_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'brand-'));
  const db = require('../src/db'); const ops = require('../src/services/admin/ops');
  const b = db.users.insert({ email: 'b@kinan.test', role: 'buyer', name: 'B' });
  const o = db.orders.insert({ buyer_id: b.id, status: 'paid', currency: 'eur', subtotal: 10, shipping_fee: 2, total: 12, paid_at: Date.now(), shipping_address: { name: 'B', city: 'Valletta', country: 'Malta' }, lines: [{ line_no: 1, title: 'Lamp', qty: 1, price: 10 }] });
  for (const pdf of [ops.invoicePdf(o).body, ops.sellerStatementPdf(db.sellers.insert({ shop_name: 'S', status: 'active' }), {}).body]) {
    const s = pdf.toString('latin1');
    assert.match(s, /\/Subtype \/Image .*\/Filter \/DCTDecode/, 'logo image embedded');
    assert.match(s, /^%PDF-1\.7/);
    assert.ok(s.trimEnd().endsWith('%%EOF'));
  }
  assert.match(ops.invoiceHtml(o), /logo-main\.png/);
});

test('emails use the app colour and the KINAN name', () => {
  const m = require('../src/mailer');
  const shop = m.layout({ title: 'Hi', button: { text: 'Go', url: 'https://kinan.shop' }, app: 'shop' });
  const seller = m.layout({ title: 'Hi', button: { text: 'Go', url: 'https://kinan.shop/seller' }, app: 'seller' });
  assert.ok(!/#0e7c66|#141b3a/.test(shop + seller), 'old colours gone');
  assert.match(shop, /#016744/); assert.match(seller, /#48278C/); assert.match(shop, />KINAN</);
});

test('supplier branding is confined to adding a product in the seller UI', async () => {
  const vm = require('node:vm');
  const location = { pathname: '/shop', hash: '#/request' };
  const error = 'Taobao authorization expired — تاوباو';
  const context = {
    location, URLSearchParams,
    window: { addEventListener() {} },
    document: { addEventListener() {} },
    fetch: async () => ({ ok: false, status: 409, json: async () => ({ error }) })
  };
  const K = vm.runInNewContext(read('assets/common.js') + '\nK', context);
  assert.equal(K.supplierCopy('Taobao'), 'Supplier');
  await assert.rejects(K.api('/api/buyforme/parse'), /Supplier authorization expired — المورد/);
  location.pathname = '/seller';
  location.hash = '#/add';
  await assert.rejects(K.api('/api/seller/import'), (err) => err.message === error);
  location.hash = '#/manual/existing-product';
  await assert.rejects(K.api('/api/seller/products/existing-product'), /Supplier authorization expired/);
  assert.match(read('seller.html'), /<b>From Taobao<\/b>/);
  for (const page of ['shop', 'admin', 'warehouse', 'legal/terms', 'legal/privacy', 'legal/privacy-ar']) {
    assert.doesNotMatch(read(page + '.html'), /Taobao|تاوباو/);
  }
});

test('Kinan Ship uses the navy version of the same logo everywhere', () => {
  for (const [f, size] of [['logo-ship', 160], ['icon-ship-192', 192], ['icon-ship-512', 512], ['icon-ship-maskable-512', 512], ['apple-touch-icon-ship', 180], ['favicon-ship-48', 48]]) {
    assert.deepStrictEqual(pngSize(`assets/${f}.png`), [size, size], f);
  }
  const m = JSON.parse(read('assets/ship.webmanifest'));
  assert.ok(m.icons.every((ic) => ic.src.includes('ship')));
  const html = read('ship.html');
  for (const f of ['logo-ship', 'favicon-ship-48', 'apple-touch-icon-ship']) assert.ok(html.includes(`/assets/${f}.png`), f);
  assert.doesNotMatch(html, /logo-main|favicon-48|apple-touch-icon\.png/);
});
