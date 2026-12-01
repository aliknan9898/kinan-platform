'use strict';
/* Seller sign-up: the passport photo page fills in the identity form. The MRZ check digits decide whether the
   values are exact; otherwise the page reading is returned as "not checked". */
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/services/passport');

const L1 = 'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<'; // ICAO 9303 specimen
const L2 = 'L898902C36UTO7408122F1204159ZE184226B<<<<<10';
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const now = new Date('2026-12-01T00:00:00Z');

test('MRZ: the ICAO specimen parses with every check digit', () => {
  const r = P.parseMrz(L1, L2, now);
  assert.strictEqual(r.valid, true);
  assert.strictEqual(r.full_name, 'Anna Maria Eriksson'); assert.strictEqual(r.id_number, 'L898902C3');
  assert.strictEqual(r.date_of_birth, '1974-08-12'); assert.strictEqual(r.id_expiry, '2012-04-15'); assert.strictEqual(r.sex, 'F');
  assert.strictEqual(P.parseMrz(L1, L2.replace('L898902C3', 'L898902C4'), now).valid, false, 'one wrong character fails the check');
  assert.strictEqual(P.parseMrz('I<UTO…', L2, now), null, 'not a passport MRZ');
  assert.strictEqual(P.alpha2('GBR'), 'GB'); assert.strictEqual(P.alpha2('LBY'), 'LY'); assert.strictEqual(P.alpha2('D<<'), 'DE');
});

test('readPassport: exact values from a valid MRZ', async () => {
  const l1 = 'P<GBRSMITH<<JOHN<PAUL<<<<<<<<<<<<<<<<<<<<<<<';
  const num = '123456789'; const dob = '900115'; const exp = '310620';
  const body = `${num}${P.checkDigit(num)}GBR${dob}${P.checkDigit(dob)}M${exp}${P.checkDigit(exp)}<<<<<<<<<<<<<<`;
  const l2 = `${body}0${P.checkDigit(`${body.slice(0, 10)}${body.slice(13, 20)}${body.slice(21)}0`)}`;
  const r = await P.readPassport(IMG, { now, ask: async () => ({ is_passport: true, mrz_line1: l1, mrz_line2: l2, surname: 'X', given_names: 'Y', passport_number: '9', nationality: 'FRA', date_of_birth: '', date_of_expiry: '', sex: '' }) });
  assert.deepStrictEqual(r, { source: 'mrz', checked: true, id_type: 'passport', full_name: 'John Paul Smith', date_of_birth: '1990-01-15', nationality: 'GB', id_number: '123456789', id_expiry: '2031-06-20' });
});

test('readPassport: no readable MRZ → the page reading, marked unchecked; errors are clear', async () => {
  const page = await P.readPassport(IMG, { now, ask: async () => ({ is_passport: true, mrz_line1: '', mrz_line2: '', surname: 'KINAN', given_names: 'ALI', passport_number: 'ab 12345', nationality: 'LBY', date_of_birth: '1995-03-02', date_of_expiry: 'soon', sex: 'M' }) });
  assert.strictEqual(page.checked, false); assert.strictEqual(page.full_name, 'Ali Kinan'); assert.strictEqual(page.nationality, 'LY');
  assert.strictEqual(page.id_number, 'AB12345'); assert.strictEqual(page.id_expiry, null);
  await assert.rejects(P.readPassport(IMG, { ask: async () => ({ is_passport: false }) }), /does not look like a passport/);
  await assert.rejects(P.readPassport('not an image', { ask: async () => ({}) }), /Add a photo/);
  await assert.rejects(P.readPassport(IMG, { ask: async () => { throw Object.assign(new Error('quota'), { status: 429 }); } }), (e) => e.status === 503 && /fill in the form by hand/.test(e.message));
});
