// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** ISO 3166-1 alpha-2 codes for the worldwide services. The sanctions list stays the shop's own: src/countries.js. */
const { RESTRICTED } = require('../countries');

const CODES = new Set(('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '
  + 'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG '
  + 'GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ '
  + 'LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR '
  + 'NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ '
  + 'TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' '));
const RESTRICTED_CODES = new Set(RESTRICTED.map(([c]) => c));
/** Part of these countries is restricted, and a country code alone cannot tell which part (Crimea, Donetsk, Luhansk …). */
const PARTLY_RESTRICTED = new Set(['UA']);

/** A real country code in capitals, or null. Names are never guessed into codes. */
function iso(v) {
  const c = String(v ?? '').trim().toUpperCase();
  return CODES.has(c) ? c : null;
}
module.exports = { CODES, iso, isRestricted: (c) => RESTRICTED_CODES.has(c), isPartlyRestricted: (c) => PARTLY_RESTRICTED.has(c) };
