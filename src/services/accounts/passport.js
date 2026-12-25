// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Seller sign-up: fill in the identity form from a photo of an identity document — passport, national ID card,
 * residence permit or driving licence, printed in Arabic or English. Handwritten documents are refused.
 * The AI reads the document, including its machine-readable zone (MRZ) when it has one: passports (TD3, 2 × 44),
 * ID cards and residence permits (TD1, 3 × 30, usually on the back; TD2, 2 × 36). The MRZ carries check digits:
 * when they match, the values come from it (exact); otherwise from what the AI read, marked as not checked.
 * The seller always checks the form before sending it, and an admin still reviews every application.
 * The photo is not stored here (the form sends it with the application as before).
 */
const { httpError } = require('../../auth');

// ICAO 9303 country codes (3 letters) → ISO 3166 (2 letters). D = Germany; GBD/GBN/GBO/GBP/GBS = British.
const A3 = 'AFG AF ALB AL DZA DZ AND AD AGO AO ATG AG ARG AR ARM AM AUS AU AUT AT AZE AZ BHS BS BHR BH BGD BD BRB BB BLR BY BEL BE BLZ BZ BEN BJ BTN BT BOL BO BIH BA BWA BW BRA BR BRN BN BGR BG BFA BF BDI BI KHM KH CMR CM CAN CA CPV CV CAF CF TCD TD CHL CL CHN CN COL CO COM KM COG CG COD CD CRI CR CIV CI HRV HR CUB CU CYP CY CZE CZ DNK DK DJI DJ DMA DM DOM DO ECU EC EGY EG SLV SV GNQ GQ ERI ER EST EE SWZ SZ ETH ET FJI FJ FIN FI FRA FR GAB GA GMB GM GEO GE D DE DEU DE GHA GH GRC GR GRD GD GTM GT GIN GN GNB GW GUY GY HTI HT HND HN HKG HK HUN HU ISL IS IND IN IDN ID IRN IR IRQ IQ IRL IE ISR IL ITA IT JAM JM JPN JP JOR JO KAZ KZ KEN KE KIR KI PRK KP KOR KR RKS XK KWT KW KGZ KG LAO LA LVA LV LBN LB LSO LS LBR LR LBY LY LIE LI LTU LT LUX LU MAC MO MDG MG MWI MW MYS MY MDV MV MLI ML MLT MT MHL MH MRT MR MUS MU MEX MX FSM FM MDA MD MCO MC MNG MN MNE ME MAR MA MOZ MZ MMR MM NAM NA NRU NR NPL NP NLD NL NZL NZ NIC NI NER NE NGA NG MKD MK NOR NO OMN OM PAK PK PLW PW PSE PS PAN PA PNG PG PRY PY PER PE PHL PH POL PL PRT PT QAT QA ROU RO RUS RU RWA RW KNA KN LCA LC VCT VC WSM WS SMR SM STP ST SAU SA SEN SN SRB RS SYC SC SLE SL SGP SG SVK SK SVN SI SLB SB SOM SO ZAF ZA SSD SS ESP ES LKA LK SDN SD SUR SR SWE SE CHE CH SYR SY TWN TW TJK TJ TZA TZ THA TH TLS TL TGO TG TON TO TTO TT TUN TN TUR TR TKM TM TUV TV UGA UG UKR UA ARE AE GBR GB GBD GB GBN GB GBO GB GBP GB GBS GB USA US URY UY UZB UZ VUT VU VAT VA VEN VE VNM VN YEM YE ZMB ZM ZWE ZW'.split(' ');
const ALPHA2 = {}; for (let i = 0; i < A3.length; i += 2) ALPHA2[A3[i]] = A3[i + 1];
const alpha2 = (code) => { const c = String(code || '').replace(/</g, '').toUpperCase(); return c.length === 2 ? c : ALPHA2[c] || null; };

/** ICAO 9303 check digit: weights 7, 3, 1; digits as themselves, A–Z as 10–35, '<' as 0. */
function checkDigit(str) {
  let sum = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const v = ch === '<' ? 0 : /[0-9]/.test(ch) ? Number(ch) : /[A-Z]/.test(ch) ? ch.charCodeAt(0) - 55 : 0;
    sum += v * [7, 3, 1][i % 3];
  }
  return String(sum % 10);
}

/** YYMMDD → YYYY-MM-DD. Birth dates are in the past; expiry dates in the next 20 years. */
function mrzDate(v, kind, now = new Date()) {
  if (!/^\d{6}$/.test(v)) return null;
  const yy = Number(v.slice(0, 2)); const mm = v.slice(2, 4); const dd = v.slice(4, 6);
  const cur = now.getUTCFullYear() % 100;
  const year = kind === 'birth' ? (yy > cur ? 1900 + yy : 2000 + yy) : (yy < 70 ? 2000 + yy : 1900 + yy);
  const iso = `${year}-${mm}-${dd}`;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

const cleanLine = (l) => String(l || '').toUpperCase().replace(/\s+/g, '').replace(/[«‹]/g, '<').replace(/[^A-Z0-9<]/g, '');

/**
 * Parse a passport MRZ (TD3: two lines of 44 characters). Returns the fields and which check digits matched,
 * or null when the lines are not a passport MRZ.
 */
function parseMrz(line1, line2, now = new Date()) {
  const a = cleanLine(line1).padEnd(44, '<').slice(0, 44); const b = cleanLine(line2).padEnd(44, '<').slice(0, 44);
  if (a[0] !== 'P' || cleanLine(line2).length < 42) return null;
  const names = a.slice(5).split('<<');
  const surname = names[0].replace(/</g, ' ').trim();
  const given = names.slice(1).join(' ').replace(/</g, ' ').replace(/\s+/g, ' ').trim();
  const number = b.slice(0, 9); const dob = b.slice(13, 19); const exp = b.slice(21, 27);
  const checks = {
    number: checkDigit(number) === b[9],
    birth: checkDigit(dob) === b[19],
    expiry: checkDigit(exp) === b[27],
    composite: checkDigit(b.slice(0, 10) + b.slice(13, 20) + b.slice(21, 43)) === b[43]
  };
  const title = (x) => x.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
  return {
    full_name: title([given, surname].filter(Boolean).join(' ')),
    surname: title(surname), given_names: title(given),
    id_number: number.replace(/</g, ''), date_of_birth: mrzDate(dob, 'birth', now), id_expiry: mrzDate(exp, 'expiry', now),
    nationality: alpha2(b.slice(10, 13)), issuing_country: alpha2(a.slice(2, 5)),
    sex: { M: 'M', F: 'F' }[b[20]] || null,
    checks, valid: checks.number && checks.birth && checks.expiry && checks.composite
  };
}

const titleCase = (x) => String(x || '').toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
const mrzNames = (field) => { const parts = field.split('<<'); return { surname: parts[0].replace(/</g, ' ').trim(), given: parts.slice(1).join(' ').replace(/</g, ' ').replace(/\s+/g, ' ').trim() }; };
const fromNames = ({ surname, given }) => ({ full_name: titleCase([given, surname].filter(Boolean).join(' ')), surname: titleCase(surname), given_names: titleCase(given) });

/** ID card / residence permit MRZ, TD1: three lines of 30 characters (usually on the back of the card). */
function parseTd1(l1, l2, l3, now = new Date()) {
  const a = cleanLine(l1).padEnd(30, '<').slice(0, 30); const b = cleanLine(l2).padEnd(30, '<').slice(0, 30); const c = cleanLine(l3).padEnd(30, '<').slice(0, 30);
  if (!/^[IAC]/.test(a) || cleanLine(l2).length < 28) return null;
  // A long document number continues in the optional field (its check digit then follows it, before a '<')
  let number = a.slice(5, 14); let numberOk;
  if (a[14] === '<' && a.slice(15).replace(/<+$/, '').length > 1) { const rest = a.slice(15).replace(/<+$/, ''); number += rest.slice(0, -1); numberOk = checkDigit(number) === rest.slice(-1); } else numberOk = checkDigit(number) === a[14];
  const dob = b.slice(0, 6); const exp = b.slice(8, 14);
  const checks = { number: numberOk, birth: checkDigit(dob) === b[6], expiry: checkDigit(exp) === b[14], composite: checkDigit(a.slice(5, 30) + b.slice(0, 7) + b.slice(8, 15) + b.slice(18, 29)) === b[29] };
  return { kind: 'card', ...fromNames(mrzNames(c)), id_number: number.replace(/</g, ''), date_of_birth: mrzDate(dob, 'birth', now), id_expiry: mrzDate(exp, 'expiry', now), nationality: alpha2(b.slice(15, 18)), issuing_country: alpha2(a.slice(2, 5)), checks, valid: Object.values(checks).every(Boolean) };
}
/** TD2 (older ID cards and residence permits): two lines of 36 characters. */
function parseTd2(l1, l2, now = new Date()) {
  const a = cleanLine(l1).padEnd(36, '<').slice(0, 36); const b = cleanLine(l2).padEnd(36, '<').slice(0, 36);
  if (!/^[IAC]/.test(a) || cleanLine(l2).length < 34) return null;
  const number = b.slice(0, 9); const dob = b.slice(13, 19); const exp = b.slice(21, 27);
  const checks = { number: checkDigit(number) === b[9], birth: checkDigit(dob) === b[19], expiry: checkDigit(exp) === b[27], composite: checkDigit(b.slice(0, 10) + b.slice(13, 20) + b.slice(21, 35)) === b[35] };
  return { kind: 'card', ...fromNames(mrzNames(a.slice(5))), id_number: number.replace(/</g, ''), date_of_birth: mrzDate(dob, 'birth', now), id_expiry: mrzDate(exp, 'expiry', now), nationality: alpha2(b.slice(10, 13)), issuing_country: alpha2(a.slice(2, 5)), checks, valid: Object.values(checks).every(Boolean) };
}
/** Whichever MRZ the lines are: passport (TD3), ID card (TD1) or TD2. */
function parseAnyMrz(lines, now = new Date()) {
  const L = (lines || []).map(cleanLine).filter((x) => x.length >= 25);
  if (L.length >= 3 && L[0].length <= 32) return parseTd1(L[0], L[1], L[2], now);
  if (L.length >= 2 && L[0].length >= 40) return parseMrz(L[0], L[1], now);
  if (L.length >= 2) return parseTd2(L[0], L[1], now);
  return null;
}

const SCHEMA = {
  type: 'object',
  properties: {
    document_type: { type: 'string', enum: ['passport', 'national_id', 'residence_permit', 'driving_licence', 'other', 'none'], description: 'none = not an identity document' },
    side: { type: 'string', enum: ['front', 'back'], description: 'back = the side without the photo (often with the machine-readable lines)' },
    printed: { type: 'boolean', description: 'true if the name, number and dates are printed by machine; false if any of them is handwritten' },
    language: { type: 'string', enum: ['arabic', 'english', 'both', 'other'] },
    mrz_lines: { type: 'array', items: { type: 'string' }, description: 'The machine-readable lines (letters, digits and <) exactly as printed, top to bottom; empty if there are none' },
    full_name_latin: { type: 'string', description: 'Full name in Latin letters as printed (given names then surname); empty if not printed in Latin letters' },
    full_name_arabic: { type: 'string', description: 'Full name in Arabic as printed; empty if none' },
    document_number: { type: 'string' },
    nationality: { type: 'string', description: 'Country code or name as printed (e.g. LBY, Libya, ليبيا)' },
    date_of_birth: { type: 'string', description: 'YYYY-MM-DD, Gregorian calendar, only if printed as a Gregorian date; empty otherwise' },
    date_of_expiry: { type: 'string', description: 'YYYY-MM-DD, Gregorian calendar, only if printed as a Gregorian date; empty otherwise' }
  },
  required: ['document_type', 'side', 'printed', 'language', 'mrz_lines', 'full_name_latin', 'full_name_arabic', 'document_number', 'nationality', 'date_of_birth', 'date_of_expiry']
};
const SYSTEM = 'You read identity documents (passports, ID cards, residence permits, driving licences) in Arabic or English for a marketplace seller verification. Copy what is printed, character by character; write digits as 0-9. Never guess, translate a name, or convert a Hijri date: leave a value empty when it is not printed or not readable. Do not describe the person.';

const TYPES = ['passport', 'national_id', 'residence_permit', 'driving_licence'];
// Arabic-Indic and Persian digits → 0-9
const digits = (v) => String(v || '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const isoDate = (v) => { const x = digits(v).trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) return null; const d = new Date(`${x}T00:00:00Z`); return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== x ? null : x; };
const NATION_NAMES = { libya: 'LY', 'ليبيا': 'LY', 'ليبي': 'LY', 'ليبية': 'LY', 'united kingdom': 'GB', britain: 'GB', malta: 'MT', 'مالطا': 'MT', egypt: 'EG', 'مصر': 'EG', 'مصري': 'EG', tunisia: 'TN', 'تونس': 'TN', 'تونسي': 'TN', algeria: 'DZ', 'الجزائر': 'DZ', morocco: 'MA', 'المغرب': 'MA', 'مغربي': 'MA', sudan: 'SD', 'السودان': 'SD', syria: 'SY', 'سوريا': 'SY', 'سوري': 'SY', jordan: 'JO', 'الأردن': 'JO', 'أردني': 'JO', iraq: 'IQ', 'العراق': 'IQ', 'عراقي': 'IQ', 'saudi arabia': 'SA', 'السعودية': 'SA', 'سعودي': 'SA', 'united arab emirates': 'AE', 'الإمارات': 'AE', palestine: 'PS', 'فلسطين': 'PS', 'فلسطيني': 'PS', lebanon: 'LB', 'لبنان': 'LB', 'لبناني': 'LB', yemen: 'YE', 'اليمن': 'YE', 'يمني': 'YE', turkey: 'TR', 'türkiye': 'TR', italy: 'IT', germany: 'DE', france: 'FR', spain: 'ES' };
const nation = (v) => { const raw = String(v || '').trim(); return alpha2(raw.replace(/\s+/g, '')) || NATION_NAMES[raw.toLowerCase()] || null; };

/**
 * Read an identity document photo (data URL) and return the form fields.
 * `side` is 'front' or 'back'; `mrz_only` when only the machine-readable lines were found (the back of an ID card).
 * `ask` is the AI call (tests pass a fake).
 */
async function readDocument(image, { ask = (req) => require('../ai/ai').structured(req), now = new Date() } = {}) {
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(image || ''))) throw httpError(400, 'Add a photo of your identity document (JPG or PNG)');
  if (image.length > 1.6 * 1024 * 1024) throw httpError(413, 'The photo is too large — try again');
  let r;
  try {
    r = await ask({ system: SYSTEM, name: 'identity_document', description: 'The identity document fields', schema: SCHEMA, text: 'Read this identity document photo.', images: [image], maxTokens: 800, timeoutMs: 45000, kind: 'kyc', requireAllImages: true });
  } catch (e) {
    if (e.status === 503 || e.status === 429) throw httpError(503, 'Document reading is not available right now — please fill in the form by hand');
    throw httpError(502, 'We could not read the photo — please fill in the form by hand');
  }
  if (!r || !r.document_type || r.document_type === 'none') throw httpError(422, 'This does not look like an identity document — take a clear photo of your passport or ID card');
  if (r.printed === false) throw httpError(422, 'Handwritten documents are not accepted — use a printed passport or ID card');
  if (r.language === 'other') throw httpError(422, 'Use a document printed in Arabic or English');
  const mrz = parseAnyMrz(r.mrz_lines, now);
  const aiType = TYPES.includes(r.document_type) ? r.document_type : null;
  const side = r.side === 'back' ? 'back' : 'front';
  if (mrz?.valid) {
    const id_type = mrz.kind !== 'card' ? 'passport' : aiType && aiType !== 'passport' ? aiType : 'national_id';
    return { source: 'mrz', checked: true, side, id_type, full_name: mrz.full_name, date_of_birth: mrz.date_of_birth, nationality: mrz.nationality, id_number: mrz.id_number, id_expiry: mrz.id_expiry };
  }
  // No readable machine-readable zone: what the AI read on the document, for the seller to check
  const name = String(r.full_name_latin || '').trim() ? titleCase(r.full_name_latin) : String(r.full_name_arabic || '').trim();
  const out = {
    source: 'page', checked: false, side, id_type: aiType || null,
    full_name: name.replace(/\s+/g, ' ').slice(0, 100), date_of_birth: isoDate(r.date_of_birth), nationality: nation(r.nationality),
    id_number: digits(r.document_number).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 40) || null, id_expiry: isoDate(r.date_of_expiry)
  };
  if (!out.full_name && !out.id_number) throw httpError(422, 'We could not read this document — take a sharper photo without glare, or fill in the form by hand');
  return out;
}

module.exports = { readDocument, readPassport: readDocument, parseMrz, parseTd1, parseTd2, parseAnyMrz, checkDigit, alpha2, nation };
