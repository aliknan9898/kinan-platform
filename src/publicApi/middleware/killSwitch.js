// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* A module switched off in the admin panel answers 503 before anything else happens. */
'use strict';
const configs = require('../services/configs');
const { fail } = require('../errors');
module.exports = async function killSwitch({ route }) {
  if (!route.module || route.module === 'sandbox') return; // test controls have no switch of their own
  if (!(await configs.get('modules'))[route.module]) throw fail(503, 'SERVICE_DISABLED', 'This part of the API is switched off', `KINAN has temporarily switched off "${route.module}". Try again later.`);
};
