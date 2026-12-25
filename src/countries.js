// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/**
 * The one list of delivery countries (ISO 3166-1 alpha-2) used by the storefront, the API, Admin and the supplier imports.
 * Each entry: [code, English name, Arabic name, region].
 *
 * Markets: every European country (including the United Kingdom as GB), Canada, Australia, New Zealand, the United States,
 * Libya (LY, its dedicated catalogue comes in a later release), and the countries Kinan already served before this list
 * (Arab markets, Turkey, Malaysia, Indonesia, Pakistan), kept at the owner's request.
 *
 * Territory exceptions (documented, not selectable): sanctioned and high-risk destinations (RESTRICTED below, which
 * includes Russia, Belarus, Iraq, Syria, Yemen and Sudan) are left out — Kinan does not deliver to them, source from them
 * or onboard sellers there; Kosovo has no ISO 3166-1 code (XK is a user-assigned code that suppliers do not share); the Crown
 * dependencies and overseas territories (GI, IM, JE, GG, FO, GL, AX) are not separate markets. Transcontinental Caucasus
 * states (GE, AM, AZ) and Kazakhstan are not included. Supplier-specific codes are mapped in supplierCode().
 */
const MARKETS = [
  // Europe
  ['AL', 'Albania', 'ألبانيا', 'europe'], ['AD', 'Andorra', 'أندورا', 'europe'], ['AT', 'Austria', 'النمسا', 'europe'],
  ['BA', 'Bosnia and Herzegovina', 'البوسنة والهرسك', 'europe'], ['BE', 'Belgium', 'بلجيكا', 'europe'], ['BG', 'Bulgaria', 'بلغاريا', 'europe'],
  ['HR', 'Croatia', 'كرواتيا', 'europe'], ['CY', 'Cyprus', 'قبرص', 'europe'], ['CZ', 'Czechia', 'التشيك', 'europe'],
  ['DK', 'Denmark', 'الدنمارك', 'europe'], ['EE', 'Estonia', 'إستونيا', 'europe'], ['FI', 'Finland', 'فنلندا', 'europe'],
  ['FR', 'France', 'فرنسا', 'europe'], ['DE', 'Germany', 'ألمانيا', 'europe'], ['GR', 'Greece', 'اليونان', 'europe'],
  ['HU', 'Hungary', 'المجر', 'europe'], ['IS', 'Iceland', 'آيسلندا', 'europe'], ['IE', 'Ireland', 'أيرلندا', 'europe'],
  ['IT', 'Italy', 'إيطاليا', 'europe'], ['LV', 'Latvia', 'لاتفيا', 'europe'], ['LI', 'Liechtenstein', 'ليختنشتاين', 'europe'],
  ['LT', 'Lithuania', 'ليتوانيا', 'europe'], ['LU', 'Luxembourg', 'لوكسمبورغ', 'europe'], ['MT', 'Malta', 'مالطا', 'europe'],
  ['MD', 'Moldova', 'مولدوفا', 'europe'], ['MC', 'Monaco', 'موناكو', 'europe'], ['ME', 'Montenegro', 'الجبل الأسود', 'europe'],
  ['NL', 'Netherlands', 'هولندا', 'europe'], ['MK', 'North Macedonia', 'مقدونيا الشمالية', 'europe'], ['NO', 'Norway', 'النرويج', 'europe'],
  ['PL', 'Poland', 'بولندا', 'europe'], ['PT', 'Portugal', 'البرتغال', 'europe'], ['RO', 'Romania', 'رومانيا', 'europe'],
  ['SM', 'San Marino', 'سان مارينو', 'europe'], ['RS', 'Serbia', 'صربيا', 'europe'], ['SK', 'Slovakia', 'سلوفاكيا', 'europe'],
  ['SI', 'Slovenia', 'سلوفينيا', 'europe'], ['ES', 'Spain', 'إسبانيا', 'europe'], ['SE', 'Sweden', 'السويد', 'europe'],
  ['CH', 'Switzerland', 'سويسرا', 'europe'], ['UA', 'Ukraine', 'أوكرانيا', 'europe'], ['GB', 'United Kingdom', 'المملكة المتحدة', 'europe'],
  ['VA', 'Vatican City', 'الفاتيكان', 'europe'],
  // North America and Oceania
  ['CA', 'Canada', 'كندا', 'americas'], ['US', 'United States', 'الولايات المتحدة', 'americas'],
  ['AU', 'Australia', 'أستراليا', 'oceania'], ['NZ', 'New Zealand', 'نيوزيلندا', 'oceania'],
  // Libya (dedicated market)
  ['LY', 'Libya', 'ليبيا', 'libya'],
  // Countries served before this list (kept)
  ['SA', 'Saudi Arabia', 'السعودية', 'other'], ['AE', 'United Arab Emirates', 'الإمارات', 'other'], ['KW', 'Kuwait', 'الكويت', 'other'],
  ['QA', 'Qatar', 'قطر', 'other'], ['BH', 'Bahrain', 'البحرين', 'other'], ['OM', 'Oman', 'عُمان', 'other'],
  ['JO', 'Jordan', 'الأردن', 'other'], ['LB', 'Lebanon', 'لبنان', 'other'], ['PS', 'Palestine', 'فلسطين', 'other'],
  ['EG', 'Egypt', 'مصر', 'other'], ['TN', 'Tunisia', 'تونس', 'other'], ['DZ', 'Algeria', 'الجزائر', 'other'],
  ['MA', 'Morocco', 'المغرب', 'other'], ['MR', 'Mauritania', 'موريتانيا', 'other'],
  ['TR', 'Turkey', 'تركيا', 'other'], ['MY', 'Malaysia', 'ماليزيا', 'other'], ['ID', 'Indonesia', 'إندونيسيا', 'other'],
  ['PK', 'Pakistan', 'باكستان', 'other']
];
/**
 * Sanctioned and high-risk destinations Kinan never serves (payment-partner acceptable-use policies). They are not in
 * MARKETS, and checkout refuses them even when an older app sends a free-text country name. Libya (LY) is handled by its
 * own closed market (docs/logistics/LIBYA.md) and is not listed here.
 */
const RESTRICTED = [
  ['AF', 'Afghanistan', 'أفغانستان'], ['BY', 'Belarus', 'بيلاروسيا'], ['BI', 'Burundi', 'بوروندي'],
  ['CF', 'Central African Republic', 'جمهورية أفريقيا الوسطى'], ['TD', 'Chad', 'تشاد'], ['CG', 'Congo', 'الكونغو'],
  ['CD', 'Democratic Republic of the Congo', 'جمهورية الكونغو الديمقراطية'], ['CU', 'Cuba', 'كوبا'], ['ER', 'Eritrea', 'إريتريا'],
  ['IQ', 'Iraq', 'العراق'], ['IR', 'Iran', 'إيران'], ['MM', 'Myanmar', 'ميانمار'], ['KP', 'North Korea', 'كوريا الشمالية'],
  ['RU', 'Russia', 'روسيا'], ['SO', 'Somalia', 'الصومال'], ['SS', 'South Sudan', 'جنوب السودان'], ['SD', 'Sudan', 'السودان'],
  ['SY', 'Syria', 'سوريا'], ['VE', 'Venezuela', 'فنزويلا'], ['YE', 'Yemen', 'اليمن']
];
const RESTRICTED_CODES = new Set(RESTRICTED.map(([c]) => c));
const RESTRICTED_NAMES = new Set([
  ...RESTRICTED.flatMap(([, en, ar]) => [en.toLowerCase(), ar]),
  'burma', 'russian federation', 'iran (islamic republic of)', 'syrian arab republic', 'dprk', "democratic people's republic of korea",
  'republic of the congo', 'congo-brazzaville', 'congo-kinshasa', 'drc', 'العراق', 'سورية', 'روسيا الاتحادية'
]);
/** Occupied regions of Ukraine (Crimea, Sevastopol, and the Donetsk, Luhansk, Zaporizhzhia and Kherson oblasts). */
const RESTRICTED_UA = /crimea|krym|sevastopol|donetsk|luhansk|lugansk|zaporizh|zaporozh|kherson|крим|крым|севастоп|донецьк|донецк|луганськ|луганск|запоріж|запорож|херсон|القرم|دونيتسك|لوهانسك|زابوريجيا|خيرسون/i;

/** True when a delivery address points to a sanctioned or high-risk destination (by code, name or Ukrainian region). */
function isRestrictedDestination(address) {
  const a = address || {};
  const code = String(a.country_code || '').trim().toUpperCase();
  const name = String(a.country || '').trim();
  if (RESTRICTED_CODES.has(code) || (/^[A-Za-z]{2}$/.test(name) && RESTRICTED_CODES.has(name.toUpperCase()))) return true;
  if (RESTRICTED_NAMES.has(name.toLowerCase()) || RESTRICTED_NAMES.has(name)) return true;
  const ua = code === 'UA' || /^(ua|ukraine|україна|украина|أوكرانيا)$/i.test(name);
  return ua && RESTRICTED_UA.test([a.state, a.city, a.line1, a.line2, a.postal_code].map((v) => String(v || '')).join(' '));
}

/** [code, English name] pairs (the shape older callers use). */
const COUNTRIES = MARKETS.map(([code, en]) => [code, en]);
const BY_CODE = new Map(COUNTRIES);
const AR_BY_CODE = new Map(MARKETS.map(([code, , ar]) => [code, ar]));
const BY_NAME = new Map([...COUNTRIES.map(([c, n]) => [n.toLowerCase(), c]), ...MARKETS.map(([c, , ar]) => [ar, c])]);
const ALIASES = { uae: 'AE', emirates: 'AE', ksa: 'SA', saudi: 'SA', uk: 'GB', 'great britain': 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB',
  usa: 'US', 'united states of america': 'US', 'czech republic': 'CZ', holland: 'NL', 'the netherlands': 'NL', macedonia: 'MK', 'holy see': 'VA', 'bosnia': 'BA',
  turkiye: 'TR', 'türkiye': 'TR', 'الامارات': 'AE', 'الاردن': 'JO', 'عمان': 'OM', 'بريطانيا': 'GB', 'امريكا': 'US', 'أمريكا': 'US' };

/** Best-effort ISO code for a code or a free-text country name; null when it is not a Kinan market. */
function countryCode(v) {
  const s = String(v || '').trim();
  if (!s) return null;
  if (/^[A-Za-z]{2}$/.test(s)) { const up = s.toUpperCase(); if (up === 'UK') return 'GB'; return BY_CODE.has(up) ? up : null; }
  return BY_NAME.get(s.toLowerCase()) || BY_NAME.get(s) || ALIASES[s.toLowerCase()] || ALIASES[s] || null;
}
const countryName = (code) => BY_CODE.get(code) || code;
const countryNameAr = (code) => AR_BY_CODE.get(code) || countryName(code);
const isMarket = (code) => BY_CODE.has(String(code || '').toUpperCase());
const publicMarkets = () => MARKETS.filter(([code]) => code !== 'LY');
const isPublicMarket = (code) => isMarket(code) && String(code).toUpperCase() !== 'LY';
const regionOf = (code) => (MARKETS.find(([c]) => c === code) || [])[3] || null;

/**
 * The country code a supplier expects, mapped at the integration boundary. KINAN uses ISO codes (GB for the UK) everywhere.
 * CJ, AliExpress and Banggood currently accept the ISO codes Kinan sends (the live imports already quote "GB"); add an
 * entry here if a supplier needs another spelling (for example AliExpress "UK"). See docs/logistics/DELIVERY_COUNTRY.md.
 */
const SUPPLIER_CODES = {};
const supplierCode = (supplier, code) => (SUPPLIER_CODES[supplier] && SUPPLIER_CODES[supplier][code]) || code;

/**
 * Every other country and territory a postal parcel from Malta may go to (Kinan Ship with MaltaPost), beyond the markets, from
 * MaltaPost's own country table (eSellers API documentation):
 * [code, English, Arabic]. Never the restricted ones; Libya has its own closed market.
 */
const POSTAL_ONLY = ('AG AI AO AR AM AW AZ BS BD BB BZ BJ BM BT BO BQ BW BR BN BF KH CM CV KY CL CN CX CC CO KM CK CR CI CW DJ DM DO EC SV GQ SZ ET FK FO FJ GF PF GA GM GE GH GI GL GD GP GT GG GN GW GY HT HN HK IN IL IM JM JP JE KZ KE KI KR XK KG LA LS LR MH FM PW MO MG MW MV ML MQ MU MX MN MS MZ NA NR NP NC NI NE NG NU NF PA PG PY PE PH RE RW BL SH KN LC PM VC WS ST SN SC SL SG SX SB ZA LK SR TW TJ TZ TH TL TG TO TT TM TC TV UG UY UZ VU VN VG WF ZM ZW').split(' ')
  .filter((c) => !RESTRICTED_CODES.has(c) && !MARKETS.some(([m]) => m === c));
let postal;
function postalCountries() {
  if (!postal) { const [en, ar] = ['en', 'ar'].map((l) => new Intl.DisplayNames(l, { type: 'region' })); postal = [...publicMarkets().map(([c, e, a]) => [c, e, a]), ...POSTAL_ONLY.map((c) => [c, en.of(c), ar.of(c)])]; }
  return postal;
}

module.exports = { postalCountries, MARKETS, RESTRICTED, isRestrictedDestination, COUNTRIES, countryCode, countryName, countryNameAr, isMarket, isPublicMarket, publicMarkets, regionOf, supplierCode };
