// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
const { fail } = require('../errors');
module.exports = function scopes(x) {
  if (x.route.scope && !x.key.scopes.includes(x.route.scope)) throw fail(403, 'INSUFFICIENT_SCOPE', 'Insufficient scope', `This key does not have the "${x.route.scope}" scope.`);
};
