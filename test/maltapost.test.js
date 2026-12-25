'use strict';
/* MaltaPost eSellers: off without a key, correct request format, and never two work orders for one parcel by accident.
   MaltaPost itself is a local fake. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'maltapost-'));
delete process.env.DATABASE_URL; delete process.env.MALTAPOST_API_KEY; delete process.env.MALTAPOST_API_URL;
const db = require('../src/db');
const auth = require('../src/auth');
const { server } = require('../src/server');
const malta = require('../src/services/shipping/maltapost');

const realFetch = global.fetch;
const calls = [];
let answer = () => ({});
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
global.fetch = async (url, opt = {}) => {
  if (!/maltapost\.com/.test(String(url))) return realFetch(url, opt);
  calls.push({ url: String(url), ...opt, body: opt.body && JSON.parse(opt.body) });
  return answer();
};
test.after(() => { global.fetch = realFetch; server.close(); });
const on = () => { process.env.MALTAPOST_API_KEY = 'test-key'; calls.length = 0; };

const uk = { first_name: 'Ann', last_name: 'Smith', email: 'ann@example.test', address1: '1 High Street', town: 'London', postcode: 'SW1A 1AA', country: 'GB', weight_g: 500, service: 'TRK',
  description: 'Dog lead', qty: 1, value_eur: 23.5, hs_code: '4201.00', origin: 'cn' };

test('without a key nothing is sent', async () => {
  assert.equal(malta.view().connected, false);
  await assert.rejects(malta.create(uk), (e) => e.status === 503);
  await assert.rejects(malta.rates({ weight_g: 500, country: 'GB' }), (e) => e.status === 503);
  assert.equal(calls.length, 0);
});

test('only admins reach it', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/api/admin/maltapost`;
  const as = (role) => { const u = db.users.insert({ name: role, email: `${role}@example.test`, role, status: 'active' }); return { Authorization: 'Bearer ' + auth.createSession(u).token }; };
  assert.equal((await fetch(base)).status, 401);
  assert.equal((await fetch(base, { headers: as('buyer') })).status, 403);
  const r = await fetch(base, { headers: as('admin') });
  assert.equal(r.status, 200); assert.equal((await r.json()).connected, false);
});

test('rates: grams, MaltaPost country codes, cheapest first; an unknown answer is not shown as "no service"', async () => {
  on();
  answer = () => json([{ Code: 'EXP', Description: 'Express', Rate: 20 }, { Code: 'TRK', Description: 'Tracked', Rate: 9.5 }]);
  assert.deepEqual((await malta.rates({ weight_g: 500, country: 'gb' })).services, [{ code: 'TRK', name: 'Tracked', price: 9.5 }, { code: 'EXP', name: 'Express', price: 20 }]);
  assert.match(calls[0].url, /\/v1\/rates\?itemWeightInGrams=500&destinationCountryIsoCode=GB$/);
  assert.equal(calls[0].headers.API_KEY, 'test-key');
  await malta.rates({ weight_g: 500, country: 'LY' }); assert.match(calls[1].url, /=141$/);
  await malta.rates({ weight_g: 500, country: 'GB', postcode: 'BT1 1AA' }); assert.match(calls[2].url, /=GZ$/);
  answer = () => json([]); assert.deepEqual((await malta.rates({ weight_g: 500, country: 'GB' })).services, []);
  answer = () => json([{ Foo: 1 }]); await assert.rejects(malta.rates({ weight_g: 500, country: 'GB' }), /unknown fields: Foo/);
  answer = () => json({ foo: 1 }); await assert.rejects(malta.rates({ weight_g: 500, country: 'GB' }), /unknown format/);
});

test('a parcel is checked before it is sent: nothing is cut, customs outside the EU, lockers only in Malta', () => {
  const item = malta.parcel(uk);
  assert.deepEqual(item.contents, [{ itemDescription: 'Dog lead', itemQuantity: 1, itemNetWeight: 500, itemValue: 23.5, itemHSTariffNumber: '420100', itemCountryOfOrigin: 'CN' }]);
  assert.equal(item.contentType, 'Sales of Goods');
  assert.throws(() => malta.parcel({ ...uk, first_name: 'Bartholomew-James' }), /at most 14/);
  assert.throws(() => malta.parcel({ ...uk, email: '' }), /phone or the email/);
  assert.throws(() => malta.parcel({ ...uk, hs_code: '4201' }), /HS code/);
  assert.throws(() => malta.parcel({ ...uk, description: '' }), /What is inside/);
  assert.equal(malta.parcel({ ...uk, country: 'DE', description: '' }).contents, undefined);
  assert.throws(() => malta.parcel({ ...uk, locker: '3353' }), /only in Malta/);
  const local = malta.parcel({ ...uk, country: 'MT', description: '', locker: '3353', length_cm: 20, width_cm: 15, height_cm: 10 });
  assert.deepEqual([local.depositToLocker, local.lockerCode, local.packageSizeLengthCm], [true, '3353', 20]);
});

test('one parcel gets one work order; the history has no recipient details', async () => {
  on(); answer = () => json('TES0001000433');
  const [a, b] = await Promise.allSettled([malta.create(uk), malta.create(uk)]);
  assert.equal(a.value.number, 'TES0001000433'); assert.equal(b.reason.status, 409);
  await assert.rejects(malta.create(uk), /already has work order TES0001000433/);
  assert.equal(calls.length, 1); assert.equal(calls[0].body.items.length, 1);
  assert.doesNotMatch(JSON.stringify(db.settings.get('maltapost')), /Ann|Smith|High Street|SW1A|example/);
  await malta.create({ ...uk, again: true }); assert.equal(calls.length, 2);
});

test('a refusal can be corrected and sent again; a lost answer must be checked first', async () => {
  on(); const other = { ...uk, address1: '2 High Street' };
  answer = () => json({ HasError: true, ErrorMessages: ['ItemHSTariffNumber is a required field.'] }, 400);
  await assert.rejects(malta.create(other), (e) => e.status === 400 && /ItemHSTariffNumber/.test(e.message));
  answer = () => { throw new TypeError('socket closed'); };
  await assert.rejects(malta.create(other), /Check the eSellers website/);
  answer = () => json('TES2');
  await assert.rejects(malta.create(other), /no answer/);
  assert.equal(calls.length, 2);
  assert.equal((await malta.create({ ...other, again: true })).number, 'TES2');
});
