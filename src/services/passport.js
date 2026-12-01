// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * Seller sign-up: fill in the identity form from a photo of the passport.
 * The AI reads the photo page, including the two machine-readable lines at the bottom (MRZ). The MRZ carries check
 * digits: when they match, the name, dates, number and nationality come from it (exact); otherwise from what the AI
 * read on the page, marked as not checked. The seller always checks the form before sending it, and an admin still
 * reviews every application. The photo is not stored here (the form sends it with the application as before).
 */
const { httpError } = require('../auth');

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

const SCHEMA = {
  type: 'object',
  properties: {
    is_passport: { type: 'boolean', description: 'true only if the photo shows the photo page of a passport' },
    mrz_line1: { type: 'string', description: 'First machine-readable line at the bottom (starts with P<), exactly as printed, 44 characters, < for fillers. Empty if not readable.' },
    mrz_line2: { type: 'string', description: 'Second machine-readable line, exactly as printed, 44 characters. Empty if not readable.' },
    surname: { type: 'string' }, given_names: { type: 'string' },
    passport_number: { type: 'string' }, nationality: { type: 'string', description: '3-letter code as printed (e.g. GBR, LBY)' },
    date_of_birth: { type: 'string', description: 'YYYY-MM-DD' }, date_of_expiry: { type: 'string', description: 'YYYY-MM-DD' },
    sex: { type: 'string', description: 'M, F or empty' }
  },
  required: ['is_passport', 'mrz_line1', 'mrz_line2', 'surname', 'given_names', 'passport_number', 'nationality', 'date_of_birth', 'date_of_expiry', 'sex']
};
const SYSTEM = 'You read identity documents for a marketplace seller verification. Copy what is printed, character by character. Never guess or invent a value: leave it empty when it cannot be read. Do not describe the person.';

const isoDate = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null);

/** Read a passport photo (data URL) and return the form fields. `ask` is the AI call (tests pass a fake). */
async function readPassport(image, { ask = (req) => require('./ai').structured(req), now = new Date() } = {}) {
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(image || ''))) throw httpError(400, 'Add a photo of your passport (JPG or PNG)');
  if (image.length > 1.6 * 1024 * 1024) throw httpError(413, 'The photo is too large — try again');
  let r;
  try {
    r = await ask({ system: SYSTEM, name: 'passport', description: 'The passport fields', schema: SCHEMA, text: 'Read this passport photo page.', images: [image], maxTokens: 600, timeoutMs: 45000, kind: 'kyc', requireAllImages: true });
  } catch (e) {
    if (e.status === 503 || e.status === 429) throw httpError(503, 'Passport reading is not available right now — please fill in the form by hand');
    throw httpError(502, 'We could not read the photo — please fill in the form by hand');
  }
  if (!r || r.is_passport === false) throw httpError(422, 'This does not look like a passport photo page — take a clear photo of the page with your photo');
  const mrz = r.mrz_line1 && r.mrz_line2 ? parseMrz(r.mrz_line1, r.mrz_line2, now) : null;
  if (mrz?.valid) {
    return { source: 'mrz', checked: true, id_type: 'passport', full_name: mrz.full_name, date_of_birth: mrz.date_of_birth, nationality: mrz.nationality, id_number: mrz.id_number, id_expiry: mrz.id_expiry };
  }
  // No readable MRZ: what the AI read on the page, for the seller to check
  const title = (x) => String(x || '').trim().toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase());
  const out = {
    source: 'page', checked: false, id_type: 'passport',
    full_name: [title(r.given_names), title(r.surname)].filter(Boolean).join(' ').slice(0, 100),
    date_of_birth: isoDate(r.date_of_birth), nationality: alpha2(r.nationality),
    id_number: String(r.passport_number || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 40) || null, id_expiry: isoDate(r.date_of_expiry)
  };
  if (!out.full_name && !out.id_number) throw httpError(422, 'We could not read this passport — take a sharper photo without glare, or fill in the form by hand');
  return out;
}

module.exports = { readPassport, parseMrz, checkDigit, alpha2 };
