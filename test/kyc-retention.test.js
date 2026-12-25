// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/* Identity data of a closed shop is erased after the set number of months, and never before or while something is open. */
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'kyc-ret-'));
delete process.env.SELLER_ID_RETENTION_MONTHS;
const db = require('../src/db');
const R = require('../src/services/accounts/kycRetention');
const kyc = require('../src/services/accounts/kyc');
const admin = require('../src/services/admin/admin');

const CLOSED = Date.UTC(2026, 0, 15, 10); const DUE = Date.UTC(2026, 6, 15, 10); const LATER = Date.UTC(2027, 0, 1);
const SECRETS = ['Secret Person', 'DOC-998877', 'Hidden Street 5', 'base64', 'blurry passport'];
let n = 0;
function shop(patch = {}) {
  n += 1; const id = `sel_${n}`;
  const user = db.users.insert({ role: 'seller', status: 'active', email: `s${n}@x.com`, name: 'Owner' });
  const docs = {};
  for (const kind of ['id_front', 'id_back', 'selfie']) { docs[kind] = `kyc_${id}_${kind}`; db.kyc_docs.insert({ id: docs[kind], seller_id: id, kind, data: 'data:image/png;base64,AAAA' }); }
  return db.sellers.insert({
    id, user_id: user.id, shop_name: `Shop ${n}`, status: 'suspended', closed_at: CLOSED,
    kyc: { state: 'approved', submitted_at: 1, decided_at: 2, decided_by: 'usr_admin', reason: 'blurry passport', docs, details: { full_name: 'Secret Person', id_number: 'DOC-998877', address: 'Hidden Street 5', country: 'MT' }, history: [{ at: 1, event: 'submitted' }, { at: 2, event: 'approved', by: 'usr_admin' }] }, ...patch
  });
}
const photos = (id) => db.kyc_docs.all((d) => d.seller_id === id).length;
const kept = (id) => photos(id) === 3 && db.sellers.get(id).kyc.details.id_number === 'DOC-998877';
test.beforeEach(() => {
  process.env.SELLER_ID_RETENTION_MONTHS = '6';
  for (const c of ['sellers', 'kyc_docs', 'orders', 'returns', 'ledger', 'payouts']) for (const x of db[c].all()) db[c].remove(x.id);
});

test('off unless the setting is a whole number from 1 to 120', () => {
  const s = shop();
  for (const v of ['', '0', '-6', '0.5', '6 months', '121', 'abc']) {
    process.env.SELLER_ID_RETENTION_MONTHS = v;
    assert.deepStrictEqual(R.run(LATER), { erased: 0, waiting: 0 }, `"${v}"`);
  }
  delete process.env.SELLER_ID_RETENTION_MONTHS; R.run(LATER);
  assert.ok(kept(s.id)); assert.strictEqual(R.plan(s).on, false);
});

test('erases on the due day, not a moment before, and leaves nothing personal in the identity record', () => {
  const s = shop();
  assert.strictEqual(R.run(DUE - 1).erased, 0); assert.ok(kept(s.id));
  assert.strictEqual(R.run(DUE).erased, 1);
  assert.strictEqual(photos(s.id), 0);
  const left = db.sellers.get(s.id); const text = JSON.stringify([left, db.kyc_docs.all()]);
  for (const x of SECRETS) assert.ok(!text.includes(x), x);
  assert.strictEqual(left.shop_name, s.shop_name); assert.strictEqual(left.status, 'suspended');
  assert.deepStrictEqual(left.kyc.history.map((h) => h.event), ['submitted', 'approved', 'erased']);
  assert.strictEqual(kyc.photo(left, 'selfie'), null); assert.strictEqual(kyc.adminView(left).erased_at, DUE);
  assert.strictEqual(R.run(LATER).erased, 0, 'a second run has nothing to do');
});

test('open, paused and waiting shops are never touched, whatever date they carry', () => {
  const all = ['active', 'paused', 'pending'].map((status) => shop({ status }));
  assert.deepStrictEqual(R.run(LATER), { erased: 0, waiting: 0 });
  for (const s of all) { assert.ok(kept(s.id), s.status); assert.strictEqual(R.plan(s), null); }
});

test('waits for open orders, returns and money, then erases', () => {
  const s = shop(); const other = shop({ status: 'active' });
  const waits = (why) => { assert.deepStrictEqual(R.run(LATER), { erased: 0, waiting: 1 }, why); assert.deepStrictEqual(R.plan(db.sellers.get(s.id)).blocked_by, [why]); assert.ok(kept(s.id)); };
  const o = db.orders.insert({ status: 'shipped', lines: [{ seller_id: other.id }, { seller_id: s.id }] }); waits('orders');
  db.orders.update(o.id, { status: 'delivered' });
  const r = db.returns.insert({ order_id: o.id, status: 'requested' }); waits('returns');
  db.returns.update(r.id, { status: 'refunding' }); waits('returns');
  db.returns.update(r.id, { status: 'refunded' });
  const l = db.ledger.insert({ seller_id: s.id, status: 'payable', net: 20 }); waits('money');
  const p = db.payouts.insert({ seller_id: s.id, status: 'requested', amount: 20 }); waits('money');
  db.payouts.update(p.id, { status: 'paid' });
  const d = db.ledger.insert({ seller_id: s.id, status: 'on_hold_dispute', net: 5 }); waits('money');
  db.ledger.update(d.id, { status: 'dispute_lost' }); db.ledger.update(l.id, { status: 'paid' });
  db.orders.insert({ status: 'shipped', lines: [{ seller_id: other.id }] }); // someone else's order
  assert.deepStrictEqual(R.run(LATER), { erased: 1, waiting: 0 });
  assert.ok(kept(other.id));
});

test('suspending records the closing date, repeating it keeps the date, re-opening clears it', () => {
  const s = shop({ status: 'active', closed_at: null }); const t = Date.now();
  const closed = admin.updateSeller(s.id, { status: 'suspended' }).closed_at; assert.ok(closed >= t);
  db.sellers.update(s.id, { closed_at: CLOSED });
  assert.strictEqual(admin.updateSeller(s.id, { status: 'suspended' }).closed_at, CLOSED);
  assert.strictEqual(admin.updateSeller(s.id, { commission_pct: 5 }).closed_at, CLOSED);
  assert.strictEqual(admin.updateSeller(s.id, { status: 'active' }).closed_at, null);
});

test('a shop closed before the date was recorded counts from its last change, and later changes do not move it', () => {
  const s = shop({ closed_at: undefined }); const last = db.sellers.update(s.id, {}).updated_at;
  assert.strictEqual(R.run(last + 1000).erased, 0);
  assert.strictEqual(db.sellers.get(s.id).closed_at, last);
  db.sellers.update(s.id, { description: 'x' }); assert.strictEqual(R.plan(db.sellers.get(s.id)).closed_at, last);
  assert.strictEqual(R.run(R.addMonths(last, 6)).erased, 1);
});

test('an erased shop cannot re-open without a new verification', () => {
  const s = shop(); R.run(DUE);
  assert.throws(() => admin.updateSeller(s.id, { status: 'active' }), /has not been verified/);
  admin.updateSeller(s.id, { status: 'pending' });
  assert.throws(() => kyc.submit(db.sellers.get(s.id), null, {}), /Please fill in/, 'the form is open again');
});

test('calendar months, also at the end of a month', () => {
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  assert.strictEqual(day(R.addMonths(Date.UTC(2026, 7, 31), 6)), '2027-02-28');
  assert.strictEqual(day(R.addMonths(Date.UTC(2027, 7, 31), 6)), '2028-02-29');
  assert.strictEqual(day(R.addMonths(Date.UTC(2026, 10, 15), 6)), '2027-05-15');
});
