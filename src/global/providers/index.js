// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
'use strict';
/** The provider adapters KINAN has. An unknown id gives null, never a default provider. */
const { check } = require('./contract');
const ALL = new Map([require('./roamify/adapter')].map((a) => [a.id, check(a)]));
module.exports = { get: (id) => ALL.get(id) || null, all: () => [...ALL.values()] };
