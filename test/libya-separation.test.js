'use strict';
// Libya is its own system: own products, shipping companies, warehouse addresses and orders. Temporary data, no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'ly-sep-'));
for (const k of ['DATABASE_URL', 'STRIPE_SECRET_KEY']) delete process.env[k];
process.env.LIBYA_OPERATIONS_ENABLED = '1';
const db = require('../src/db');
const L = require('../src/services/libya/libya');
const owner = { id: 'own', role: 'admin', owner: true };
const buyer = db.users.insert({ id: 'usr_ly', role: 'buyer', email: 'ly@kinan.test' });
const fails = (status) => (e) => e.status === status;

test('no other service reads or writes Libya data', () => {
  const root = path.join(__dirname, '..', 'src');
  const allowed = new Set(['db.js', 'routes/libya.js', 'services/libya/libya.js', 'services/libya/libyaInbound.js']);
  const serviceOnly = new Set(['server.js', 'jobs.js', 'http/pages.js', 'routes/index.js', 'routes/buyer.js']); // call the Libya service, never its data
  for (const f of fs.readdirSync(root, { recursive: true }).filter((x) => x.endsWith('.js') && !allowed.has(x))) {
    const code = fs.readFileSync(path.join(root, f), 'utf8');
    assert.doesNotMatch(code, serviceOnly.has(f) ? /\bdb\.ly_/ : /\bdb\.ly_|services\/libya|require\('[^']*\/libya/, f);
  }
  for (const f of ['libya.js', 'libyaInbound.js']) {
    const code = fs.readFileSync(path.join(root, 'services', 'libya', f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, ''); // code only, not comments
    assert.match(code, /db\.ly_/, f);
    assert.doesNotMatch(code, /db\.(listings|orders|shipments|parcels|ledger|wallet)\b|config\.warehouse|carriers\/|nss|sfc/i, f);
  }
});

test('the international shop has no Libya shipping price or estimate', () => {
  assert.equal(require('../src/services/shipping/shipping').ZONES.some(([, , c]) => c.includes('LY')), false);
  assert.throws(() => require('../src/services/orders/buyforme').estimate({ price_cny: 50, country_code: 'ly' }), fails(409));
  assert.ok(require('../src/services/orders/buyforme').estimate({ price_cny: 50, country_code: 'MT' }).total > 0);
});

let city; let store; let local; let cargo;
test('Libya has its own shipping companies and warehouse addresses, with permissions', () => {
  const support = { id: 's', role: 'support' };
  assert.throws(() => L.saveCarrier(support, { name_ar: 'x' }), fails(403));
  assert.throws(() => L.saveLocation(support, { name: 'x' }), fails(403));
  assert.throws(() => L.saveCarrier(owner, { name_ar: 'x', tracking_url: 'javascript:alert(1){n}' }), fails(400));
  assert.throws(() => L.saveCarrier(owner, { name_ar: 'x', tracking_url: 'https://track.example/' }), fails(400));
  local = L.saveCarrier(owner, { name_ar: 'توصيل تجريبي', kind: 'local', phone: '0910000000', tracking_url: 'https://track.example/?q={n}' });
  cargo = L.saveCarrier(owner, { name_ar: 'شحن تجريبي', kind: 'international' });
  const route = (carrier_id) => ({ local: { enabled: true, fee_lyd: 10, min_days: 1, max_days: 3, cod: true, carrier_id } });
  assert.throws(() => L.saveCity(owner, { name_ar: 'طرابلس', name_en: 'Tripoli', routes: route('nope') }), fails(400));
  assert.throws(() => L.saveCity(owner, { name_ar: 'طرابلس', name_en: 'Tripoli', routes: route(cargo.id) }), fails(400));
  city = L.saveCity(owner, { name_ar: 'طرابلس', name_en: 'Tripoli', routes: route(local.id) });
  store = L.saveLocation(owner, { name: 'مستودع', city_id: city.id, address: 'شارع تجريبي', phone: '0920000000', contact: 'علي', hours: '9–17' });
  assert.deepEqual([store.type, store.country, store.address, store.phone], ['warehouse', 'LY', 'شارع تجريبي', '0920000000']);
  assert.equal(L.saveLocation(owner, { hours: '10–18' }, store.id).address, 'شارع تجريبي', 'an edit keeps the other fields');
  assert.throws(() => L.saveLocation(owner, { name: 'x', type: 'origin', country: 'LY' }), fails(400));
});

test('stock never sits in a warehouse abroad, and the route company delivers and tracks', () => {
  const origin = L.saveLocation(owner, { name: 'Yiwu', type: 'origin', city_name: 'Yiwu', address: 'Test road' });
  assert.deepEqual([origin.country, origin.city_id], ['CN', null]);
  const offer = L.saveOffer(owner, { title_ar: 'مصباح', route: 'local', images: ['https://img.example/a.jpg'], variants: [{ price_lyd: 40 }] });
  const stock = (location_id) => L.adjustStock(owner, { offer_id: offer.id, variant_id: offer.variants[0].id, location_id, delta: 5, reason: 'received' });
  assert.throws(() => stock(origin.id), fails(409));
  stock(store.id);
  assert.throws(() => L.saveLocation(owner, { type: 'origin', country: 'CN' }, store.id), fails(409));
  L.reviewOffer(owner, offer.id, { approve_content: true }); L.setStatus(owner, offer.id, 'published'); L.saveConfig({ enabled: true });
  const items = [{ offer_id: offer.id, variant_id: offer.variants[0].id, qty: 1 }];

  L.saveCarrier(owner, { active: false }, local.id);
  assert.equal(L.quote({ items, city_id: city.id }).payment.cod_reason, 'cod_no_carrier', 'a paused company collects no cash');
  L.saveCarrier(owner, { active: true }, local.id);
  const order = L.checkout(buyer, { items, recipient: { name: 'سالم', phone: '0912345678', city_id: city.id, address: 'شارع' } });
  const step = (type, more = {}) => L.orderEvent(owner, order.id, { type, key: `test-${type}`, ...more });
  step('confirm'); step('pack');
  assert.throws(() => step('dispatch', { carrier_id: 'nope' }), fails(400));
  assert.equal(L.stockOf(offer.id, offer.variants[0].id, store.id).available, 5, 'a refused dispatch moves no stock');
  const [d] = step('dispatch', { tracking: 'A 1&2' }).order.deliveries;
  assert.deepEqual([d.carrier, d.tracking_url], ['توصيل تجريبي', 'https://track.example/?q=A%201%262']);
  assert.equal(db.orders.all().length, 0);
  assert.equal(db.shipments.all().length, 0);
});

test('the Admin screens for warehouses and shipping companies are in Arabic', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
  const ar = read('assets/i18n-staff.js') + read('assets/i18n.js');
  for (const k of ['Libya warehouses', 'Coverage & shipping', 'Payments & settlement', 'Shipping companies', 'Full address', 'Collection warehouse abroad', 'Tracking link ({n} = tracking number)', 'Address missing', 'Arabic name', 'English name', 'Active', 'Type', 'City', 'Phone', 'Save', 'Saved.', 'Paused']) {
    assert.ok(ar.includes(`'${k}':`) || ar.includes(`"${k}":`), k);
  }
  assert.doesNotMatch(read('assets/core.js'), /UK and Libya/);
});
