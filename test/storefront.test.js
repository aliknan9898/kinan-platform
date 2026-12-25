'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kinan-storefront-'));
delete process.env.DATABASE_URL;
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');

let base;
test.before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());

function user(role, extra = {}) {
  const account = db.users.insert({ name: 'Test Customer', email: db.id('test') + '@example.test', role, status: 'active', ...extra });
  return { id: account.id, token: auth.createSession(account).token };
}

async function api(url, { method = 'GET', body, token } = {}) {
  const response = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, data: await response.json() };
}

test('seller can set an ordered storefront and public buyers see the profile and cover image', async () => {
  const shop = db.sellers.insert({ shop_name: 'Atlas', status: 'active', terms: { version: auth.SELLER_TERMS_VERSION } });
  const seller = user('seller', { seller_id: shop.id });
  db.sellers.update(shop.id, { user_id: seller.id });
  const other = db.sellers.insert({ shop_name: 'Other', status: 'active', terms: { version: auth.SELLER_TERMS_VERSION } });
  const anotherSeller = user('seller', { seller_id: other.id });
  db.sellers.update(other.id, { user_id: anotherSeller.id });
  const cover = 'data:image/png;base64,iVBORw0KGgo=';
  const sections = [{ category: 'toys', title: 'Games' }, { category: 'home', title: 'Kitchen & living' }];
  const profile = '/api/shops/' + shop.id;
  assert.deepEqual((await api(profile)).data.sections, []);
  const save = await api('/api/seller/me', { method: 'PATCH', token: seller.token, body: { cover, logo: cover, sections } });
  assert.equal(save.status, 200);
  assert.deepEqual(save.data.sections, sections);
  const ownStore = (await api(profile)).data;
  assert.match(ownStore.cover, /^\/img\/c\/[^?]+\?v=[a-f0-9]+$/);
  assert.match(ownStore.logo, /^\/img\/s\//);
  assert.deepEqual(ownStore.sections, sections);
  const image = await fetch(base + ownStore.cover);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal((await api('/api/seller/me', { method: 'PATCH', token: seller.token, body: { sections: [sections[0], sections[0]] } })).status, 400);
  assert.equal((await api('/api/seller/me', { method: 'PATCH', token: seller.token, body: { cover: 'data:image/svg+xml;base64,AAAA' } })).status, 400);
  await api('/api/seller/me', { method: 'PATCH', token: anotherSeller.token, body: { cover: null, sections: [] } });
  assert.deepEqual((await api(profile)).data.sections, sections);
});

test('a shop shows the units it really sold from 10 up: paid orders only, without other shops', async () => {
  const shop = db.sellers.insert({ shop_name: 'Atlas sales', status: 'active' });
  const profile = '/api/shops/' + shop.id;
  assert.equal('sold' in (await api(profile)).data, false);
  const order = (status, paid_at, lines) => db.orders.insert({ status, paid_at, buyer_id: 'usr_x', lines });
  order('paid', 1, [{ seller_id: shop.id, qty: 2 }, { seller_id: 'sel_other', qty: 9 }]);
  order('delivered', 1, [{ seller_id: shop.id, qty: 3 }]);
  order('pending_payment', null, [{ seller_id: shop.id, qty: 5 }]);
  order('cancelled', 1, [{ seller_id: shop.id, qty: 5 }]);
  order('refunded', 1, [{ seller_id: shop.id, qty: 5 }]);
  assert.equal('sold' in (await api(profile)).data, false, '5 sold: below the minimum');
  order('shipped', 1, [{ seller_id: shop.id, qty: 5 }]);
  assert.equal((await api(profile)).data.sold, 10);
});

test('only delivered customers can review once, and shop ratings remain separate from product ratings', async () => {
  const shop = db.sellers.insert({ shop_name: 'Atlas ratings', status: 'active' });
  const anotherShop = db.sellers.insert({ shop_name: 'Another ratings shop', status: 'active' });
  const buyer = user('buyer');
  const foreign = user('buyer');
  const url = '/api/buyer/shops/' + shop.id + '/review';
  const publicUrl = '/api/shops/' + shop.id + '/reviews';
  const submit = (token, rating) => api(url, { method: 'POST', token, body: { rating, text: 'Fast delivery' } });
  const order = db.orders.insert({ status: 'shipped', buyer_id: buyer.id, lines: [{ seller_id: shop.id, listing_id: 'lst_one' }] });
  db.orders.insert({ status: 'delivered', buyer_id: foreign.id, lines: [{ seller_id: anotherShop.id }] });
  assert.equal((await submit(null, 5)).status, 401);
  assert.equal((await submit(buyer.token, 5)).status, 403);
  assert.equal((await submit(foreign.token, 5)).status, 403);
  db.orders.update(order.id, { status: 'delivered' });
  assert.deepEqual((await api(url, { token: buyer.token })).data, { reviewed: false, can_review: true });
  assert.equal((await submit(buyer.token, 4.5)).status, 400);
  const responses = await Promise.all([submit(buyer.token, 5), submit(buyer.token, 5)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.deepEqual((await api(url, { token: buyer.token })).data, { reviewed: true, can_review: false });

  const otherBuyer = user('buyer');
  db.ly_orders.insert({ buyer_id: otherBuyer.id, delivery_status: 'delivered', lines: [{ seller_id: shop.id }] });
  assert.equal((await submit(otherBuyer.token, 3)).status, 403, 'a Libya purchase belongs to a separate system');
  db.orders.insert({ status: 'delivered', buyer_id: otherBuyer.id, lines: [{ seller_id: shop.id }] });
  assert.equal((await submit(otherBuyer.token, 3)).status, 200);
  assert.equal((await api(publicUrl)).data.count, 0, 'nothing public before Kinan approves it');
  for (const r of db.reviews.all((x) => x.kind === 'shop' && x.seller_id === shop.id)) require('../src/services/storefront/growth').moderate(r.id, { status: 'published' });
  const summary = (await api(publicUrl)).data;
  assert.deepEqual([summary.average, summary.count], [4, 2]);
  assert.equal(summary.reviews[0].verified, true);
  assert.equal(summary.reviews[0].text, 'Fast delivery');
  assert.ok(summary.reviews.every((review) => !('order_id' in review) && !('user_id' in review)));
  assert.equal((await api(publicUrl + '?offset=1')).data.reviews.length, 1);
  assert.deepEqual((await api('/api/buyer/reviews', { token: buyer.token })).data, []);
  assert.equal(require('../src/services/storefront/growth').ratingMap().has(undefined), false);
  db.reviews.update(summary.reviews[0].id, { status: 'hidden' });
  assert.equal((await api(publicUrl)).data.count, 1);
});
