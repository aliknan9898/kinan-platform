// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* A warehouse run by people: KINAN staff record arrivals, checks and repacking in the admin panel. */
'use strict';
/** Every partner has a suite code. It goes on the address so an arriving parcel can be matched even without a pre-alert. */
function address(location, suite) {
  const a = location.address;
  return { recipient: `${a.recipient} (${suite})`, line1: a.line1, line2: [a.line2, `Suite ${suite}`].filter(Boolean).join(', '), city: a.city, region: a.region || null, postal_code: a.postal_code || null, country: a.country, phone: a.phone || null };
}
module.exports = { id: 'manual', name: 'Run by KINAN staff', live: true, address };
