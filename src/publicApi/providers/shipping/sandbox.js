// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Test carriers with invented, repeatable prices to every country. No network calls. */
'use strict';
const crypto = require('crypto');
const { config } = require('../../../config');
const demo = require('../../../ship/demoProvider');
module.exports = {
  id: 'sandbox', name: 'Test carriers', live: false, ready: () => true,
  quote: async (s) => demo.quote(s),
  createShipment: async () => { const n = `KNSB${crypto.randomInt(1e11, 1e12)}`; return { tracking_number: n, tracking_url: `${config.publicBaseUrl}/api/docs#track-${n}` }; }
};
