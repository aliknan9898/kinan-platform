'use strict';
/* Seller sign-up: a printed identity document (passport, ID card, residence permit, licence; Arabic or English)
   fills in the identity form. MRZ check digits decide whether the values are exact; otherwise the reading is
   returned as "not checked". Handwritten documents are refused. */
const test = require('node:test');
const assert = require('node:assert');
const P = require('../src/services/accounts/passport');

const L1 = 'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<'; // ICAO 9303 specimen
const L2 = 'L898902C36UTO7408122F1204159ZE184226B<<<<<10';
const IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const now = new Date('2026-12-01T00:00:00Z');
const ai = (x) => ({ document_type: 'passport', side: 'front', printed: true, language: 'english', mrz_lines: [], full_name_latin: '', full_name_arabic: '', document_number: '', nationality: '', date_of_birth: '', date_of_expiry: '', ...x });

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
  const r = await P.readDocument(IMG, { now, ask: async () => ai({ document_type: 'passport', mrz_lines: [l1, l2], full_name_latin: 'X Y', document_number: '9', nationality: 'FRA' }) });
  assert.deepStrictEqual(r, { source: 'mrz', checked: true, side: 'front', id_type: 'passport', full_name: 'John Paul Smith', date_of_birth: '1990-01-15', nationality: 'GB', id_number: '123456789', id_expiry: '2031-06-20' });
});

test('ID cards: TD1 (back of the card) and TD2 specimens; residence permit type kept', async () => {
  const t1 = ['I<UTOD231458907<<<<<<<<<<<<<<<', '7408122F1204159UTO<<<<<<<<<<<6', 'ERIKSSON<<ANNA<MARIA<<<<<<<<<<'];
  assert.strictEqual(P.parseTd1(...t1, now).valid, true);
  assert.strictEqual(P.parseTd2('I<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<', 'D231458907UTO7408122F1204159<<<<<<<6', now).valid, true);
  const back = await P.readDocument(IMG, { now, ask: async () => ai({ document_type: 'residence_permit', side: 'back', mrz_lines: t1 }) });
  assert.strictEqual(back.checked, true); assert.strictEqual(back.side, 'back'); assert.strictEqual(back.id_type, 'residence_permit');
  assert.strictEqual(back.id_number, 'D23145890'); assert.strictEqual(back.full_name, 'Anna Maria Eriksson');
  const card = await P.readDocument(IMG, { now, ask: async () => ai({ document_type: 'other', mrz_lines: t1 }) });
  assert.strictEqual(card.id_type, 'national_id');
});

test('Arabic printed document without MRZ: Arabic name, Arabic digits, nationality in Arabic, unchecked', async () => {
  const r = await P.readDocument(IMG, { now, ask: async () => ai({ document_type: 'national_id', language: 'arabic', full_name_arabic: 'علي محمد Kinan', document_number: '١٢٣٤٥٦٧٨', nationality: 'ليبيا', date_of_birth: '١٩٩٥-٠٣-٠٢', date_of_expiry: '2030-01-31' }) });
  assert.strictEqual(r.checked, false); assert.strictEqual(r.id_type, 'national_id');
  assert.strictEqual(r.full_name, 'علي محمد Kinan'); assert.strictEqual(r.id_number, '12345678');
  assert.strictEqual(r.nationality, 'LY'); assert.strictEqual(r.date_of_birth, '1995-03-02'); assert.strictEqual(r.id_expiry, '2030-01-31');
  const en = await P.readDocument(IMG, { now, ask: async () => ai({ document_type: 'driving_licence', full_name_latin: 'ALI KINAN', document_number: 'ab 12345', nationality: 'LBY', date_of_expiry: 'soon' }) });
  assert.strictEqual(en.full_name, 'Ali Kinan'); assert.strictEqual(en.id_number, 'AB12345'); assert.strictEqual(en.nationality, 'LY'); assert.strictEqual(en.id_expiry, null);
});

test('refused: handwritten, not an ID, other languages, bad photo, AI unavailable', async () => {
  await assert.rejects(P.readDocument(IMG, { ask: async () => ai({ document_type: 'national_id', printed: false, full_name_arabic: 'علي' }) }), /Handwritten documents are not accepted/);
  await assert.rejects(P.readDocument(IMG, { ask: async () => ai({ document_type: 'none' }) }), /does not look like an identity document/);
  await assert.rejects(P.readDocument(IMG, { ask: async () => ai({ document_type: 'passport', language: 'other', full_name_latin: 'X Y' }) }), /Arabic or English/);
  await assert.rejects(P.readDocument('not an image', { ask: async () => ({}) }), /Add a photo/);
  await assert.rejects(P.readDocument(IMG, { ask: async () => { throw Object.assign(new Error('quota'), { status: 429 }); } }), (e) => e.status === 503 && /fill in the form by hand/.test(e.message));
});
