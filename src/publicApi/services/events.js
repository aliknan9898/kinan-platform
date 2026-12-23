// Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved.
// Proprietary and confidential. See LICENSE.
/* Writes a webhook event to the shared outbox inside the caller's transaction, unless the admin switched that event off.
   Payloads never contain recipient names, addresses or contact data. */
'use strict';
const { emit } = require('../../partner/orders').internal;
const configs = require('./configs');
async function send(c, env, storeId, type, resourceId, version, payload) {
  const t = (await configs.get('webhook_templates'))[type];
  if (t && t.enabled) await emit(c, env, storeId, type, resourceId, version, payload);
}
module.exports = { send };
