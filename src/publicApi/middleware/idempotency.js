// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Runs an operation once per Idempotency-Key, in one transaction with its stored answer (table shared with the partner engine). */
'use strict';
const { idempotent } = require('../../partner/orders').internal;
/** fn(client) → { status, body, id }. Same key and body: the stored answer. Same key, other body: 409. */
module.exports = (x, operation, fn) => idempotent(x.ctx, `public.${operation}`, x.idem, x.body, fn);
