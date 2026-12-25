'use strict';
/* Reviews after delivery: text and photos (live camera or gallery) wait for Kinan's approval; rejected ones carry a
   reason the customer sees; ratings count approved reviews only. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os'); const fs = require('fs'); const path = require('path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rvm-'));
const db = require('../src/db');
const growth = require('../src/services/storefront/growth');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const buyer = db.users.insert({ email: 'b@x.com', role: 'buyer', name: 'Sara K' });
const l = db.listings.insert({ seller_id: 's1', status: 'active', title: 'Lamp', skus: [] });

test('a delivered order can be reviewed with camera photos; nothing is public until approved', () => {
  const shipped = db.orders.insert({ buyer_id: buyer.id, status: 'shipped', lines: [{ listing_id: l.id, seller_id: 's1', qty: 1 }] });
  assert.throws(() => growth.addReview(buyer, shipped.id, { listing_id: l.id, rating: 5 }), /after they are delivered/);
  const o = db.orders.insert({ buyer_id: buyer.id, status: 'delivered', lines: [{ listing_id: l.id, seller_id: 's1', qty: 1 }] });
  const r = growth.addReview(buyer, o.id, { listing_id: l.id, rating: 2, text: 'Broken on arrival', photos: [PNG, PNG], camera: [true, false] });
  assert.strictEqual(r.status, 'pending');
  assert.deepStrictEqual(r.camera, [true, false]);
  assert.strictEqual(growth.reviewsFor(l.id).count, 0);
  assert.strictEqual(growth.reviewPhoto(r.id, 0), null, 'the public photo link does not work while pending');
  assert.ok(growth.adminPhoto(r.id, 1).body.length > 0, 'the admin sees it');
  const a = growth.adminReview(db.reviews.get(r.id));
  assert.deepStrictEqual([a.status, a.photos.length, a.camera[0], a.order_status], ['pending', 2, true, 'delivered']);
});

test('reject needs a reason; approve publishes and counts in the rating', () => {
  const r = db.reviews.find((x) => x.listing_id === l.id);
  assert.throws(() => growth.moderate(r.id, { status: 'rejected' }), /Write why/);
  assert.throws(() => growth.moderate(r.id, { status: 'deleted' }), /Status/);
  growth.moderate(r.id, { status: 'rejected', reason: 'Photo shows another product' });
  assert.strictEqual(db.reviews.get(r.id).reject_reason, 'Photo shows another product');
  assert.strictEqual(growth.ratingFor(l.id).reviews, 0);
  growth.moderate(r.id, { status: 'published' });
  assert.strictEqual(db.reviews.get(r.id).reject_reason, null);
  assert.strictEqual(growth.reviewsFor(l.id).count, 1);
  assert.strictEqual(growth.ratingFor(l.id).rating, 2);
  assert.ok(growth.reviewPhoto(r.id, 0));
});
